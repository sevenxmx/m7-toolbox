'use client';

import { useState, useMemo, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ToolHeader } from '@/components/tool-header';
import {
  Search,
  AlertTriangle,
  CheckCircle,
  Shield,
  ChevronDown,
  ChevronRight,
  FileSearch,
  Copy,
  Trash2,
} from 'lucide-react';
import prohibitedData from '@/../data/prohibited-words.json';

interface ProhibitedWord {
  word: string;
  categoryId: string;
  categoryName: string;
  subCategoryId: string;
  subCategoryName: string;
}

interface DetectionResult {
  word: string;
  count: number;
  positions: number[];
  categoryId: string;
  categoryName: string;
  subCategoryId: string;
  subCategoryName: string;
}

interface GroupedResult {
  word: string;
  totalCount: number;
  sources: {
    subCategoryId: string;
    subCategoryName: string;
    count: number;
  }[];
}

export default function ProhibitedWordsPage() {
  const [inputText, setInputText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubCategories, setSelectedSubCategories] = useState<Set<string>>(new Set());
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const categories = prohibitedData.categories;

  // 获取所有违禁词（扁平化）
  const allWords = useMemo(() => {
    const words: ProhibitedWord[] = [];
    categories.forEach((category) => {
      category.subCategories.forEach((subCat) => {
        subCat.words.forEach((word) => {
          words.push({
            word,
            categoryId: category.id,
            categoryName: category.name,
            subCategoryId: subCat.id,
            subCategoryName: subCat.name,
          });
        });
      });
    });
    return words;
  }, [categories]);

  // 根据选中的分类筛选违禁词
  const filteredWords = useMemo(() => {
    if (selectedCategory === 'all' && selectedSubCategories.size === 0) {
      return allWords;
    }

    return allWords.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
        return false;
      }
      if (selectedSubCategories.size > 0 && !selectedSubCategories.has(item.subCategoryId)) {
        return false;
      }
      return true;
    });
  }, [allWords, selectedCategory, selectedSubCategories]);

  // 检测违禁词
  const detectionResults = useMemo(() => {
    if (!inputText.trim()) return [];

    const results: DetectionResult[] = [];

    filteredWords.forEach((item) => {
      const regex = new RegExp(item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      let match;
      const positions: number[] = [];

      while ((match = regex.exec(inputText)) !== null) {
        positions.push(match.index);
      }

      if (positions.length > 0) {
        results.push({
          word: item.word,
          count: positions.length,
          positions,
          categoryId: item.categoryId,
          categoryName: item.categoryName,
          subCategoryId: item.subCategoryId,
          subCategoryName: item.subCategoryName,
        });
      }
    });

    return results.sort((a, b) => b.count - a.count);
  }, [inputText, filteredWords]);

  // 按违禁词分组的结果（用于显示每个词在哪些平台被检测到）
  const groupedResults = useMemo(() => {
    const grouped = new Map<string, GroupedResult>();

    detectionResults.forEach((result) => {
      if (grouped.has(result.word)) {
        const existing = grouped.get(result.word)!;
        existing.totalCount += result.count;
        existing.sources.push({
          subCategoryId: result.subCategoryId,
          subCategoryName: result.subCategoryName,
          count: result.count,
        });
      } else {
        grouped.set(result.word, {
          word: result.word,
          totalCount: result.count,
          sources: [{
            subCategoryId: result.subCategoryId,
            subCategoryName: result.subCategoryName,
            count: result.count,
          }],
        });
      }
    });

    return Array.from(grouped.values()).sort((a, b) => b.totalCount - a.totalCount);
  }, [detectionResults]);

  // 高亮显示文本
  const highlightedText = useMemo(() => {
    if (!inputText || groupedResults.length === 0) return inputText;

    const words = groupedResults.map((r) => r.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${words.join('|')})`, 'gi');

    return inputText.replace(regex, '<mark class="bg-red-500/30 text-red-600 dark:text-red-400 font-semibold px-0.5 rounded">$1</mark>');
  }, [inputText, groupedResults]);

  // 切换分类展开
  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  // 切换子分类选中
  const toggleSubCategory = (subCategoryId: string) => {
    setSelectedSubCategories((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(subCategoryId)) {
        newSet.delete(subCategoryId);
      } else {
        newSet.add(subCategoryId);
      }
      return newSet;
    });
  };

  // 全选/取消全选子分类
  const toggleAllSubCategories = (categoryId: string) => {
    const category = categories.find((c) => c.id === categoryId);
    if (!category) return;

    const subCatIds = category.subCategories.map((s) => s.id);
    const allSelected = subCatIds.every((id) => selectedSubCategories.has(id));

    setSelectedSubCategories((prev) => {
      const newSet = new Set(prev);
      if (allSelected) {
        subCatIds.forEach((id) => newSet.delete(id));
      } else {
        subCatIds.forEach((id) => newSet.add(id));
      }
      return newSet;
    });
  };

  // 清空输入
  const clearInput = () => {
    setInputText('');
  };

  // 复制结果
  const copyResults = async () => {
    const text = groupedResults.map((r) => {
      const sources = r.sources.map((s) => `${s.subCategoryName}(${s.count}处)`).join('、');
      return `${r.word}: ${r.totalCount}处 [${sources}]`;
    }).join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  // 统计
  const uniqueProhibitedCount = groupedResults.length; // 唯一违禁词数
  const totalDetectionCount = detectionResults.length; // 总检测条目数（含重复词在不同平台）

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Shield} title="违禁词检测" />

      <main className="container px-4 py-6 max-w-6xl">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* 左侧：分类选择 */}
          <Card className="border-border/50 lg:col-span-1">
            <CardContent className="pt-4">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <FileSearch className="h-4 w-4" />
                检测范围
              </h3>

              {/* 主分类按钮 */}
              <div className="flex gap-2 flex-wrap mb-4">
                <Button
                  variant={selectedCategory === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedSubCategories(new Set());
                  }}
                  className="text-xs"
                >
                  全部
                </Button>
                {categories.map((category) => (
                  <Button
                    key={category.id}
                    variant={selectedCategory === category.id ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setSelectedCategory(category.id);
                      setSelectedSubCategories(new Set());
                    }}
                    className="text-xs gap-1"
                  >
                    <span>{category.icon}</span>
                    {category.name}
                  </Button>
                ))}
              </div>

              {/* 子分类列表 */}
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {categories.map((category) => {
                  const isExpanded = expandedCategories.has(category.id);
                  const subCats = category.subCategories;
                  const allSelected = subCats.every((s) => selectedSubCategories.has(s.id));
                  const someSelected = subCats.some((s) => selectedSubCategories.has(s.id));

                  return (
                    <div key={category.id} className="border rounded-lg">
                      <div
                        className="flex items-center justify-between p-3 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggleCategory(category.id)}
                      >
                        <div className="flex items-center gap-2">
                          <span>{category.icon}</span>
                          <span className="font-medium">{category.name}</span>
                          <span className="text-xs text-muted-foreground">({subCats.length})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            ref={(el) => {
                              if (el) el.indeterminate = someSelected && !allSelected;
                            }}
                            onChange={(e) => {
                              e.stopPropagation();
                              toggleAllSubCategories(category.id);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="h-4 w-4"
                          />
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t px-3 py-2 space-y-2">
                          {subCats.map((subCat) => (
                            <label
                              key={subCat.id}
                              className="flex items-center gap-2 cursor-pointer hover:bg-muted/20 p-1.5 rounded"
                            >
                              <input
                                type="checkbox"
                                checked={selectedSubCategories.has(subCat.id)}
                                onChange={() => toggleSubCategory(subCat.id)}
                                className="h-4 w-4"
                              />
                              <span className="text-sm">{subCat.icon}</span>
                              <span className="text-sm">{subCat.name}</span>
                              <span className="text-xs text-muted-foreground">({subCat.words.length})</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-muted-foreground mt-4">
                当前已选择 {selectedSubCategories.size || '全部'} 个分类，
                共 {filteredWords.length} 个违禁词
              </p>
            </CardContent>
          </Card>

          {/* 右侧：输入和结果 */}
          <div className="lg:col-span-2 space-y-4">
            {/* 输入区域 */}
            <Card className="border-border/50">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">输入文本</h3>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={clearInput} className="text-xs gap-1">
                      <Trash2 className="h-3 w-3" />
                      清空
                    </Button>
                  </div>
                </div>
                <Textarea
                  placeholder="请输入需要检测的文本内容..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="min-h-[150px] resize-none"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  字数：{inputText.length}
                </p>
              </CardContent>
            </Card>

            {/* 检测结果 */}
            <Card className="border-border/50">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    检测结果
                  </h3>
                  {detectionResults.length > 0 && (
                    <Button variant="outline" size="sm" onClick={copyResults} className="text-xs gap-1">
                      <Copy className="h-3 w-3" />
                      复制结果
                    </Button>
                  )}
                </div>

                {/* 统计 */}
                {inputText && (
                  <div className="flex gap-4 mb-4">
                    {detectionResults.length === 0 ? (
                      <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                        <CheckCircle className="h-5 w-5" />
                        <span className="font-medium">未检测到违禁词</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                          <AlertTriangle className="h-5 w-5" />
                          <span className="font-medium">
                            发现 {uniqueProhibitedCount} 种违禁词，共 {totalDetectionCount} 条检测记录
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* 高亮预览 */}
                {inputText && groupedResults.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium mb-2">文本预览（违禁词已标红）</h4>
                    <div
                      className="p-3 bg-muted/30 rounded-lg text-sm leading-relaxed max-h-[200px] overflow-y-auto whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{ __html: highlightedText }}
                    />
                  </div>
                )}

                {/* 违禁词列表 */}
                {groupedResults.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">违禁词详情</h4>
                    <div className="space-y-2 max-h-[300px] overflow-y-auto">
                      {groupedResults.map((result, index) => (
                        <div
                          key={index}
                          className="p-2 bg-red-500/10 border border-red-500/20 rounded-lg"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              {result.word}
                            </span>
                            <span className="text-sm text-red-600 dark:text-red-400 font-medium">
                              共 {result.totalCount} 处
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {result.sources.map((source, sIdx) => (
                              <Badge key={sIdx} variant="outline" className="text-xs">
                                {source.subCategoryName} ({source.count}处)
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 空状态 */}
                {!inputText && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Search className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>输入文本后将自动检测违禁词</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 提示 */}
            <Card className="border-border/50 bg-muted/30">
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">说明：</span>
                  本工具基于《中华人民共和国广告法》、各平台社区规范、行业监管规定整理。违禁词库更新于 {prohibitedData.lastUpdate}，仅供参考，具体以各平台最新规则为准。
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
