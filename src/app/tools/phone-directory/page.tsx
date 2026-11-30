'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ToolHeader } from '@/components/tool-header';
import {
  Search,
  Phone,
  Copy,
  Check,
  AlertTriangle,
  Building2,
  CreditCard,
  Shield,
  Package,
  Plane,
  Globe,
  Zap,
  GraduationCap,
  Newspaper,
  MoreHorizontal,
  X,
} from 'lucide-react';
import phoneData from '@/../data/phone-directory.json';

// 图标映射
const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  'alert-triangle': AlertTriangle,
  'building-2': Building2,
  'phone': Phone,
  'credit-card': CreditCard,
  'shield': Shield,
  'package': Package,
  'plane': Plane,
  'globe': Globe,
  'zap': Zap,
  'graduation-cap': GraduationCap,
  'newspaper': Newspaper,
  'more-horizontal': MoreHorizontal,
};

interface PhoneItem {
  name: string;
  number: string;
  description: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  phones: PhoneItem[];
}

export default function PhoneDirectoryPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);

  const categories = phoneData.categories as Category[];

  // 过滤后的结果
  const filteredResults = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    
    if (!query && !selectedCategory) {
      return categories;
    }

    return categories
      .map((category) => {
        // 如果选中了分类且不匹配，返回空
        if (selectedCategory && category.id !== selectedCategory) {
          return null;
        }

        // 过滤电话
        const filteredPhones = category.phones.filter(
          (phone) =>
            phone.name.toLowerCase().includes(query) ||
            phone.number.includes(query) ||
            phone.description.toLowerCase().includes(query)
        );

        if (filteredPhones.length === 0 && query) {
          return null;
        }

        return {
          ...category,
          phones: query ? filteredPhones : category.phones,
        };
      })
      .filter(Boolean) as Category[];
  }, [searchQuery, selectedCategory, categories]);

  // 统计总数
  const totalCount = useMemo(() => {
    return filteredResults.reduce((acc, cat) => acc + cat.phones.length, 0);
  }, [filteredResults]);

  // 复制电话号码
  const copyNumber = async (number: string) => {
    try {
      await navigator.clipboard.writeText(number);
      setCopiedNumber(number);
      setTimeout(() => setCopiedNumber(null), 2000);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  // 清除搜索
  const clearSearch = () => {
    setSearchQuery('');
    setSelectedCategory(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Phone} title="全国常用电话查询" />

      <main className="container px-4 py-6 max-w-5xl">
        {/* 搜索区域 */}
        <Card className="border-border/50 mb-6">
          <CardContent className="pt-4">
            <div className="flex flex-col sm:flex-row gap-4">
              {/* 搜索框 */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="搜索电话名称、号码或描述..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-10"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              
              {/* 清除按钮 */}
              {(searchQuery || selectedCategory) && (
                <Button variant="outline" onClick={clearSearch} className="shrink-0">
                  清除筛选
                </Button>
              )}
            </div>

            {/* 分类标签 */}
            <div className="flex flex-wrap gap-2 mt-4">
              <Button
                variant={selectedCategory === null ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(null)}
                className="text-xs"
              >
                全部
              </Button>
              {categories.map((category) => {
                const Icon = iconMap[category.icon] || Phone;
                return (
                  <Button
                    key={category.id}
                    variant={selectedCategory === category.id ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory(category.id)}
                    className="text-xs gap-1"
                  >
                    <Icon className="h-3 w-3" />
                    {category.name}
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* 结果统计 */}
        <div className="text-sm text-muted-foreground mb-4">
          共找到 <span className="font-medium text-foreground">{totalCount}</span> 个电话号码
        </div>

        {/* 电话列表 */}
        <div className="space-y-6">
          {filteredResults.map((category) => {
            const Icon = iconMap[category.icon] || Phone;
            
            return (
              <Card key={category.id} className="border-border/50">
                <CardContent className="pt-4">
                  {/* 分类标题 */}
                  <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h2 className="font-semibold">{category.name}</h2>
                      <p className="text-xs text-muted-foreground">
                        {category.phones.length} 个电话
                      </p>
                    </div>
                  </div>

                  {/* 电话列表 */}
                  <div className="grid gap-2">
                    {category.phones.map((phone, index) => (
                      <div
                        key={`${category.id}-${index}`}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors group"
                      >
                        <div className="flex-1 min-w-0 mr-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{phone.name}</span>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {phone.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold text-primary">
                            {phone.number}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => copyNumber(phone.number)}
                          >
                            {copiedNumber === phone.number ? (
                              <Check className="h-4 w-4 text-green-500" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* 无结果提示 */}
        {filteredResults.length === 0 && (
          <Card className="border-border/50">
            <CardContent className="pt-6 pb-6 text-center">
              <Phone className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">未找到匹配的电话号码</p>
              <p className="text-sm text-muted-foreground mt-1">
                请尝试其他搜索词或清除筛选条件
              </p>
            </CardContent>
          </Card>
        )}

        {/* 提示信息 */}
        <Card className="border-border/50 mt-6 bg-muted/30">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">提示：</span>
              点击电话号码旁的复制按钮可快速复制号码。部分电话可能因地区不同而有所差异，请以官方公布为准。
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
