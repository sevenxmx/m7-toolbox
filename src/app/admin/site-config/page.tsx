'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Save, RotateCcw, Upload, Trash2, Image as ImageIcon } from 'lucide-react';
import { AdminNav } from '@/components/admin-nav';
import { toast } from 'sonner';

interface SiteConfig {
  siteName: string;
  logo: {
    type: 'text' | 'image';
    text: string;
    image: string;
    iconBackground: string;
  };
  footer: {
    slogan: string;
  };
}

// 图标背景渐变色选项
const GRADIENT_OPTIONS = [
  { value: 'from-purple-500 to-pink-500', label: '紫粉', preview: 'bg-gradient-to-r from-purple-500 to-pink-500' },
  { value: 'from-blue-500 to-cyan-500', label: '蓝青', preview: 'bg-gradient-to-r from-blue-500 to-cyan-500' },
  { value: 'from-orange-500 to-amber-500', label: '橙黄', preview: 'bg-gradient-to-r from-orange-500 to-amber-500' },
  { value: 'from-emerald-500 to-teal-500', label: '绿青', preview: 'bg-gradient-to-r from-emerald-500 to-teal-500' },
  { value: 'from-rose-500 to-red-500', label: '玫红', preview: 'bg-gradient-to-r from-rose-500 to-red-500' },
  { value: 'from-indigo-500 to-violet-500', label: '靛紫', preview: 'bg-gradient-to-r from-indigo-500 to-violet-500' },
];

export default function AdminSiteConfigPage() {
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // 加载配置
  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/site-config');
      const result = await response.json();
      if (result.success) {
        setConfig(result.data);
      } else {
        toast.error('加载配置失败');
      }
    } catch {
      toast.error('加载配置失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // 保存配置
  const saveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const response = await fetch('/api/admin/site-config', {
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

  // 上传 Logo 图片
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !config) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'logo');

      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (result.success) {
        setConfig({
          ...config,
          logo: {
            ...config.logo,
            type: 'image',
            image: result.data.url,
          },
        });
        toast.success('Logo 上传成功');
      } else {
        toast.error('上传失败');
      }
    } catch {
      toast.error('上传失败');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // 切换 Logo 类型
  const toggleLogoType = (type: 'text' | 'image') => {
    if (!config) return;
    setConfig({
      ...config,
      logo: {
        ...config.logo,
        type,
      },
    });
  };

  // 清除 Logo 图片
  const clearLogoImage = () => {
    if (!config) return;
    setConfig({
      ...config,
      logo: {
        ...config.logo,
        type: 'text',
        image: '',
      },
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
      <AdminNav current="site-config" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-2xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">网站设置</h2>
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

          {/* Logo 设置 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Logo 设置</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Logo 类型切换 */}
              <div className="flex items-center gap-4">
                <Label>Logo 类型</Label>
                <div className="flex items-center gap-2">
                  <Button
                    variant={config.logo.type === 'text' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => toggleLogoType('text')}
                  >
                    文字 Logo
                  </Button>
                  <Button
                    variant={config.logo.type === 'image' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => toggleLogoType('image')}
                  >
                    图片 Logo
                  </Button>
                </div>
              </div>

              {/* 文字 Logo 设置 */}
              {config.logo.type === 'text' && (
                <>
                  <div className="space-y-2">
                    <Label>Logo 文字</Label>
                    <Input
                      value={config.logo.text}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          logo: { ...config.logo, text: e.target.value },
                        })
                      }
                      placeholder="网站名称"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>图标背景色</Label>
                    <div className="flex gap-2 flex-wrap">
                      {GRADIENT_OPTIONS.map((gradient) => (
                        <button
                          key={gradient.value}
                          type="button"
                          onClick={() =>
                            setConfig({
                              ...config,
                              logo: { ...config.logo, iconBackground: gradient.value },
                            })
                          }
                          className={`w-10 h-10 rounded-lg ${gradient.preview} ${
                            config.logo.iconBackground === gradient.value
                              ? 'ring-2 ring-primary ring-offset-2'
                              : ''
                          }`}
                          title={gradient.label}
                        />
                      ))}
                    </div>
                  </div>

                  {/* 预览 */}
                  <div className="space-y-2">
                    <Label>预览</Label>
                    <div className="flex items-center gap-2 p-4 bg-muted/30 rounded-lg">
                      <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${config.logo.iconBackground} flex items-center justify-center`}>
                        <ImageIcon className="h-4 w-4 text-white" />
                      </div>
                      <span className="font-bold">{config.logo.text}</span>
                    </div>
                  </div>
                </>
              )}

              {/* 图片 Logo 设置 */}
              {config.logo.type === 'image' && (
                <div className="space-y-4">
                  {config.logo.image ? (
                    <div className="space-y-2">
                      <Label>当前 Logo</Label>
                      <div className="flex items-center gap-4">
                        <img
                          src={config.logo.image}
                          alt="Logo"
                          className="h-10 max-w-48 object-contain"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={clearLogoImage}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          移除
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed rounded-lg p-8 text-center">
                      <ImageIcon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground mb-4">
                        请上传 Logo 图片
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>上传新 Logo</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        disabled={uploading}
                        className="flex-1"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      建议尺寸：高度 32-48px，格式 PNG/SVG
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 页脚设置 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">页脚设置</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>网站名称</Label>
                <Input
                  value={config.siteName}
                  onChange={(e) =>
                    setConfig({ ...config, siteName: e.target.value })
                  }
                  placeholder="网站名称"
                />
              </div>

              <div className="space-y-2">
                <Label>Slogan</Label>
                <Input
                  value={config.footer.slogan}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      footer: { ...config.footer, slogan: e.target.value },
                    })
                  }
                  placeholder="让工作更高效，让创意更简单"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
