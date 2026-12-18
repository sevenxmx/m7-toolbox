import {
  Image,
  Video,
  Calculator,
  Type,
  Droplet,
  QrCode,
  LucideIcon,
  Package,
  FileText,
  Link,
  Code,
  Music,
  File,
  Folder,
  Settings,
  Zap,
  Globe,
  Mail,
  Phone,
  Camera,
  Palette,
  Scissors,
  Download,
  Upload,
  Search,
  Lock,
  Key,
  Clock,
  Calendar,
  Map,
  Cloud,
  Keyboard,
  Ruler,
  Layers,
  Grid3X3,
  Shield,
  Volume2,
  Crop,
  IdCard,
} from 'lucide-react';

// 工具类型定义
export interface Tool {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  color: string; // 图标背景颜色
  href?: string; // 工具链接地址
  category?: string; // 工具分类
  visible?: boolean; // 是否显示
  order?: number; // 排序
}

// 图标映射表
export const ICON_MAP: Record<string, LucideIcon> = {
  Image,
  Video,
  Calculator,
  Type,
  Droplet,
  QrCode,
  Package,
  FileText,
  Link,
  Code,
  Music,
  File,
  Folder,
  Settings,
  Zap,
  Globe,
  Mail,
  Phone,
  Camera,
  Palette,
  Scissors,
  Download,
  Upload,
  Search,
  Lock,
  Key,
  Clock,
  Calendar,
  Map,
  Keyboard,
  Ruler,
  Layers,
  Grid3X3,
  Shield,
  Volume2,
  Crop,
  IdCard,
  Weather: Cloud,
};

// 工具配置接口（API 返回的格式）
export interface ToolConfig {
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

// 从服务器获取工具配置
export async function fetchTools(): Promise<Tool[]> {
  try {
    const response = await fetch('/api/admin/tools');
    const result = await response.json();
    
    if (result.success && Array.isArray(result.data)) {
      return result.data
        .filter((t: ToolConfig) => t.visible)
        .sort((a: ToolConfig, b: ToolConfig) => a.order - b.order)
        .map((t: ToolConfig) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          icon: ICON_MAP[t.icon] || Package,
          color: t.color,
          href: t.href,
          category: t.category,
          visible: t.visible,
          order: t.order,
        }));
    }
    return [];
  } catch {
    return [];
  }
}

// 默认工具列表（用于 SSR 或降级）
export const tools: Tool[] = [
  {
    id: 'image-compress',
    name: '图片压缩',
    description: '批量压缩图片大小',
    icon: Image,
    color: 'bg-pink-500',
    category: '图像工具',
    href: '/tools/image-compress',
    visible: true,
    order: 1,
  },
  {
    id: 'image-watermark',
    name: '图片加水印',
    description: '批量添加图片水印',
    icon: Droplet,
    color: 'bg-cyan-500',
    category: '图像工具',
    href: '/tools/image-watermark',
    visible: true,
    order: 2,
  },
  {
    id: 'qr-code',
    name: '二维码生成',
    description: '生成自定义二维码',
    icon: QrCode,
    color: 'bg-purple-500',
    category: '图像工具',
    href: '/tools/qr-code',
    visible: true,
    order: 3,
  },
  {
    id: 'video-parser',
    name: '视频解析下载',
    description: '解析下载短视频',
    icon: Video,
    color: 'bg-rose-500',
    category: '媒体工具',
    href: '/tools/video-parser',
    visible: true,
    order: 4,
  },
  {
    id: 'unit-converter',
    name: '单位转换器',
    description: '常用单位快速转换',
    icon: Calculator,
    color: 'bg-blue-500',
    category: '实用工具',
    href: '/tools/unit-converter',
    visible: true,
    order: 5,
  },
  {
    id: 'number-to-chinese',
    name: '数字转中文大写',
    description: '金额数字转大写',
    icon: Type,
    color: 'bg-amber-500',
    category: '实用工具',
    href: '/tools/number-to-chinese',
    visible: true,
    order: 6,
  },
];

// 按分类获取工具
export function getToolsByCategory(): Record<string, Tool[]> {
  return tools.reduce(
    (acc, tool) => {
      const category = tool.category || '其他';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(tool);
      return acc;
    },
    {} as Record<string, Tool[]>
  );
}
