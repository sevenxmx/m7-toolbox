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
  ChevronDown,
  ChevronUp,
  Ruler,
  Layers,
  Type,
} from 'lucide-react';
import adData from '@/../data/ad-design-sizes.json';

interface AdItem {
  id: string;
  name: string;
  width: number;
  height: number;
  depth?: number;
  diameter?: number;
  unit: string;
  printDpi: string;
  pixelSize: string;
  materials: string[];
  usage: string;
  notes: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  items: AdItem[];
}

interface FontSizeRow {
  size: string;
  pt: number;
  mm: number;
  px72: number;
  px300: number;
  usage: string;
}

export default function AdDesignSizesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [showFontSizeTable, setShowFontSizeTable] = useState(false);

  const categories = adData.categories as Category[];
  const fontSizeTable = adData.fontSizeTable as { title: string; description: string; headers: string[]; rows: FontSizeRow[] };

  // 获取所有项目
  const allItems = useMemo(() => {
    return categories.flatMap((cat) =>
      cat.items.map((item) => ({ ...item, categoryId: cat.id, categoryName: cat.name, categoryColor: cat.color, categoryIcon: cat.icon }))
    );
  }, [categories]);

  // 过滤结果
  const filteredCategories = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return categories
      .map((category) => {
        // 按分类筛选
        if (selectedCategory !== 'all' && category.id !== selectedCategory) {
          return null;
        }

        // 按名称搜索
        const filteredItems = category.items.filter((item) => {
          if (!query) return true;
          return (
            item.name.toLowerCase().includes(query) ||
            item.usage.toLowerCase().includes(query) ||
            item.materials.some((m) => m.toLowerCase().includes(query))
          );
        });

        if (filteredItems.length === 0) return null;

        return { ...category, items: filteredItems };
      })
      .filter(Boolean) as Category[];
  }, [searchQuery, selectedCategory, categories]);

  // 复制尺寸
  const copySize = async (width: number, height: number | string, unit: string) => {
    const text = `${width}${unit} × ${height}${unit}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(null), 2000);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  // 切换展开状态
  const toggleItem = (itemId: string) => {
    setExpandedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  // 统计
  const totalCount = useMemo(() => {
    return filteredCategories.reduce((acc, cat) => acc + cat.items.length, 0);
  }, [filteredCategories]);

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Layers} title="常用广告设计尺寸" />

      <main className="container px-4 py-6 max-w-5xl">
        {/* 搜索和筛选 */}
        <Card className="border-border/50 mb-6">
          <CardContent className="pt-4">
            {/* 搜索框 */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="搜索物料名称、用途或材料..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* 分类筛选 */}
            <div>
              <span className="text-sm font-medium mb-2 block">物料分类</span>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant={selectedCategory === 'all' && !showFontSizeTable ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('all');
                    setShowFontSizeTable(false);
                  }}
                  className="text-xs"
                >
                  全部类型
                </Button>
                {categories.map((category) => (
                  <Button
                    key={category.id}
                    variant={selectedCategory === category.id && !showFontSizeTable ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setSelectedCategory(category.id);
                      setShowFontSizeTable(false);
                    }}
                    className="text-xs gap-1"
                  >
                    <span>{category.icon}</span>
                    {category.name}
                  </Button>
                ))}
                <Button
                  variant={showFontSizeTable ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setShowFontSizeTable(true)}
                  className="text-xs gap-1"
                >
                  <Type className="h-3 w-3" />
                  字号对照表
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 统计 */}
        {!showFontSizeTable && (
          <div className="text-sm text-muted-foreground mb-4">
            共 <span className="font-medium text-foreground">{filteredCategories.length}</span> 个分类，
            <span className="font-medium text-foreground">{totalCount}</span> 个物料规格
          </div>
        )}

        {/* 字号对照表 */}
        {showFontSizeTable && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Type className="h-5 w-5 text-pink-500" />
              <h2 className="text-lg font-semibold">{fontSizeTable.title}</h2>
            </div>
            <p className="text-sm text-muted-foreground">{fontSizeTable.description}</p>
            
            <Card className="border-border/50 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/30">
                    <tr>
                      {fontSizeTable.headers.map((header, idx) => (
                        <th key={idx} className="px-4 py-3 text-left text-sm font-medium">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {fontSizeTable.rows.map((row, idx) => (
                      <tr key={idx} className="border-t hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-semibold text-primary">{row.size}</span>
                        </td>
                        <td className="px-4 py-3 font-mono">{row.pt}pt</td>
                        <td className="px-4 py-3 font-mono">{row.mm}mm</td>
                        <td className="px-4 py-3 font-mono">{row.px72}px</td>
                        <td className="px-4 py-3 font-mono">{row.px300}px</td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{row.usage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="border-border/50 bg-muted/30">
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">说明：</span>
                  中文字号采用号数制，数字越大字越小；点数制(pt)为国际通用单位，1pt≈0.3527mm。像素尺寸根据分辨率换算：72dpi时1pt=1px，300dpi时1pt≈4.17px。
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 分类列表 */}
        {!showFontSizeTable && (
        <div className="space-y-6">
          {filteredCategories.map((category) => (
            <div key={category.id}>
              {/* 分类标题 */}
              <div className="flex items-center gap-2 mb-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-base"
                  style={{ backgroundColor: `${category.color}20` }}
                >
                  {category.icon}
                </div>
                <h2 className="text-lg font-semibold">{category.name}</h2>
                <span className="text-sm text-muted-foreground">({category.items.length}项)</span>
              </div>

              {/* 物料卡片 */}
              <div className="grid gap-3">
                {category.items.map((item) => {
                  const isExpanded = expandedItems.has(item.id);

                  return (
                    <Card key={item.id} className="border-border/50 overflow-hidden">
                      {/* 物料标题 */}
                      <div
                        className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                        onClick={() => toggleItem(item.id)}
                      >
                        <div className="flex-1">
                          <h3 className="font-semibold">{item.name}</h3>
                          <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Ruler className="h-3 w-3" />
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const height = item.depth 
                                    ? `${item.height}×${item.depth}` 
                                    : item.diameter 
                                      ? `直径${item.diameter}` 
                                      : item.height;
                                  copySize(item.width, height, item.unit);
                                }}
                                className="hover:text-primary cursor-pointer"
                              >
                                {item.width}×{item.height}{item.unit}
                                {item.depth && `×${item.depth}${item.unit}`}
                                {item.diameter && ` (直径${item.diameter}${item.unit})`}
                                {copiedText === `${item.width}${item.unit} × ${item.height}${item.unit}` && (
                                  <Check className="inline h-3 w-3 ml-1 text-green-500" />
                                )}
                              </button>
                            </span>
                            <span>{item.printDpi}</span>
                            <span>{item.pixelSize}</span>
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-5 w-5 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>

                      {/* 详细信息 */}
                      {isExpanded && (
                        <div className="border-t px-4 py-3 bg-muted/10">
                          <div className="grid gap-3 text-sm">
                            {/* 尺寸详情 */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              <div>
                                <span className="text-muted-foreground text-xs">宽度</span>
                                <p className="font-medium">{item.width}{item.unit}</p>
                              </div>
                              <div>
                                <span className="text-muted-foreground text-xs">高度</span>
                                <p className="font-medium">{item.height}{item.unit}</p>
                              </div>
                              {item.depth && (
                                <div>
                                  <span className="text-muted-foreground text-xs">深度</span>
                                  <p className="font-medium">{item.depth}{item.unit}</p>
                                </div>
                              )}
                              {item.diameter && (
                                <div>
                                  <span className="text-muted-foreground text-xs">直径</span>
                                  <p className="font-medium">{item.diameter}{item.unit}</p>
                                </div>
                              )}
                              <div>
                                <span className="text-muted-foreground text-xs">像素尺寸</span>
                                <p className="font-medium">{item.pixelSize}</p>
                              </div>
                            </div>

                            {/* 常用材料 */}
                            <div>
                              <span className="text-muted-foreground text-xs">常用材料</span>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {item.materials.map((material, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary"
                                  >
                                    {material}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* 用途 */}
                            <div>
                              <span className="text-muted-foreground text-xs">适用场景</span>
                              <p className="mt-1">{item.usage}</p>
                            </div>

                            {/* 备注 */}
                            {item.notes && (
                              <div>
                                <span className="text-muted-foreground text-xs">备注</span>
                                <p className="mt-1 text-muted-foreground">{item.notes}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        )}

        {/* 无结果 */}
        {!showFontSizeTable && filteredCategories.length === 0 && (
          <Card className="border-border/50">
            <CardContent className="pt-6 pb-6 text-center">
              <Layers className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">未找到匹配的物料规格</p>
            </CardContent>
          </Card>
        )}

        {/* 提示 */}
        {!showFontSizeTable && (
        <Card className="border-border/50 mt-6 bg-muted/30">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">提示：</span>
              数据来源于行业标准规范，更新于 {adData.lastUpdate}。实际印刷请以厂家要求为准，建议预留出血位。点击物料可查看详细信息，点击尺寸可直接复制。
            </p>
          </CardContent>
        </Card>
        )}
      </main>
    </div>
  );
}
