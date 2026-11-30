'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ToolHeader } from '@/components/tool-header';
import {
  Search,
  Copy,
  Check,
  Monitor,
  Globe,
  ShoppingCart,
  ChevronDown,
  ChevronUp,
  Ruler,
} from 'lucide-react';
import mediaData from '@/../data/media-platform-sizes.json';

interface PlatformSize {
  type: string;
  name: string;
  width: number;
  height: number | string;
  format: string;
  sizeLimit: string;
  note: string;
}

interface Platform {
  id: string;
  name: string;
  logo: string;
  color: string;
  sizes: PlatformSize[];
}

type SizeType = 'all' | 'avatar' | 'background' | 'cover' | 'cover-square' | 'cover-vertical' | 'cover-horizontal' | 'content';

const sizeTypeLabels: Record<string, string> = {
  all: '全部类型',
  avatar: '头像',
  background: '背景图',
  cover: '图文/视频封面',
  'cover-square': '方形封面',
  'cover-vertical': '竖版封面',
  'cover-horizontal': '横版封面',
  content: '内容配图',
};

export default function MediaPlatformSizesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<'all' | 'domestic' | 'international' | 'ecommerce'>('all');
  const [selectedSizeType, setSelectedSizeType] = useState<SizeType>('all');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [expandedPlatforms, setExpandedPlatforms] = useState<Set<string>>(new Set());

  const domesticPlatforms = mediaData.platforms.domestic as Platform[];
  const internationalPlatforms = mediaData.platforms.international as Platform[];
  const ecommercePlatforms = (mediaData.platforms.ecommerce as Platform[]) || [];

  // 获取所有平台
  const allPlatforms = useMemo(() => {
    if (selectedRegion === 'domestic') return domesticPlatforms;
    if (selectedRegion === 'international') return internationalPlatforms;
    if (selectedRegion === 'ecommerce') return ecommercePlatforms;
    return [...domesticPlatforms, ...internationalPlatforms, ...ecommercePlatforms];
  }, [selectedRegion, domesticPlatforms, internationalPlatforms, ecommercePlatforms]);

  // 过滤结果
  const filteredPlatforms = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return allPlatforms
      .map((platform) => {
        // 按名称搜索
        if (query && !platform.name.toLowerCase().includes(query)) {
          return null;
        }

        // 按尺寸类型过滤
        if (selectedSizeType !== 'all') {
          const filteredSizes = platform.sizes.filter((size) => {
            if (selectedSizeType === 'cover') {
              return size.type.includes('cover');
            }
            return size.type === selectedSizeType;
          });

          if (filteredSizes.length === 0) return null;

          return { ...platform, sizes: filteredSizes };
        }

        return platform;
      })
      .filter(Boolean) as Platform[];
  }, [searchQuery, selectedSizeType, allPlatforms]);

  // 复制尺寸
  const copySize = async (width: number, height: number | string) => {
    const text = height === '自适应' ? `${width} × 自适应` : `${width} × ${height}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(null), 2000);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  // 切换平台展开状态
  const togglePlatform = (platformId: string) => {
    setExpandedPlatforms((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(platformId)) {
        newSet.delete(platformId);
      } else {
        newSet.add(platformId);
      }
      return newSet;
    });
  };

  // 获取比例
  const getRatio = (width: number, height: number | string) => {
    if (typeof height === 'string') return '-';
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const divisor = gcd(width, height);
    return `${width / divisor}:${height / divisor}`;
  };

  // 统计
  const totalCount = useMemo(() => {
    return filteredPlatforms.reduce((acc, p) => acc + p.sizes.length, 0);
  }, [filteredPlatforms]);

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Ruler} title="新媒体平台常用尺寸" />

      <main className="container px-4 py-6 max-w-5xl">
        {/* 搜索和筛选 */}
        <Card className="border-border/50 mb-6">
          <CardContent className="pt-4">
            {/* 搜索框 */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="搜索平台名称..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* 地区筛选 */}
            <div className="mb-4">
              <span className="text-sm font-medium mb-2 block">平台地区</span>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant={selectedRegion === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedRegion('all')}
                  className="text-xs"
                >
                  全部平台
                </Button>
                <Button
                  variant={selectedRegion === 'domestic' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedRegion('domestic')}
                  className="text-xs gap-1"
                >
                  <Monitor className="h-3 w-3" />
                  国内平台
                </Button>
                <Button
                  variant={selectedRegion === 'international' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedRegion('international')}
                  className="text-xs gap-1"
                >
                  <Globe className="h-3 w-3" />
                  国外平台
                </Button>
                <Button
                  variant={selectedRegion === 'ecommerce' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedRegion('ecommerce')}
                  className="text-xs gap-1"
                >
                  <ShoppingCart className="h-3 w-3" />
                  电商平台
                </Button>
              </div>
            </div>

            {/* 尺寸类型筛选 */}
            <div>
              <span className="text-sm font-medium mb-2 block">尺寸类型</span>
              <div className="flex gap-2 flex-wrap">
                {Object.entries(sizeTypeLabels).map(([key, label]) => (
                  <Button
                    key={key}
                    variant={selectedSizeType === key ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedSizeType(key as SizeType)}
                    className="text-xs"
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 统计 */}
        <div className="text-sm text-muted-foreground mb-4">
          共 <span className="font-medium text-foreground">{filteredPlatforms.length}</span> 个平台，
          <span className="font-medium text-foreground">{totalCount}</span> 个尺寸规格
        </div>

        {/* 平台列表 */}
        <div className="space-y-4">
          {filteredPlatforms.map((platform) => {
            const isExpanded = expandedPlatforms.has(platform.id);

            return (
              <Card key={platform.id} className="border-border/50 overflow-hidden">
                {/* 平台标题 */}
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => togglePlatform(platform.id)}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center text-xl"
                      style={{ backgroundColor: `${platform.color}20` }}
                    >
                      {platform.logo}
                    </div>
                    <div>
                      <h3 className="font-semibold">{platform.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {platform.sizes.length} 个尺寸规格
                      </p>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>

                {/* 尺寸列表 */}
                {isExpanded && (
                  <div className="border-t">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/30 text-xs">
                          <tr>
                            <th className="px-4 py-2 text-left font-medium">类型</th>
                            <th className="px-4 py-2 text-left font-medium">名称</th>
                            <th className="px-4 py-2 text-left font-medium">尺寸</th>
                            <th className="px-4 py-2 text-left font-medium">比例</th>
                            <th className="px-4 py-2 text-left font-medium">格式</th>
                            <th className="px-4 py-2 text-left font-medium">大小限制</th>
                            <th className="px-4 py-2 text-left font-medium">备注</th>
                          </tr>
                        </thead>
                        <tbody className="text-sm">
                          {platform.sizes.map((size, index) => (
                            <tr
                              key={`${platform.id}-${index}`}
                              className="border-t hover:bg-muted/20 transition-colors"
                            >
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary">
                                  {sizeTypeLabels[size.type] || size.type}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-medium">{size.name}</td>
                              <td className="px-4 py-3">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copySize(size.width, size.height);
                                  }}
                                  className="font-mono text-primary hover:underline cursor-pointer"
                                >
                                  {size.width} × {size.height}
                                  {copiedText === `${size.width} × ${size.height}` && (
                                    <Check className="inline h-3 w-3 ml-1 text-green-500" />
                                  )}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {getRatio(size.width, size.height)}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">{size.format}</td>
                              <td className="px-4 py-3 text-muted-foreground">{size.sizeLimit}</td>
                              <td className="px-4 py-3 text-muted-foreground text-xs">{size.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {/* 无结果 */}
        {filteredPlatforms.length === 0 && (
          <Card className="border-border/50">
            <CardContent className="pt-6 pb-6 text-center">
              <Ruler className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">未找到匹配的平台或尺寸</p>
            </CardContent>
          </Card>
        )}

        {/* 提示 */}
        <Card className="border-border/50 mt-6 bg-muted/30">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">提示：</span>
              数据来源于各平台官方文档，更新于 {mediaData.lastUpdate}。由于平台可能会更新规范，建议以官方最新公布为准。点击尺寸可直接复制。
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
