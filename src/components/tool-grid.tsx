'use client';

import { fetchTools, Tool, ToolConfig, ICON_MAP } from '@/lib/tools';
import { ToolCard } from '@/components/tool-card';
import { Loader2, Wrench, ChevronDown, Search } from 'lucide-react';
import { useState, useMemo, useEffect } from 'react';
import { useSearch } from '@/contexts/search-context';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

/** 将 ToolConfig[]（icon 为字符串）转换为 Tool[]（icon 为组件引用） */
function configsToTools(configs: ToolConfig[]): Tool[] {
  return configs.map((c) => ({
    ...c,
    icon: ICON_MAP[c.icon] || Wrench,
  }));
}

interface ToolGridProps {
  /** 
   * mode='content': 只渲染工具列表
   * mode='full': 渲染分类栏+工具列表（独立页面用）
   */
  mode?: 'content' | 'full';
  /** SSR 传入的工具配置（icon 为字符串），客户端自动映射为组件 */
  initialToolConfigs?: ToolConfig[];
  /** 直接传入 Tool[]（icon 已为组件引用），向后兼容 */
  initialTools?: Tool[];
}

export function ToolGrid({ mode = 'full', initialToolConfigs, initialTools }: ToolGridProps) {
  const resolvedTools = useMemo(() => {
    if (initialToolConfigs) return configsToTools(initialToolConfigs);
    if (initialTools) return initialTools;
    return [];
  }, [initialToolConfigs, initialTools]);

  const [tools, setTools] = useState<Tool[]>(resolvedTools);
  const [loading, setLoading] = useState(!resolvedTools.length);
  const [showByCategory, setShowByCategory] = useState(false);
  const { searchQuery, setSearchQuery, selectedCategory, setSelectedCategory } = useSearch();

  // 仅在未传入任何初始数据时才客户端加载
  useEffect(() => {
    if (!initialToolConfigs && !initialTools) {
      fetchTools().then((loadedTools) => {
        setTools(loadedTools);
        setLoading(false);
      });
    }
  }, [initialToolConfigs, initialTools]);

  // 获取所有分类及其工具数量
  const categories = useMemo(() => {
    const cats: { name: string; count: number }[] = [];
    const catMap = new Map<string, number>();
    tools.forEach((tool) => {
      if (tool.category) {
        catMap.set(tool.category, (catMap.get(tool.category) || 0) + 1);
      }
    });
    catMap.forEach((count, name) => {
      cats.push({ name, count });
    });
    return cats;
  }, [tools]);

  const filteredTools = useMemo(() => {
    let result = tools;
    
    // 按分类过滤
    if (selectedCategory) {
      result = result.filter((tool) => tool.category === selectedCategory);
    }
    
    // 按搜索词过滤
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (tool) =>
          tool.name.toLowerCase().includes(query) ||
          tool.description.toLowerCase().includes(query) ||
          tool.category?.toLowerCase().includes(query)
      );
    }
    
    return result;
  }, [searchQuery, tools, selectedCategory]);

  const handleToolClick = (tool: Tool) => {
    console.log('点击工具:', tool.name);
  };

  const toolsByCategory = useMemo(() => {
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
  }, [tools]);

  // 加载状态
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // 工具栏组件（分类选择器 + 搜索框 + 平铺按钮）
  const ToolBar = () => (
    <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4 flex-wrap">
      {/* 桌面端：横向展开的分类标签 */}
      <div className="hidden md:flex items-center gap-1.5 flex-wrap">
        <button
          onClick={() => setSelectedCategory(null)}
          className={cn(
            'px-3 py-1.5 text-sm rounded-md transition-colors touch-manipulation',
            selectedCategory === null
              ? 'bg-primary text-primary-foreground font-medium'
              : 'border border-border text-muted-foreground hover:text-foreground hover:border-primary/50'
          )}
        >
          全部
        </button>
        {categories.map((cat) => (
          <button
            key={cat.name}
            onClick={() => setSelectedCategory(cat.name)}
            className={cn(
              'px-3 py-1.5 text-sm rounded-md transition-colors flex items-center gap-1.5 touch-manipulation',
              selectedCategory === cat.name
                ? 'bg-primary text-primary-foreground font-medium'
                : 'border border-border text-muted-foreground hover:text-foreground hover:border-primary/50'
            )}
          >
            {cat.name}
            <span className={cn(
              'text-xs px-1.5 py-0.5 rounded',
              selectedCategory === cat.name
                ? 'bg-primary-foreground/20 text-primary-foreground'
                : 'bg-muted text-muted-foreground'
            )}>
              {cat.count}
            </span>
          </button>
        ))}
      </div>

      {/* 移动端：下拉选择器 */}
      <div className="md:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 h-9 px-3 touch-manipulation">
              <Wrench className="h-4 w-4" />
              {selectedCategory || '全部分类'}
              <ChevronDown className="h-3.5 w-3.5 ml-1" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem
              onClick={() => setSelectedCategory(null)}
              className={cn(selectedCategory === null && 'bg-primary/10')}
            >
              <span className="flex items-center justify-between w-full">
                <span>全部工具</span>
                <span className="text-xs text-muted-foreground">{tools.length}</span>
              </span>
            </DropdownMenuItem>
            {categories.map((cat) => (
              <DropdownMenuItem
                key={cat.name}
                onClick={() => setSelectedCategory(cat.name)}
                className={cn(selectedCategory === cat.name && 'bg-primary/10')}
              >
                <span className="flex items-center justify-between w-full">
                  <span>{cat.name}</span>
                  <span className="text-xs text-muted-foreground">{cat.count}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* 工具数量 - 移动端隐藏 */}
      <span className="text-sm text-muted-foreground hidden sm:inline">
        共 {filteredTools.length} 个工具
      </span>

      {/* 右侧：搜索框 + 切换按钮 */}
      <div className="flex items-center gap-2 ml-auto">
        {/* 搜索框 */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="搜索..."
            className="pl-8 h-9 w-28 sm:w-40 text-sm bg-background touch-manipulation"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        {/* 分类切换按钮 */}
        <div className="flex items-center gap-0.5 bg-muted/50 rounded-md p-0.5">
          <button
            onClick={() => setShowByCategory(false)}
            className={cn(
              'px-2.5 sm:px-3 py-1.5 text-xs rounded transition-colors touch-manipulation',
              !showByCategory 
                ? 'bg-background text-foreground shadow-sm' 
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            平铺
          </button>
          <button
            onClick={() => setShowByCategory(true)}
            className={cn(
              'px-2.5 sm:px-3 py-1.5 text-xs rounded transition-colors touch-manipulation',
              showByCategory 
                ? 'bg-background text-foreground shadow-sm' 
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            分类
          </button>
        </div>
      </div>
    </div>
  );

  // 只渲染工具列表
  if (mode === 'content') {
    return (
      <>
        <ToolBar />

        {/* 平铺模式 - 默认 */}
        {!showByCategory && (
          <>
            {/* 小屏：垂直紧凑卡片 3列 */}
            <div className="grid grid-cols-3 gap-1.5 sm:hidden">
              {filteredTools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  onClick={handleToolClick}
                  layout="vertical"
                />
              ))}
            </div>
            {/* 大屏：水平卡片 */}
            <div className="hidden sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-6 gap-2.5">
              {filteredTools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  onClick={handleToolClick}
                  layout="horizontal"
                />
              ))}
            </div>
          </>
        )}

        {/* 分类模式 */}
        {showByCategory && Object.entries(toolsByCategory)
          .filter(([category]) => !selectedCategory || category === selectedCategory)
          .map(([category, categoryTools]) => {
            const filtered = categoryTools.filter((tool) =>
              filteredTools.includes(tool)
            );
            if (filtered.length === 0) return null;
            return (
              <div key={category} className="mb-5 sm:mb-6">
                <div className="flex items-center gap-2 mb-2.5 sm:mb-3">
                  <h2 className="text-sm sm:text-base font-semibold text-foreground">{category}</h2>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {filtered.length}
                  </span>
                </div>
                {/* 小屏：垂直紧凑卡片 3列 */}
                <div className="grid grid-cols-3 gap-1.5 sm:hidden">
                  {filtered.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      onClick={handleToolClick}
                      layout="vertical"
                    />
                  ))}
                </div>
                {/* 大屏：水平卡片 */}
                <div className="hidden sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-6 gap-2.5">
                  {filtered.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      onClick={handleToolClick}
                      layout="horizontal"
                    />
                  ))}
                </div>
              </div>
            );
          })}
      </>
    );
  }

  // 完整模式
  return (
    <div className="p-4 sm:p-6">
      <ToolBar />

      {/* 平铺模式 */}
      {!showByCategory && (
        <>
          {/* 小屏：垂直紧凑卡片 3列 */}
          <div className="grid grid-cols-3 gap-1.5 sm:hidden">
            {filteredTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                onClick={handleToolClick}
                layout="vertical"
              />
            ))}
          </div>
          {/* 大屏：水平卡片 */}
          <div className="hidden sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-6 gap-2.5">
            {filteredTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                onClick={handleToolClick}
                layout="horizontal"
              />
            ))}
          </div>
        </>
      )}

      {/* 分类模式 */}
      {showByCategory && Object.entries(toolsByCategory)
        .filter(([category]) => !selectedCategory || category === selectedCategory)
        .map(([category, categoryTools]) => {
          const filtered = categoryTools.filter((tool) =>
            filteredTools.includes(tool)
          );
          if (filtered.length === 0) return null;
          return (
            <div key={category} className="mb-5 sm:mb-6">
              <div className="flex items-center gap-2 mb-2.5 sm:mb-3">
                <h2 className="text-sm sm:text-base font-semibold text-foreground">{category}</h2>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  {filtered.length}
                </span>
              </div>
              {/* 小屏：垂直紧凑卡片 4列 */}
              <div className="grid grid-cols-4 gap-1.5 sm:hidden">
                {filtered.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    onClick={handleToolClick}
                    layout="vertical"
                  />
                ))}
              </div>
              {/* 大屏：水平卡片 */}
              <div className="hidden sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-6 gap-2.5">
                {filtered.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    onClick={handleToolClick}
                    layout="horizontal"
                  />
                ))}
              </div>
            </div>
          );
        })}
    </div>
  );
}
