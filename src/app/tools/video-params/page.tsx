'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ToolHeader } from '@/components/tool-header';
import {
  Search,
  ChevronDown,
  ChevronRight,
  Video,
  Copy,
  Check,
} from 'lucide-react';
import videoParamsData from '@/../data/video-production-params.json';

interface ParamItem {
  label: string;
  value: string;
}

interface ParamGroup {
  name: string;
  params: ParamItem[];
}

interface Section {
  id: string;
  name: string;
  icon: string;
  color: string;
  items: ParamGroup[];
}

export default function VideoProductionParamsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['resolution']));
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const sections = videoParamsData.sections as Section[];

  // 过滤结果
  const filteredSections = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return sections;

    return sections
      .map((section) => {
        const filteredItems = section.items
          .map((item) => {
            const filteredParams = item.params.filter(
              (param) =>
                param.label.toLowerCase().includes(query) ||
                param.value.toLowerCase().includes(query) ||
                item.name.toLowerCase().includes(query)
            );
            if (filteredParams.length === 0) return null;
            return { ...item, params: filteredParams };
          })
          .filter(Boolean) as ParamGroup[];

        if (filteredItems.length === 0) return null;
        return { ...section, items: filteredItems };
      })
      .filter(Boolean) as Section[];
  }, [searchQuery, sections]);

  // 切换分类展开
  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(sectionId)) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }
      return newSet;
    });
  };

  // 切换分组展开
  const toggleGroup = (groupKey: string) => {
    setExpandedGroups((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(groupKey)) {
        newSet.delete(groupKey);
      } else {
        newSet.add(groupKey);
      }
      return newSet;
    });
  };

  // 复制参数
  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedText(value);
      setTimeout(() => setCopiedText(null), 2000);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  // 统计
  const totalParams = useMemo(() => {
    return sections.reduce((acc, section) => {
      return acc + section.items.reduce((itemAcc, item) => itemAcc + item.params.length, 0);
    }, 0);
  }, [sections]);

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Video} title="短视频制作参数建议" />

      <main className="container px-4 py-6 max-w-5xl">
        {/* 搜索 */}
        <Card className="border-border/50 mb-6">
          <CardContent className="pt-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="搜索参数名称或数值..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* 统计 */}
        <div className="text-sm text-muted-foreground mb-4">
          共 <span className="font-medium text-foreground">{sections.length}</span> 个分类，
          <span className="font-medium text-foreground">{totalParams}</span> 个参数项
        </div>

        {/* 分类列表 */}
        <div className="space-y-4">
          {filteredSections.map((section) => {
            const isExpanded = expandedSections.has(section.id);

            return (
              <Card key={section.id} className="border-border/50 overflow-hidden">
                {/* 分类标题 */}
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => toggleSection(section.id)}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center text-xl"
                      style={{ backgroundColor: `${section.color}20` }}
                    >
                      {section.icon}
                    </div>
                    <div>
                      <h3 className="font-semibold">{section.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {section.items.length} 个子项
                      </p>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>

                {/* 参数列表 */}
                {isExpanded && (
                  <div className="border-t">
                    {section.items.map((item, itemIdx) => {
                      const groupKey = `${section.id}-${itemIdx}`;
                      const isGroupExpanded = expandedGroups.has(groupKey);

                      return (
                        <div key={groupKey} className="border-b last:border-b-0">
                          <div
                            className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-muted/20 transition-colors"
                            onClick={() => toggleGroup(groupKey)}
                          >
                            <h4 className="font-medium text-sm">{item.name}</h4>
                            {isGroupExpanded ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>

                          {isGroupExpanded && (
                            <div className="px-4 pb-3">
                              <div className="grid gap-2">
                                {item.params.map((param, paramIdx) => (
                                  <div
                                    key={paramIdx}
                                    className="flex items-center justify-between p-2 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                                  >
                                    <div className="flex items-center gap-2">
                                      <Badge variant="outline" className="text-xs font-normal">
                                        {param.label}
                                      </Badge>
                                    </div>
                                    <button
                                      onClick={() => copyValue(param.value)}
                                      className="flex items-center gap-1 text-sm text-primary hover:underline cursor-pointer"
                                    >
                                      <span className="font-mono">{param.value}</span>
                                      {copiedText === param.value ? (
                                        <Check className="h-3 w-3 text-green-500" />
                                      ) : (
                                        <Copy className="h-3 w-3 opacity-50" />
                                      )}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {/* 无结果 */}
        {filteredSections.length === 0 && (
          <Card className="border-border/50">
            <CardContent className="pt-6 pb-6 text-center">
              <Search className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">未找到匹配的参数</p>
            </CardContent>
          </Card>
        )}

        {/* 提示 */}
        <Card className="border-border/50 mt-6 bg-muted/30">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">说明：</span>
              参数来源于行业标准及主流平台规范，更新于 {videoParamsData.lastUpdate}。不同平台可能有细微差异，请以实际发布要求为准。点击参数值可直接复制。
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
