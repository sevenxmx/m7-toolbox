'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Save,
  RotateCcw,
  MessageCircle,
  Sparkles,
  Bot,
  Palette,
  Sliders,
  CheckCircle,
  AlertCircle,
  Settings,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AdminNav } from '@/components/admin-nav';

// 可用模型列表
const AVAILABLE_MODELS = [
  { value: 'doubao-seed-1-6-lite-251015', label: 'Lite（快速响应，低成本）', description: '适合简单问答' },
  { value: 'doubao-seed-1-6-251015', label: '标准版（平衡性能）', description: '适合日常对话' },
  { value: 'doubao-seed-1-8-251228', label: 'Pro（多模态优化）', description: '适合复杂场景' },
  { value: 'doubao-seed-2-0-mini-260215', label: 'Mini（超快响应）', description: '适合高并发' },
  { value: 'doubao-seed-2-0-lite-260215', label: 'Lite 2.0（新一代平衡）', description: '性能更强' },
  { value: 'doubao-seed-2-0-pro-260215', label: 'Pro 2.0（旗舰模型）', description: '最强推理能力' },
];

interface CustomerServiceConfig {
  enabled: boolean;
  provider: string;
  model: string;
  chatWindow: {
    title: string;
    subtitle: string;
  };
  systemPrompt: string;
  welcomeMessage: string;
  temperature: number;
  maxHistoryLength: number;
}

export default function AdminCustomerServicePage() {
  const [config, setConfig] = useState<CustomerServiceConfig>({
    enabled: true,
    provider: 'llm',
    model: 'doubao-seed-1-6-251015',
    chatWindow: {
      title: '智能小助手',
      subtitle: 'AI 驱动，随时在线',
    },
    systemPrompt: '',
    welcomeMessage: '',
    temperature: 0.7,
    maxHistoryLength: 20,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 加载配置
  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/customer-service-config');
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
    setSaving(true);
    try {
      const response = await fetch('/api/admin/customer-service-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const result = await response.json();
      if (result.success) {
        toast.success('配置已保存');
        // 验证保存结果
        await loadConfig();
      } else {
        toast.error(result.error || '保存失败');
      }
    } catch {
      toast.error('保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 重置配置
  const resetConfig = async () => {
    if (!confirm('确定要重置为默认配置吗？这将覆盖当前所有设置。')) {
      return;
    }
    try {
      const response = await fetch('/api/admin/customer-service-config', {
        method: 'POST',
      });
      const result = await response.json();
      if (result.success) {
        setConfig(result.data);
        toast.success('已重置为默认配置');
      } else {
        toast.error('重置失败');
      }
    } catch {
      toast.error('重置失败');
    }
  };

  // 更新配置字段
  const updateConfig = <K extends keyof CustomerServiceConfig>(
    key: K,
    value: CustomerServiceConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  // 更新嵌套配置
  const updateChatWindow = (key: 'title' | 'subtitle', value: string) => {
    setConfig((prev) => ({
      ...prev,
      chatWindow: { ...prev.chatWindow, [key]: value },
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AdminNav current="customer-service" />
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminNav current="customer-service" />
      <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* 页面标题 */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageCircle className="h-6 w-6" />
            小助手配置
          </h1>
          <p className="text-muted-foreground mt-1">配置智能小助手的行为和响应</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={resetConfig}>
            <RotateCcw className="h-4 w-4 mr-2" />
            重置默认
          </Button>
          <Button onClick={saveConfig} disabled={saving}>
            {saving ? (
              <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            保存配置
          </Button>
        </div>
      </div>

      {/* 状态指示 */}
      <div className="flex items-center gap-4 mb-6">
        <div className="flex items-center gap-2">
          <Badge variant={config.enabled ? 'default' : 'secondary'} className="flex items-center gap-1">
            {config.enabled ? (
              <>
                <CheckCircle className="h-3 w-3" />
                已启用
              </>
            ) : (
              <>
                <AlertCircle className="h-3 w-3" />
                已禁用
              </>
            )}
          </Badge>
        </div>
        <div className="text-sm text-muted-foreground">
          模型: <Badge variant="outline">{AVAILABLE_MODELS.find(m => m.value === config.model)?.label || config.model}</Badge>
        </div>
        <Link href="/customer-service" target="_blank" className="text-sm text-primary hover:underline">
          测试小助手 →
        </Link>
      </div>

      <div className="space-y-6">
        {/* 基础设置 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Settings className="h-5 w-5" />
              基础设置
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 启用状态 */}
            <div className="flex items-center justify-between">
              <div>
                <Label>启用小助手</Label>
                <p className="text-sm text-muted-foreground">关闭后小助手页面将显示未配置提示</p>
              </div>
              <Switch
                checked={config.enabled}
                onCheckedChange={(checked) => updateConfig('enabled', checked)}
              />
            </div>

            <Separator />

            {/* 模型选择 */}
            <div className="space-y-2">
              <Label>AI 模型</Label>
              <Select
                value={config.model}
                onValueChange={(value) => updateConfig('model', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择模型" />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_MODELS.map((model) => (
                    <SelectItem key={model.value} value={model.value}>
                      <div className="flex flex-col">
                        <span>{model.label}</span>
                        <span className="text-xs text-muted-foreground">{model.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 温度 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>创意程度 (Temperature)</Label>
                <span className="text-sm text-muted-foreground">{config.temperature}</span>
              </div>
              <Input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={config.temperature}
                onChange={(e) => updateConfig('temperature', parseFloat(e.target.value))}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                较低值(0-0.5)适合精确回答，较高值(0.7-1.5)适合创意对话
              </p>
            </div>

            {/* 历史记录长度 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>对话上下文长度</Label>
                <span className="text-sm text-muted-foreground">{config.maxHistoryLength} 条</span>
              </div>
              <Input
                type="number"
                min="1"
                max="50"
                value={config.maxHistoryLength}
                onChange={(e) => updateConfig('maxHistoryLength', parseInt(e.target.value) || 20)}
              />
              <p className="text-xs text-muted-foreground">
                保留的最近对话条数，影响多轮对话连贯性
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 窗口设置 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Palette className="h-5 w-5" />
              窗口设置
            </CardTitle>
            <CardDescription>小助手窗口的显示名称和描述</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>窗口标题</Label>
                <Input
                  value={config.chatWindow.title}
                  onChange={(e) => updateChatWindow('title', e.target.value)}
                  placeholder="智能小助手"
                />
              </div>
              <div className="space-y-2">
                <Label>窗口副标题</Label>
                <Input
                  value={config.chatWindow.subtitle}
                  onChange={(e) => updateChatWindow('subtitle', e.target.value)}
                  placeholder="AI 驱动，随时在线"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 欢迎消息 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5" />
              欢迎消息
            </CardTitle>
            <CardDescription>用户打开小助手时显示的首条消息</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              value={config.welcomeMessage}
              onChange={(e) => updateConfig('welcomeMessage', e.target.value)}
              placeholder="输入欢迎消息..."
              rows={5}
              className="font-mono"
            />
          </CardContent>
        </Card>

        {/* 系统提示词 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bot className="h-5 w-5" />
              系统提示词
            </CardTitle>
            <CardDescription>定义小助手的角色、知识范围和回答风格</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              value={config.systemPrompt}
              onChange={(e) => updateConfig('systemPrompt', e.target.value)}
              placeholder="输入系统提示词..."
              rows={15}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground mt-2">
              提示词越长，消耗的 token 越多。建议控制在 1000 字以内。
            </p>
          </CardContent>
        </Card>

        {/* 高级设置 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sliders className="h-5 w-5" />
              高级设置
            </CardTitle>
            <CardDescription>高级配置选项</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground">
              <p>当前提供商: <Badge variant="outline">{config.provider}</Badge></p>
              <p className="mt-2">更多高级功能正在开发中...</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 底部占位，避免被固定操作栏遮挡 */}
      <div className="h-24" />
      </div>

      {/* 底部操作栏 */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur border-t py-4 px-4">
        <div className="container mx-auto max-w-4xl flex items-center justify-end gap-2">
          <Button variant="outline" onClick={resetConfig}>
            <RotateCcw className="h-4 w-4 mr-2" />
            重置
          </Button>
          <Button onClick={saveConfig} disabled={saving}>
            {saving ? (
              <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            保存配置
          </Button>
        </div>
      </div>
    </div>
  );
}
