import { promises as fs } from 'fs';
import path from 'path';
import type { ToolConfig } from '@/lib/tools';
import { ToolGrid } from '@/components/tool-grid';
import HomePage from '@/app/page';

async function getTools(): Promise<ToolConfig[]> {
  try {
    const filePath = path.join(process.cwd(), 'data', 'tools.json');
    const content = await fs.readFile(filePath, 'utf-8');
    const tools: ToolConfig[] = JSON.parse(content);
    return tools.filter((t) => t.visible !== false);
  } catch {
    return [];
  }
}

interface BannerData {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  image?: string;
  link?: string;
  gradient?: string;
  visible?: boolean;
  order?: number;
}

async function getBanners(): Promise<BannerData[]> {
  try {
    const filePath = path.join(process.cwd(), 'data', 'banners.json');
    const content = await fs.readFile(filePath, 'utf-8');
    const banners: BannerData[] = JSON.parse(content);
    return banners
      .filter((b) => b.visible)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  } catch {
    return [];
  }
}

export async function ToolGridSSR() {
  const tools = await getTools();
  return <ToolGrid mode="content" initialToolConfigs={tools} />;
}

export async function HomePageSSR() {
  const tools = await getTools();
  const banners = await getBanners();
  return <HomePage initialToolConfigs={tools} initialBanners={banners} />;
}
