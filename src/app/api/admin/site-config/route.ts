import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 网站配置类型
export interface SiteConfig {
  siteName: string;
  logo: {
    type: 'text' | 'image';
    text: string;
    image: string;
    iconBackground: string;
  };
  footer: {
    slogan: string;
  };
}

// 配置文件路径
const CONFIG_PATH = path.join(process.cwd(), 'data', 'site-config.json');

// 默认配置
const DEFAULT_CONFIG: SiteConfig = {
  siteName: 'Me七妙妙屋',
  logo: {
    type: 'text',
    text: 'Me七妙妙屋',
    image: '',
    iconBackground: 'from-purple-500 to-pink-500',
  },
  footer: {
    slogan: '让工作更高效，让创意更简单',
  },
};

// 读取网站配置
async function readSiteConfig(): Promise<SiteConfig> {
  try {
    const data = await fs.readFile(CONFIG_PATH, 'utf-8');
    return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

// 写入网站配置
async function writeSiteConfig(config: SiteConfig): Promise<void> {
  await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  await fs.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}

// GET - 获取网站配置
export async function GET() {
  try {
    const config = await readSiteConfig();
    return NextResponse.json({ success: true, data: config });
  } catch {
    return NextResponse.json(
      { success: false, error: '读取网站配置失败' },
      { status: 500 }
    );
  }
}

// PUT - 更新网站配置
export async function PUT(request: NextRequest) {
  try {
    const config = await request.json();
    await writeSiteConfig(config);
    return NextResponse.json({ success: true, message: '保存成功' });
  } catch {
    return NextResponse.json(
      { success: false, error: '保存网站配置失败' },
      { status: 500 }
    );
  }
}
