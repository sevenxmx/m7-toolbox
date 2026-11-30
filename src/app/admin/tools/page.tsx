'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import {
  GripVertical,
  Edit,
  Trash2,
  Plus,
  Save,
  RotateCcw,
  Settings,
  Eye,
  EyeOff,
} from 'lucide-react';
import Link from 'next/link';
import { ICON_MAP, ToolConfig } from '@/lib/tools';
import { toast } from 'sonner';
import * as LucideIcons from 'lucide-react';
import { AdminNav } from '@/components/admin-nav';

// 可用图标列表
const AVAILABLE_ICONS = Object.keys(ICON_MAP);

// 可用颜色列表
const AVAILABLE_COLORS = [
  { value: 'bg-pink-500', label: '粉色' },
  { value: 'bg-rose-500', label: '玫红' },
  { value: 'bg-red-500', label: '红色' },
  { value: 'bg-orange-500', label: '橙色' },
  { value: 'bg-amber-500', label: '琥珀' },
  { value: 'bg-yellow-500', label: '黄色' },
  { value: 'bg-lime-500', label: '青柠' },
  { value: 'bg-green-500', label: '绿色' },
  { value: 'bg-emerald-500', label: '翡翠' },
  { value: 'bg-teal-500', label: '蓝绿' },
  { value: 'bg-cyan-500', label: '青色' },
  { value: 'bg-sky-500', label: '天蓝' },
  { value: 'bg-blue-500', label: '蓝色' },
  { value: 'bg-indigo-500', label: '靛蓝' },
  { value: 'bg-violet-500', label: '紫罗兰' },
  { value: 'bg-purple-500', label: '紫色' },
  { value: 'bg-fuchsia-500', label: '品红' },
  { value: 'bg-slate-500', label: '石板灰' },
  { value: 'bg-gray-500', label: '灰色' },
];

// 分类列表
const CATEGORIES = ['图像工具', '媒体工具', '实用工具', '开发工具', '其他'];

export default function AdminToolsPage() {
  const [tools, setTools] = useState<ToolConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingTool, setEditingTool] = useState<ToolConfig | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // 加载工具配置
  const loadTools = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/tools');
      const result = await response.json();
      if (result.success) {
        setTools(result.data.sort((a: ToolConfig, b: ToolConfig) => a.order - b.order));
      } else {
        toast.error('加载工具配置失败');
      }
    } catch {
      toast.error('加载工具配置失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTools();
  }, [loadTools]);

  // 保存工具配置
  const saveTools = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/admin/tools', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tools }),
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

  // 打开编辑对话框
  const openEditDialog = (tool: ToolConfig) => {
    setEditingTool({ ...tool });
    setEditDialogOpen(true);
  };

  // 打开新增对话框
  const openAddDialog = () => {
    const newTool: ToolConfig = {
      id: `tool-${Date.now()}`,
      name: '新工具',
      description: '',
      icon: 'Package',
      color: 'bg-gray-500',
      category: '其他',
      href: '/tools/new',
      visible: true,
      order: tools.length + 1,
    };
    setEditingTool(newTool);
    setEditDialogOpen(true);
  };

  // 保存编辑
  const saveEdit = () => {
    if (!editingTool) return;

    const existingIndex = tools.findIndex(t => t.id === editingTool.id);
    if (existingIndex >= 0) {
      // 更新现有工具
      const newTools = [...tools];
      newTools[existingIndex] = editingTool;
      setTools(newTools);
    } else {
      // 添加新工具
      setTools([...tools, editingTool]);
    }

    setEditDialogOpen(false);
    setEditingTool(null);
    toast.success('已保存，请点击"保存配置"按钮使更改生效');
  };

  // 删除工具
  const deleteTool = async (id: string) => {
    if (!confirm('确定要删除此工具吗？')) return;

    setTools(tools.filter(t => t.id !== id));
    toast.success('已删除，请点击"保存配置"按钮使更改生效');
  };

  // 切换显示/隐藏
  const toggleVisible = (id: string) => {
    const newTools = tools.map(t =>
      t.id === id ? { ...t, visible: !t.visible } : t
    );
    setTools(newTools);
  };

  // 拖拽开始
  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  // 拖拽结束
  const handleDragEnd = () => {
    setDragIndex(null);
  };

  // 拖拽经过
  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;

    const newTools = [...tools];
    const [draggedItem] = newTools.splice(dragIndex, 1);
    newTools.splice(index, 0, draggedItem);

    // 更新排序
    newTools.forEach((t, i) => {
      t.order = i + 1;
    });

    setTools(newTools);
    setDragIndex(index);
  };

  // 渲染图标
  const renderIcon = (iconName: string, color: string) => {
    const IconComponent = ICON_MAP[iconName] || LucideIcons.Package;
    return (
      <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
        <IconComponent className="h-5 w-5 text-white" />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminNav current="tools" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">共 {tools.length} 个工具</Badge>
                  <Badge variant="outline">
                    显示 {tools.filter(t => t.visible).length} 个
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={loadTools}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    重置
                  </Button>
                  <Button size="sm" onClick={openAddDialog}>
                    <Plus className="mr-2 h-4 w-4" />
                    添加工具
                  </Button>
                  <Button size="sm" onClick={saveTools} disabled={saving}>
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? '保存中...' : '保存配置'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 工具列表 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">工具列表</CardTitle>
              <p className="text-sm text-muted-foreground">
                拖拽卡片可调整排序顺序
              </p>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">
                  加载中...
                </div>
              ) : tools.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  暂无工具，点击"添加工具"按钮创建
                </div>
              ) : (
                <div className="space-y-3">
                  {tools.map((tool, index) => (
                    <div
                      key={tool.id}
                      draggable
                      onDragStart={() => handleDragStart(index)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleDragOver(e, index)}
                      className={`flex items-center gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors cursor-move ${
                        dragIndex === index ? 'opacity-50' : ''
                      } ${!tool.visible ? 'opacity-60' : ''}`}
                    >
                      {/* 拖拽手柄 */}
                      <GripVertical className="h-5 w-5 text-muted-foreground flex-shrink-0" />

                      {/* 图标 */}
                      {renderIcon(tool.icon, tool.color)}

                      {/* 信息 */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium truncate">{tool.name}</span>
                          {!tool.visible && (
                            <Badge variant="secondary" className="text-xs">
                              隐藏
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">
                          {tool.description || '暂无描述'}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {tool.category}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            排序: {tool.order}
                          </span>
                        </div>
                      </div>

                      {/* 操作按钮 */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => toggleVisible(tool.id)}
                          title={tool.visible ? '隐藏' : '显示'}
                        >
                          {tool.visible ? (
                            <Eye className="h-4 w-4" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(tool)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteTool(tool.id)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 提示 */}
          <Card>
            <CardContent className="pt-4">
              <div className="text-sm text-muted-foreground space-y-1">
                <p>• 修改后请点击"保存配置"按钮使更改生效</p>
                <p>• 拖拽卡片可调整工具在首页的显示顺序</p>
                <p>• 隐藏的工具不会在首页显示，但页面仍然可以访问</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* 编辑对话框 */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingTool && tools.find(t => t.id === editingTool.id)
                ? '编辑工具'
                : '添加工具'}
            </DialogTitle>
          </DialogHeader>

          {editingTool && (
            <div className="space-y-4 py-4">
              {/* 图标预览 */}
              <div className="flex items-center justify-center gap-4">
                {renderIcon(editingTool.icon, editingTool.color)}
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">图标预览</p>
                </div>
              </div>

              {/* 工具ID */}
              <div className="space-y-2">
                <Label>工具 ID</Label>
                <Input
                  value={editingTool.id}
                  onChange={(e) =>
                    setEditingTool({ ...editingTool, id: e.target.value })
                  }
                  placeholder="唯一标识符，如 image-compress"
                />
              </div>

              {/* 工具名称 */}
              <div className="space-y-2">
                <Label>工具名称</Label>
                <Input
                  value={editingTool.name}
                  onChange={(e) =>
                    setEditingTool({ ...editingTool, name: e.target.value })
                  }
                  placeholder="显示名称"
                />
              </div>

              {/* 工具描述 */}
              <div className="space-y-2">
                <Label>工具描述</Label>
                <Textarea
                  value={editingTool.description}
                  onChange={(e) =>
                    setEditingTool({ ...editingTool, description: e.target.value })
                  }
                  placeholder="简短描述工具功能"
                  rows={2}
                />
              </div>

              {/* 图标选择 */}
              <div className="space-y-2">
                <Label>图标</Label>
                <Select
                  value={editingTool.icon}
                  onValueChange={(v) =>
                    setEditingTool({ ...editingTool, icon: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="grid grid-cols-4 gap-2 p-2 max-h-64 overflow-y-auto">
                      {AVAILABLE_ICONS.map((iconName) => {
                        const IconComponent = ICON_MAP[iconName];
                        return (
                          <SelectItem
                            key={iconName}
                            value={iconName}
                            className="flex items-center justify-center p-2"
                          >
                            <div className="flex items-center gap-2">
                              <IconComponent className="h-4 w-4" />
                              <span className="text-xs">{iconName}</span>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </div>
                  </SelectContent>
                </Select>
              </div>

              {/* 颜色选择 */}
              <div className="space-y-2">
                <Label>颜色</Label>
                <div className="grid grid-cols-6 gap-2">
                  {AVAILABLE_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() =>
                        setEditingTool({ ...editingTool, color: color.value })
                      }
                      className={`w-8 h-8 rounded-lg ${color.value} ${
                        editingTool.color === color.value
                          ? 'ring-2 ring-primary ring-offset-2'
                          : ''
                      }`}
                      title={color.label}
                    />
                  ))}
                </div>
              </div>

              {/* 分类 */}
              <div className="space-y-2">
                <Label>分类</Label>
                <Select
                  value={editingTool.category}
                  onValueChange={(v) =>
                    setEditingTool({ ...editingTool, category: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 链接地址 */}
              <div className="space-y-2">
                <Label>链接地址</Label>
                <Input
                  value={editingTool.href}
                  onChange={(e) =>
                    setEditingTool({ ...editingTool, href: e.target.value })
                  }
                  placeholder="/tools/xxx"
                />
              </div>

              {/* 是否显示 */}
              <div className="flex items-center justify-between">
                <Label>是否显示</Label>
                <Switch
                  checked={editingTool.visible}
                  onCheckedChange={(v) =>
                    setEditingTool({ ...editingTool, visible: v })
                  }
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={saveEdit}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
