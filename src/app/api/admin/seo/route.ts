import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// SEO 配置类型
export interface SEOConfig {
  site: {
    title: string;
    description: string;
    keywords: string;
    author: string;
    favicon: string;
  };
  pages: {
    [key: string]: {
      title: string;
      description: string;
      keywords: string;
    };
  };
  openGraph: {
    type: string;
    siteName: string;
    locale: string;
    image: string;
  };
}

// 配置文件路径
const CONFIG_PATH = path.join(process.cwd(), 'data', 'seo.json');

// 默认配置
const DEFAULT_CONFIG: SEOConfig = {
  site: {
    title: 'Me七妙妙屋 - 免费在线工具箱',
    description: 'Me七妙妙屋提供PDF工具、图片处理、视频解析等多种免费在线工具，让工作更高效，让创意更简单。',
    keywords: '在线工具,PDF工具,图片压缩,视频解析,二维码生成,免费工具',
    author: 'Me七妙妙屋',
    favicon: '/favicon.ico',
  },
  pages: {
    home: {
      title: 'Me七妙妙屋 - 免费在线工具箱',
      description: 'Me七妙妙屋提供PDF工具、图片处理、视频解析等多种免费在线工具，让工作更高效，让创意更简单。',
      keywords: '在线工具,PDF工具,图片压缩,视频解析,二维码生成,免费工具',
    },
  },
  openGraph: {
    type: 'website',
    siteName: 'Me七妙妙屋',
    locale: 'zh_CN',
    image: '/og-image.png',
  },
};

// 读取 SEO 配置
async function readSEO(): Promise<SEOConfig> {
  try {
    const data = await fs.readFile(CONFIG_PATH, 'utf-8');
    return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

// 写入 SEO 配置
async function writeSEO(config: SEOConfig): Promise<void> {
  await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  await fs.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}

// GET - 获取 SEO 配置
export async function GET() {
  try {
    const config = await readSEO();
    return NextResponse.json({ success: true, data: config });
  } catch {
    return NextResponse.json(
      { success: false, error: '读取 SEO 配置失败' },
      { status: 500 }
    );
  }
}

// PUT - 更新 SEO 配置
export async function PUT(request: NextRequest) {
  try {
    const config = await request.json();
    await writeSEO(config);
    return NextResponse.json({ success: true, message: '保存成功' });
  } catch {
    return NextResponse.json(
      { success: false, error: '保存 SEO 配置失败' },
      { status: 500 }
    );
  }
}
