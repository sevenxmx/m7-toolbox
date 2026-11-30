'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Save, RotateCcw, Globe, FileText, Share2 } from 'lucide-react';
import { AdminNav } from '@/components/admin-nav';
import { toast } from 'sonner';

interface SEOConfig {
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

const PAGE_LABELS: { [key: string]: string } = {
  home: '首页',
  tools: '工具列表',
  inspiration: '灵感库',
  articles: '动态',
  customerService: '小助手',
  about: '关于我们',
};

export default function AdminSEOPage() {
  const [config, setConfig] = useState<SEOConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 加载 SEO 配置
  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/seo');
      const result = await response.json();
      if (result.success) {
        setConfig(result.data);
      } else {
        toast.error('加载 SEO 配置失败');
      }
    } catch {
      toast.error('加载 SEO 配置失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // 保存 SEO 配置
  const saveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const response = await fetch('/api/admin/seo', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const result = await response.json();
      if (result.success) {
        toast.success('保存成功');
      } else {
        toast.error('保存失败');
      }
    } catch {
      toast.error('保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 更新网站配置
  const updateSiteConfig = (key: keyof SEOConfig['site'], value: string) => {
    if (!config) return;
    setConfig({
      ...config,
      site: { ...config.site, [key]: value },
    });
  };

  // 更新页面配置
  const updatePageConfig = (page: string, key: string, value: string) => {
    if (!config) return;
    setConfig({
      ...config,
      pages: {
        ...config.pages,
        [page]: {
          ...config.pages[page],
          [key]: value,
        },
      },
    });
  };

  // 更新 OpenGraph 配置
  const updateOGConfig = (key: keyof SEOConfig['openGraph'], value: string) => {
    if (!config) return;
    setConfig({
      ...config,
      openGraph: { ...config.openGraph, [key]: value },
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="text-muted-foreground">加载中...</span>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="text-muted-foreground">配置加载失败</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminNav current="seo" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">SEO 设置</h2>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={loadConfig}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    重置
                  </Button>
                  <Button size="sm" onClick={saveConfig} disabled={saving}>
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? '保存中...' : '保存配置'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 配置内容 */}
          <Tabs defaultValue="site">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="site" className="gap-2">
                <Globe className="h-4 w-4" />
                全局设置
              </TabsTrigger>
              <TabsTrigger value="pages" className="gap-2">
                <FileText className="h-4 w-4" />
                页面设置
              </TabsTrigger>
              <TabsTrigger value="og" className="gap-2">
                <Share2 className="h-4 w-4" />
                Open Graph
              </TabsTrigger>
            </TabsList>

            {/* 全局设置 */}
            <TabsContent value="site" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">网站全局 SEO</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    设置网站的全局 SEO 信息，将作为默认值使用
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>网站标题</Label>
                    <Input
                      value={config.site.title}
                      onChange={(e) => updateSiteConfig('title', e.target.value)}
                      placeholder="网站标题"
                    />
                    <p className="text-xs text-muted-foreground">
                      显示在浏览器标签页和搜索结果中
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>网站描述</Label>
                    <Textarea
                      value={config.site.description}
                      onChange={(e) => updateSiteConfig('description', e.target.value)}
                      placeholder="网站描述"
                      rows={3}
                    />
                    <p className="text-xs text-muted-foreground">
                      在搜索结果中显示的网站描述，建议 150-300 字符
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>关键词</Label>
                    <Input
                      value={config.site.keywords}
                      onChange={(e) => updateSiteConfig('keywords', e.target.value)}
                      placeholder="关键词1,关键词2,关键词3"
                    />
                    <p className="text-xs text-muted-foreground">
                      用逗号分隔的关键词
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>作者</Label>
                    <Input
                      value={config.site.author}
                      onChange={(e) => updateSiteConfig('author', e.target.value)}
                      placeholder="作者名称"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Favicon 路径</Label>
                    <Input
                      value={config.site.favicon}
                      onChange={(e) => updateSiteConfig('favicon', e.target.value)}
                      placeholder="/favicon.ico"
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 页面设置 */}
            <TabsContent value="pages" className="space-y-4 mt-4">
              {Object.entries(config.pages).map(([pageKey, pageConfig]) => (
                <Card key={pageKey}>
                  <CardHeader>
                    <CardTitle className="text-base">
                      {PAGE_LABELS[pageKey] || pageKey}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>页面标题</Label>
                      <Input
                        value={pageConfig.title}
                        onChange={(e) => updatePageConfig(pageKey, 'title', e.target.value)}
                        placeholder="页面标题"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>页面描述</Label>
                      <Textarea
                        value={pageConfig.description}
                        onChange={(e) => updatePageConfig(pageKey, 'description', e.target.value)}
                        placeholder="页面描述"
                        rows={2}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>关键词</Label>
                      <Input
                        value={pageConfig.keywords}
                        onChange={(e) => updatePageConfig(pageKey, 'keywords', e.target.value)}
                        placeholder="关键词"
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>

            {/* Open Graph */}
            <TabsContent value="og" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Open Graph 设置</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    配置社交媒体分享时显示的信息
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>类型</Label>
                    <Input
                      value={config.openGraph.type}
                      onChange={(e) => updateOGConfig('type', e.target.value)}
                      placeholder="website"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>站点名称</Label>
                    <Input
                      value={config.openGraph.siteName}
                      onChange={(e) => updateOGConfig('siteName', e.target.value)}
                      placeholder="站点名称"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>语言区域</Label>
                    <Input
                      value={config.openGraph.locale}
                      onChange={(e) => updateOGConfig('locale', e.target.value)}
                      placeholder="zh_CN"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>分享图片</Label>
                    <Input
                      value={config.openGraph.image}
                      onChange={(e) => updateOGConfig('image', e.target.value)}
                      placeholder="/og-image.png"
                    />
                    <p className="text-xs text-muted-foreground">
                      分享时显示的预览图片，建议尺寸 1200x630
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* 提示 */}
          <Card>
            <CardContent className="pt-4">
              <div className="text-sm text-muted-foreground space-y-1">
                <p>• SEO 设置会影响搜索引擎收录和社交媒体分享效果</p>
                <p>• 页面设置会覆盖全局设置，用于特定页面的优化</p>
                <p>• 建议定期更新关键词和描述，保持内容新鲜度</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
