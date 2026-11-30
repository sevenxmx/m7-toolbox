import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// Banner 配置类型
export interface BannerConfig {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  gradient: string;
  image: string;
  link: string;
  visible: boolean;
  order: number;
}

// 配置文件路径
const CONFIG_PATH = path.join(process.cwd(), 'data', 'banners.json');

// 读取 Banner 配置
async function readBanners(): Promise<BannerConfig[]> {
  try {
    const data = await fs.readFile(CONFIG_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 写入 Banner 配置
async function writeBanners(banners: BannerConfig[]): Promise<void> {
  await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  await fs.writeFile(CONFIG_PATH, JSON.stringify(banners, null, 2), 'utf-8');
}

// GET - 获取所有 Banner
export async function GET() {
  try {
    const banners = await readBanners();
    return NextResponse.json({ success: true, data: banners });
  } catch {
    return NextResponse.json(
      { success: false, error: '读取 Banner 配置失败' },
      { status: 500 }
    );
  }
}

// PUT - 更新 Banner 配置
export async function PUT(request: NextRequest) {
  try {
    const { banners } = await request.json();
    
    if (!Array.isArray(banners)) {
      return NextResponse.json(
        { success: false, error: '无效的 Banner 配置' },
        { status: 400 }
      );
    }

    await writeBanners(banners);
    return NextResponse.json({ success: true, message: '保存成功' });
  } catch {
    return NextResponse.json(
      { success: false, error: '保存 Banner 配置失败' },
      { status: 500 }
    );
  }
}
