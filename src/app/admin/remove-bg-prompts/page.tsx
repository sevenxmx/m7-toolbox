'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Save, RotateCcw } from 'lucide-react';
import { AdminNav } from '@/components/admin-nav';
import { toast } from 'sonner';

interface RemoveBgScene {
  id: string;
  name: string;
  description: string;
  prompt: string;
}

interface RemoveBgPromptsConfig {
  version: number;
  updatedAt: string;
  scenes: RemoveBgScene[];
}

// 默认提示词（与 data/remove-bg-prompts.json 保持一致）
const DEFAULT_SCENES: RemoveBgScene[] = [
  {
    id: 'complex',
    name: '通用抠图',
    description: '背景再杂也分得清',
    prompt: '背景再杂也先分清主体，只留主体，边缘不残留，背景全部去掉。',
  },
  {
    id: 'portrait',
    name: '肖像',
    description: '发丝细节留住',
    prompt: '保留人物发丝、手指细节，边缘自然过渡，背景全部去掉。',
  },
  {
    id: 'product',
    name: '产品',
    description: '边缘干净利落',
    prompt: '保留产品完整轮廓，边缘干净利落，阴影自然，背景全部去掉。',
  },
  {
    id: 'pet',
    name: '宠物',
    description: '毛发蓬松自然',
    prompt: '保留宠物毛发蓬松感，边缘柔和不生硬，背景全部去掉。',
  },
  {
    id: 'element',
    name: '抠元素',
    description: '只抠主体',
    prompt: '只抠画面里的主体元素，其他东西全部去掉，边缘干净。',
  },
  {
    id: 'idphoto',
    name: '证件照',
    description: '面部清晰，换底色',
    prompt: '按证件照标准抠，面部清晰端正，背景全部去掉，方便换底色。',
  },
];

const DEFAULT_CONFIG: RemoveBgPromptsConfig = {
  version: 1,
  updatedAt: '2026-12-02',
  scenes: DEFAULT_SCENES,
};

export default function AdminRemoveBgPromptsPage() {
  const [config, setConfig] = useState<RemoveBgPromptsConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 加载配置
  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/remove-bg-prompts');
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
      const response = await fetch('/api/admin/remove-bg-prompts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const result = await response.json();
      if (result.success) {
        toast.success('保存成功，改完立即生效');
      } else {
        toast.error(result.error || '保存失败');
      }
    } catch {
      toast.error('保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 恢复默认提示词
  const resetToDefault = () => {
    setConfig({
      ...DEFAULT_CONFIG,
      scenes: DEFAULT_SCENES.map((s) => ({ ...s })),
    });
  };

  const updatePrompt = (id: string, prompt: string) => {
    if (!config) return;
    setConfig({
      ...config,
      scenes: config.scenes.map((s) => (s.id === id ? { ...s, prompt } : s)),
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
      <AdminNav current="tools" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-2xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">AI 抠图设置</h2>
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

          {/* 场景提示词 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">场景提示词</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-sm text-muted-foreground">
                每个场景一句话提示词，发给 gpt-image-2 控制抠图效果。改完保存立即生效，下一次抠图就用新的，不用重启。
              </p>
              {config.scenes.map((scene) => (
                <div key={scene.id} className="space-y-2">
                  <Label>
                    {scene.name}
                    <span className="ml-2 font-normal text-muted-foreground">（{scene.description}）</span>
                  </Label>
                  <Textarea
                    rows={2}
                    value={scene.prompt}
                    onChange={(e) => updatePrompt(scene.id, e.target.value)}
                    placeholder="输入这个场景的提示词"
                  />
                </div>
              ))}
              <div className="pt-1">
                <Button variant="ghost" size="sm" onClick={resetToDefault}>
                  恢复默认提示词
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 密钥说明 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">调用配置</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">
                模型：gpt-image-2（走 APIMart 网关，每次抠图约 0.0085 美元）。
              </p>
              <p className="text-sm text-muted-foreground">
                密钥在服务器 .env.local 里配（APIMART_API_KEY），不在这里显示，也不要把密钥贴到这里。
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
