import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// AI 抠图场景提示词配置
// 注意：这里只管提示词，不管密钥。密钥只在服务端环境变量里，见 /api/image-remove-bg。
export interface RemoveBgScene {
  id: string;
  name: string;
  description: string;
  prompt: string;
}

export interface RemoveBgPromptsConfig {
  version: number;
  updatedAt: string;
  scenes: RemoveBgScene[];
}

// 场景 id 白名单（与 data/remove-bg-prompts.json 保持一致）
export const SCENE_IDS = ['portrait', 'product', 'pet', 'complex', 'element', 'idphoto'] as const;
export type SceneId = (typeof SCENE_IDS)[number];

// 默认配置（与 data/remove-bg-prompts.json 保持一致；JSON 缺失或损坏时兜底）
export const DEFAULT_PROMPTS: RemoveBgPromptsConfig = {
  version: 1,
  updatedAt: '2026-12-02',
  scenes: [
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
  ],
};

// 配置文件路径
const CONFIG_PATH = path.join(process.cwd(), 'data', 'remove-bg-prompts.json');

// 单个场景结构是否完整（id 在白名单、提示词非空）
function isValidScene(s: unknown): s is RemoveBgScene {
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
async function readPromptsConfig(): Promise<RemoveBgPromptsConfig> {
  try {
    const data = await fs.readFile(CONFIG_PATH, 'utf-8');
    const parsed = JSON.parse(data) as RemoveBgPromptsConfig;
    if (!parsed || !Array.isArray(parsed.scenes)) {
      return DEFAULT_PROMPTS;
    }
    // 只留结构完整的场景；损坏的条目丢弃，全坏了回默认配置
    const scenes = parsed.scenes.filter(isValidScene);
    if (scenes.length === 0) {
      return DEFAULT_PROMPTS;
    }
    return { ...parsed, scenes };
  } catch {
    return DEFAULT_PROMPTS;
  }
}

// 校验配置结构：必须是 6 个已知场景，提示词不能为空
function validateConfig(config: unknown): config is RemoveBgPromptsConfig {
  if (!config || typeof config !== 'object') return false;
  const scenes = (config as { scenes?: unknown }).scenes;
  if (!Array.isArray(scenes) || scenes.length !== SCENE_IDS.length) return false;
  const ids = new Set<string>();
  for (const s of scenes) {
    if (!s || typeof s !== 'object') return false;
    const scene = s as { id?: unknown; name?: unknown; description?: unknown; prompt?: unknown };
    if (typeof scene.id !== 'string' || !(SCENE_IDS as readonly string[]).includes(scene.id)) return false;
    if (ids.has(scene.id)) return false;
    ids.add(scene.id);
    if (typeof scene.name !== 'string' || scene.name.trim().length === 0 || scene.name.length > 20) return false;
    if (typeof scene.description !== 'string' || scene.description.length > 100) return false;
    if (typeof scene.prompt !== 'string' || scene.prompt.trim().length === 0 || scene.prompt.length > 2000) return false;
  }
  return true;
}

// 写入提示词配置
async function writePromptsConfig(config: RemoveBgPromptsConfig): Promise<void> {
  await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  await fs.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}

// GET - 获取提示词配置
export async function GET() {
  try {
    const config = await readPromptsConfig();
    return NextResponse.json({ success: true, data: config });
  } catch {
    return NextResponse.json(
      { success: false, error: '读取抠图提示词配置失败' },
      { status: 500 }
    );
  }
}

// PUT - 更新提示词配置
export async function PUT(request: NextRequest) {
  try {
    const config = await request.json();
    if (!validateConfig(config)) {
      return NextResponse.json(
        { success: false, error: '配置结构不对：需要 6 个场景，提示词不能为空' },
        { status: 400 }
      );
    }
    const next: RemoveBgPromptsConfig = {
      version: typeof config.version === 'number' ? config.version : 1,
      updatedAt: new Date().toISOString().slice(0, 10),
      scenes: config.scenes.map((s: RemoveBgScene) => ({
        id: s.id,
        name: s.name.trim(),
        description: (s.description || '').trim(),
        prompt: s.prompt.trim(),
      })),
    };
    await writePromptsConfig(next);
    return NextResponse.json({ success: true, message: '保存成功' });
  } catch {
    return NextResponse.json(
      { success: false, error: '保存抠图提示词配置失败' },
      { status: 500 }
    );
  }
}
