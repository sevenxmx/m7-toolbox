import { NextRequest, NextResponse } from 'next/server';

// 证件照换背景：服务端代理 SnapEdit 专用抠图接口（浏览器摸不到密钥）
//
// 配置：服务器 .env.local 里加 SNAPEDIT_API_KEY，改完重启一次进程。
// 没配密钥时返回明确错误，页面会提示未配置；裁剪排版等基础功能不受影响。
// 密钥只从服务端环境变量读，绝不写进代码、日志和返回内容。
//
// 接口：POST https://api.snapedit.app/v1/images/remove-background
//   请求头 api-key: <密钥>，multipart 字段 input_image 传原图，
//   返回 JSON，结果透明 PNG 的下载地址在 data[0].url。
//   每次调用扣 1 credit；失败不自动重试，避免重复扣费。
// 注意：必须带浏览器 User-Agent，否则会被 Cloudflare 拦（403 / error code 1010），
// 结果图下载同样要带。

const SNAPEDIT_URL = 'https://api.snapedit.app/v1/images/remove-background';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const ALLOWED_TYPES = ['image/jpeg', 'image/png'];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
// 请求体声明上限：10MB 图片 + multipart 边界和字段头的余量
const MAX_REQUEST_BYTES = MAX_FILE_SIZE + 256 * 1024;
const API_TIMEOUT_MS = 60_000;
const DOWNLOAD_TIMEOUT_MS = 60_000;
// 结果图下载上限 20MB（透明 PNG 一般 1–3MB）
const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;

function fail(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.SNAPEDIT_API_KEY;
  if (!apiKey) {
    return fail('抠图服务未配置：服务器缺少 SNAPEDIT_API_KEY，请联系站长配置后再试', 503);
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return fail('图片不能超过 10MB', 413);
  }

  let file: File | null = null;
  try {
    const formData = await request.formData();
    const value = formData.get('input_image') ?? formData.get('image');
    if (value instanceof File) file = value;
  } catch {
    return fail('请求格式不对，请重新上传图片', 400);
  }
  if (!file) {
    return fail('请先上传一张图片', 400);
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return fail('只支持 JPG / PNG', 400);
  }
  if (file.size > MAX_FILE_SIZE) {
    return fail('图片不能超过 10MB', 413);
  }

  // 转发给 SnapEdit
  const upstreamForm = new FormData();
  upstreamForm.append('input_image', file, file.name || 'photo.jpg');

  let resultUrl = '';
  try {
    const response = await fetch(SNAPEDIT_URL, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'User-Agent': BROWSER_UA,
      },
      body: upstreamForm,
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (!response.ok) {
      // 不透传上游原文，避免把内部信息带给浏览器
      return fail(
        response.status === 401 || response.status === 403
          ? '抠图服务鉴权失败，请联系站长检查配置'
          : '抠图失败，请换一张清晰的原图重试',
        502,
      );
    }
    const result = (await response.json()) as { data?: Array<{ url?: string }> };
    resultUrl = result.data?.[0]?.url ?? '';
  } catch {
    return fail('抠图服务暂时连不上，请稍后重试', 502);
  }
  if (!resultUrl) {
    return fail('抠图失败，请换一张清晰的原图重试', 502);
  }

  // 下载透明 PNG 并以图片流返回（下载失败不重调接口，避免重复扣费）
  try {
    const download = await fetch(resultUrl, {
      headers: { 'User-Agent': BROWSER_UA },
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
    if (!download.ok) {
      return fail('抠图结果下载失败，请重试', 502);
    }
    const buffer = await download.arrayBuffer();
    if (buffer.byteLength > MAX_DOWNLOAD_BYTES) {
      return fail('抠图结果过大，请换一张小一点的原图重试', 502);
    }
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return fail('抠图结果下载失败，请重试', 502);
  }
}
