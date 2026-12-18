import { readFile } from 'fs/promises';
import { join } from 'path';
import { HomeClient } from '@/components/home-client';

export const dynamic = 'force-dynamic';

// 工具数据类型（与 ToolConfig 保持一致）
interface ToolItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  href: string;
  visible: boolean;
  order: number;
}

// Banner 数据类型
interface BannerConfig {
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

// 服务端组件：直接读取 JSON 文件，无需 API 请求
export default async function HomePage() {
  let initialTools: ToolItem[] = [];
  let initialBanners: BannerConfig[] = [];

  try {
    const toolsPath = join(process.cwd(), 'data', 'tools.json');
    const toolsData = await readFile(toolsPath, 'utf-8');
    const allTools = JSON.parse(toolsData);
    initialTools = allTools
      .filter((t: ToolItem) => t.visible)
      .sort((a: ToolItem, b: ToolItem) => a.order - b.order);
  } catch {
    // 读取失败则使用空数组
  }

  try {
    const bannersPath = join(process.cwd(), 'data', 'banners.json');
    const bannersData = await readFile(bannersPath, 'utf-8');
    const allBanners = JSON.parse(bannersData);
    initialBanners = allBanners
      .filter((b: BannerConfig) => b.visible)
      .sort((a: BannerConfig, b: BannerConfig) => a.order - b.order);
  } catch {
    // 读取失败则使用空数组
  }

  return <HomeClient initialBanners={initialBanners} initialTools={initialTools} />;
}
