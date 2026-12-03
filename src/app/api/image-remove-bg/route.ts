import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import sizeOf from 'image-size';

// AI 抠图服务端接口（只跑在服务器上，浏览器摸不到密钥）
//
// 【换供应商】只改服务器 .env.local 里的三个值，不用改代码，改完重启一次进程：
//   IMAGE_API_BASE_URL  图片服务地址，默认 https://api.apimart.ai（APIMart）
//   IMAGE_API_MODEL     模型名，默认 gpt-image-2
//   IMAGE_API_KEY       密钥；没配就回退读 APIMART_API_KEY（现在的 key 不用动）
// 密钥只从服务端环境变量读；绝不把密钥写进代码、日志和返回内容，
// 也不要在任何地方记录密钥。
//
// 前提：新供应商要走 OpenAI 兼容的改图接口——
//   提交 POST /v1/images/generations，body 带 model、prompt、image_urls（原图 base64），
//   返回两种都认：① 直接出图（b64_json 或图片链接，同步）；② 返回 task_id，
//   再轮询 GET /v1/tasks/{id} 取图（异步）。
// 接口形状差太多的供应商换不了：比如提交地址不是 /v1/images/generations、
// 不要 image_urls、任务状态不在 /v1/tasks/{id} 查，就得改代码。
// 注意：APIMart 没有抠图专用模型，这里用 gpt-image-2 按场景提示词改图，
// 透明底能不能出、结果是链接还是 base64，都要靠真机测试来验。

const PROMPTS_PATH = path.join(process.cwd(), 'data', 'remove-bg-prompts.json');
// 图片供应商配置：只从环境变量读，默认值就是现在的 APIMart 配置
const IMAGE_API_BASE_URL = (process.env.IMAGE_API_BASE_URL || 'https://api.apimart.ai').replace(
  /\/+$/,
  '',
);
const IMAGE_API_MODEL = process.env.IMAGE_API_MODEL || 'gpt-image-2';

const SCENE_IDS = ['portrait', 'product', 'pet', 'complex', 'element', 'idphoto'] as const;
type SceneId = (typeof SCENE_IDS)[number];

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const PENDING_STATUS = new Set(['submitted', 'queued', 'processing', 'running', 'pending']);
const SUBMIT_TIMEOUT_MS = 90_000;
const POLL_INTERVAL_MS = 3000;
// 轮询最长 110 秒：留出单次轮询（30 秒）的余量，避免前端 150 秒先超时、服务端还在跑
const POLL_DEADLINE_MS = 110_000;
const DOWNLOAD_TIMEOUT_MS = 60_000;
// 结果图下载上限 20MB（抠图结果一般 1–2MB）；超过就拒收，不把整包读进内存
const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
const MAX_DOWNLOAD_REDIRECTS = 3;
// 请求体声明上限：5MB 图片 + multipart 边界和字段头的余量；
// 先看 content-length 再解析，避免超大请求体先占满内存才被拦
const MAX_REQUEST_BYTES = MAX_FILE_SIZE + 256 * 1024;

// 固定追加的输出要求（技术性要求，不由后台改；后台改的是各场景的提示词）
const OUTPUT_SUFFIX = '输出背景透明的 PNG 图片，主体保持原样，不要重绘主体。';

interface SceneConfig {
  id: string;
  name: string;
  description: string;
  prompt: string;
}

interface PromptsConfig {
  version: number;
  updatedAt: string;
  scenes: SceneConfig[];
}

// 默认场景（与 data/remove-bg-prompts.json 保持一致；JSON 缺失或损坏时兜底）
const DEFAULT_SCENES: SceneConfig[] = [
  {
    id: 'portrait',
    name: '肖像',
    description: '发丝细节留住',
    prompt: '保留人物发丝、手指细节，边缘自然过渡，背景全部去掉。',
  },
  {
    id: 'product',
    name: '产品',
    description: '边缘干净利落',
    prompt: '保留产品完整轮廓，边缘干净利落，阴影自然，背景全部去掉。',
  },
  {
    id: 'pet',
    name: '宠物',
    description: '毛发蓬松自然',
    prompt: '保留宠物毛发蓬松感，边缘柔和不生硬，背景全部去掉。',
  },
  {
    id: 'complex',
    name: '复杂场景',
    description: '背景再杂也分得清',
    prompt: '背景再杂也先分清主体，只留主体，边缘不残留，背景全部去掉。',
  },
  {
    id: 'element',
    name: '抠元素',
    description: '只抠主体',
    prompt: '只抠画面里的主体元素，其他东西全部去掉，边缘干净。',
  },
  {
    id: 'idphoto',
    name: '证件照',
    description: '面部清晰，换底色',
    prompt: '按证件照标准抠，面部清晰端正，背景全部去掉，方便换底色。',
  },
];

const DEFAULT_CONFIG: PromptsConfig = {
  version: 1,
  updatedAt: '2026-12-02',
  scenes: DEFAULT_SCENES,
};

// 单个场景结构是否完整（id 在白名单、提示词非空）
function isValidScene(s: unknown): s is SceneConfig {
  if (!s || typeof s !== 'object') return false;
  const scene = s as { id?: unknown; name?: unknown; description?: unknown; prompt?: unknown };
  return (
    typeof scene.id === 'string' &&
    (SCENE_IDS as readonly string[]).includes(scene.id) &&
    typeof scene.name === 'string' &&
    typeof scene.description === 'string' &&
    typeof scene.prompt === 'string' &&
    scene.prompt.trim().length > 0
  );
}

// 读取提示词配置（每次请求都重新读文件，后台改完立即生效，不用重启）
async function readPromptsConfig(): Promise<PromptsConfig> {
  try {
    const data = await fs.readFile(PROMPTS_PATH, 'utf-8');
    const parsed = JSON.parse(data) as PromptsConfig;
    if (!parsed || !Array.isArray(parsed.scenes)) {
      return DEFAULT_CONFIG;
    }
    // 只留结构完整的场景；损坏的条目丢弃，不进提示词——
    // 不然提示词是 undefined，拼出来的 "undefined…" 会发给模型白扣一次费
    const scenes = parsed.scenes.filter(isValidScene);
    if (scenes.length === 0) {
      return DEFAULT_CONFIG;
    }
    return { ...parsed, scenes };
  } catch {
    return DEFAULT_CONFIG;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// 调图片供应商（只传 JSON，不传密钥以外的内容；返回里不含密钥）
async function providerJson(
  method: 'GET' | 'POST',
  apiPath: string,
  apiKey: string,
  body?: unknown,
): Promise<{ status: number; data: unknown }> {
  const res = await fetchWithTimeout(
    `${IMAGE_API_BASE_URL}${apiPath}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    method === 'POST' ? SUBMIT_TIMEOUT_MS : 30_000,
  );
  const text = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

function extractTaskId(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = (payload as { data?: unknown }).data;
  if (Array.isArray(data) && data.length > 0) {
    const t = (data[0] as { task_id?: unknown }).task_id;
    return typeof t === 'string' && t ? t : null;
  }
  if (data && typeof data === 'object') {
    const t = (data as { task_id?: unknown }).task_id;
    return typeof t === 'string' && t ? t : null;
  }
  return null;
}

function extractStatus(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = (payload as { data?: unknown }).data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const s = (data as { status?: unknown }).status;
    return typeof s === 'string' ? s : null;
  }
  if (Array.isArray(data) && data.length > 0) {
    const s = (data[0] as { status?: unknown }).status;
    return typeof s === 'string' ? s : null;
  }
  return null;
}

// 从任务结果里取图：优先 b64_json，其次 http 链接。
// 注意跳过 image_urls（那是回显的输入原图，不能当结果）。
function collectImageResult(payload: unknown): string | null {
  const b64s: string[] = [];
  const urls: string[] = [];
  const walk = (obj: unknown, key = ''): void => {
    if (typeof obj === 'string') {
      if (key === 'b64_json' && obj.length > 0) {
        b64s.push(`data:image/png;base64,${obj}`);
        return;
      }
      if (obj.startsWith('http://') || obj.startsWith('https://')) urls.push(obj);
      return;
    }
    if (Array.isArray(obj)) {
      obj.forEach((v) => walk(v, key));
      return;
    }
    if (obj && typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'image_urls') continue;
        walk(v, k);
      }
    }
  };
  const data = (payload as { data?: unknown } | null)?.data ?? payload;
  walk(data);
  return b64s[0] ?? urls[0] ?? null;
}

// 按原图长宽比选最接近的输出尺寸（改图时输出比例跟原图走，不裁不拉伸）
const SIZE_OPTIONS: Array<{ value: string; ratio: number }> = [
  { value: '1:1', ratio: 1 },
  { value: '4:3', ratio: 4 / 3 },
  { value: '3:4', ratio: 3 / 4 },
  { value: '16:9', ratio: 16 / 9 },
  { value: '9:16', ratio: 9 / 16 },
  { value: '3:2', ratio: 3 / 2 },
  { value: '2:3', ratio: 2 / 3 },
];

function closestSize(buffer: Buffer): string {
  try {
    const { width, height } = sizeOf(buffer);
    if (!width || !height) return '1:1';
    const ratio = width / height;
    let best = SIZE_OPTIONS[0];
    for (const opt of SIZE_OPTIONS) {
      if (Math.abs(Math.log(opt.ratio / ratio)) < Math.abs(Math.log(best.ratio / ratio))) {
        best = opt;
      }
    }
    return best.value;
  } catch {
    return '1:1';
  }
}

// 按文件头判断真实图片类型（MIME 是浏览器填的，能伪造；改后缀的假图在这里拦下，省一次扣费）
function detectImageType(buffer: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

// 结果图只从公开 http(s) 地址下载：内网、回环、局域网地址一律不碰。
// 链接是图片供应商返回的、不是用户直接给的，但多一道关总没错。
// 注意：这里只验字面地址，不做 DNS 解析；域名解析到内网的残余风险仍在，真要堵死得做 DNS 钉死。
function isPublicHttpUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return false;
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 169 && b === 254) return false;
  }
  if (host === '::1' || host === '[::1]') return false;
  return true;
}

// 下载结果图：手动跟跳转（每跳都重新验地址）、校验是图片、
// 边读边数，超过 20MB 就停，不把整包读进内存
async function downloadImage(url: string): Promise<{ buffer: Buffer; contentType: string }> {
  let current = url;
  for (let hop = 0; hop <= MAX_DOWNLOAD_REDIRECTS; hop++) {
    if (!isPublicHttpUrl(current)) throw new Error('result url not allowed');
    const res = await fetchWithTimeout(current, { redirect: 'manual' }, DOWNLOAD_TIMEOUT_MS);
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) throw new Error(`download status ${res.status}`);
      current = new URL(loc, current).toString();
      continue;
    }
    if (!res.ok) throw new Error(`download status ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) throw new Error('download is not an image');
    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > MAX_DOWNLOAD_BYTES) throw new Error('download too large');
    const reader = res.body?.getReader();
    if (!reader) throw new Error('download body unavailable');
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_DOWNLOAD_BYTES) throw new Error('download too large');
      chunks.push(value);
    }
    return { buffer: Buffer.concat(chunks), contentType: contentType.split(';')[0] };
  }
  throw new Error('too many redirects');
}

// 把取到的结果转成 base64 data URL：本身就是 data URL 直接用；
// 是 http(s) 链接就由服务端下载回来再转（走上面的下载校验：公开地址、图片类型、20MB 上限）。
// 失败返回 null（不抛错，调用方按“取图失败”回）。
async function resolveImageResult(found: string): Promise<string | null> {
  if (found.startsWith('data:image/')) return found;
  try {
    const { buffer, contentType } = await downloadImage(found);
    return `data:${contentType};base64,${buffer.toString('base64')}`;
  } catch (err) {
    console.error('Remove-bg: download failed', err instanceof Error ? err.message : 'unknown');
    return null;
  }
}

// GET - 返回场景配置（工具页加载场景列表和当前提示词用）
export async function GET() {
  try {
    const config = await readPromptsConfig();
    return NextResponse.json({ success: true, data: { scenes: config.scenes } });
  } catch {
    return NextResponse.json({ success: false, error: '读取抠图场景配置失败' }, { status: 500 });
  }
}

// POST - 抠图：multipart 里传 image 文件和 scene
export async function POST(request: NextRequest) {
  // 1. 解析并校验：先看声明的请求体大小，超了直接拒，不解析
  // （formData 会把整个体读进内存；不先拦，500MB 的包也能把内存占满）
  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ success: false, error: '图片不能超过 5MB' }, { status: 400 });
  }
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ success: false, error: '请求格式不对，请重新上传' }, { status: 400 });
  }
  const file = formData.get('image') as File | null;
  if (!file || typeof file.arrayBuffer !== 'function') {
    return NextResponse.json({ success: false, error: '请先上传一张图片' }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ success: false, error: '只支持 JPG / PNG / WebP' }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ success: false, error: '图片不能超过 5MB' }, { status: 400 });
  }
  const rawScene = formData.get('scene');
  const scene: SceneId =
    typeof rawScene === 'string' && (SCENE_IDS as readonly string[]).includes(rawScene)
      ? (rawScene as SceneId)
      : 'portrait';

  // 2. 读提示词（每次请求重新读，后台改完立即生效）
  const config = await readPromptsConfig();
  const sceneConfig =
    config.scenes.find((s) => s.id === scene) ?? DEFAULT_SCENES.find((s) => s.id === scene)!;
  // 备注（可选）：客户的具体抠图要求，最多 500 字，拼进提示词一起发给模型
  const rawNote = formData.get('note');
  const note = typeof rawNote === 'string' ? rawNote.trim().slice(0, 500) : '';
  const prompt = `${sceneConfig.prompt}${note ? `补充要求：${note}` : ''}${OUTPUT_SUFFIX}`;

  // 3. 密钥只从服务端环境变量读：优先 IMAGE_API_KEY，没配就回退 APIMART_API_KEY
  // （现在的 key 不用动）；没有就报中文友好错，不泄露任何密钥信息
  const apiKey = process.env.IMAGE_API_KEY || process.env.APIMART_API_KEY;
  if (!apiKey) {
    console.error('Remove-bg: IMAGE_API_KEY is not configured');
    return NextResponse.json(
      {
        success: false,
        error: '图片处理服务还没配置，请联系管理员在服务器上配置 IMAGE_API_KEY（或 APIMART_API_KEY）',
      },
      { status: 500 },
    );
  }

  // 4. 原图转 base64 发给图片供应商
  let buffer: Buffer;
  try {
    buffer = Buffer.from(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ success: false, error: '图片读取失败，请换一张试试' }, { status: 400 });
  }
  // 只认文件头（魔数）：MIME 是浏览器填的，能伪造；改后缀的假图在这里拦下，省一次扣费
  const detectedType = detectImageType(buffer);
  if (!detectedType || detectedType !== file.type) {
    return NextResponse.json({ success: false, error: '图片内容和格式对不上，请换一张试试' }, { status: 400 });
  }
  const dataUrl = `data:${file.type};base64,${buffer.toString('base64')}`;
  const size = closestSize(buffer);

  // 5. 提交任务（只提交一次，不自动重传：重传会重复扣费）
  let submit: { status: number; data: unknown };
  try {
    submit = await providerJson('POST', '/v1/images/generations', apiKey, {
      model: IMAGE_API_MODEL,
      prompt,
      n: 1,
      size,
      resolution: '1K',
      image_urls: [dataUrl],
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return NextResponse.json({ success: false, error: '提交超时，请重试' }, { status: 504 });
    }
    console.error('Remove-bg: submit failed', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ success: false, error: '图片处理服务暂时不可用，请稍后重试' }, { status: 502 });
  }
  if (submit.status === 401 || submit.status === 403) {
    return NextResponse.json(
      { success: false, error: '图片处理服务未授权，请联系管理员检查服务器配置' },
      { status: 502 },
    );
  }
  if (submit.status === 402) {
    return NextResponse.json({ success: false, error: '图片处理服务余额不足，请联系管理员充值' }, { status: 502 });
  }
  if (submit.status === 429) {
    return NextResponse.json({ success: false, error: '请求太频繁，请稍等再试' }, { status: 502 });
  }
  if (submit.status < 200 || submit.status >= 300) {
    console.error('Remove-bg: submit upstream status', submit.status);
    return NextResponse.json({ success: false, error: '图片处理服务暂时不可用，请稍后重试' }, { status: 502 });
  }
  // 6. 拿图：提交返回两种都认——
  // ① 有 task_id → 异步供应商，往下轮询任务状态再取图；
  // ② 没 task_id 但直接给了图（b64_json 或图片链接）→ 同步供应商，直接用，不轮询。
  // 先看 task_id 再看图：异步供应商的提交返回里万一带了别的链接，也不会被当成图。
  const taskId = extractTaskId(submit.data);
  let found: string | null = null;
  if (taskId) {
    // 6a. 轮询任务状态（只轮询，不重新提交）
    const deadline = Date.now() + POLL_DEADLINE_MS;
    let lastPayload: unknown = null;
    while (true) {
      if (Date.now() > deadline) {
        return NextResponse.json({ success: false, error: '处理超时，请重试' }, { status: 504 });
      }
      await sleep(POLL_INTERVAL_MS);
      let poll: { status: number; data: unknown };
      try {
        poll = await providerJson('GET', `/v1/tasks/${encodeURIComponent(taskId)}`, apiKey);
      } catch {
        continue;
      }
      lastPayload = poll.data;
      const state = extractStatus(poll.data);
      if (state && !PENDING_STATUS.has(state)) break;
      if (!state && collectImageResult(poll.data)) break;
    }
    found = collectImageResult(lastPayload);
    if (!found) {
      console.error('Remove-bg: no image in task result');
      return NextResponse.json({ success: false, error: '处理失败，请换一张图片重试' }, { status: 502 });
    }
  } else {
    found = collectImageResult(submit.data);
    if (!found) {
      console.error('Remove-bg: no task_id or image in submit response');
      return NextResponse.json({ success: false, error: '提交失败，请重试' }, { status: 502 });
    }
  }

  // 7. 取图：有 base64 就直接用；是链接就由服务端下载回来再转 base64 返回
  const imageUrl = await resolveImageResult(found);
  if (!imageUrl) {
    return NextResponse.json({ success: false, error: '取图失败，请重试' }, { status: 502 });
  }

  return NextResponse.json({ success: true, data: { imageUrl, scene } });
}
