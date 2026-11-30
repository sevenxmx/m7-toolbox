'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Edit,
  Trash2,
  Plus,
  Save,
  Eye,
  Image as ImageIcon,
  Calendar,
  Heart,
  Upload,
  Loader2,
  Cpu,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';
import { AdminNav } from '@/components/admin-nav';

// 动态导入 Markdown 编辑器
const MDEditor = dynamic(
  () => import('@uiw/react-md-editor').then((mod) => mod.default),
  { ssr: false }
);

interface Inspiration {
  id: string;
  title: string;
  image: string;
  prompt: string;
  tags: string[];
  aspectRatio: string;
  model: string;
  likes: number;
  createdAt: string;
  updatedAt: string;
}

interface AIModel {
  id: string;
  name: string;
}

// 宽高比选项
const ASPECT_RATIOS = [
  { value: '1:1', label: '1:1 (正方形)' },
  { value: '4:5', label: '4:5 (竖版)' },
  { value: '9:12', label: '9:12 (竖版)' },
  { value: '9:16', label: '9:16 (竖版)' },
  { value: '2:3', label: '2:3 (竖版)' },
  { value: '3:2', label: '3:2 (横版)' },
  { value: '16:9', label: '16:9 (横版)' },
];

export default function AdminInspirationsPage() {
  const [inspirations, setInspirations] = useState<Inspiration[]>([]);
  const [models, setModels] = useState<AIModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [modelDialogOpen, setModelDialogOpen] = useState(false);
  const [editingInspiration, setEditingInspiration] = useState<Inspiration | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载大模型列表
  const loadModels = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/models');
      const result = await response.json();
      if (result.success) {
        setModels(result.data);
      }
    } catch {
      toast.error('加载大模型列表失败');
    }
  }, []);

  // 加载灵感
  const loadInspirations = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/inspirations');
      const result = await response.json();
      if (result.success) {
        setInspirations(result.data);
      }
    } catch {
      toast.error('加载作品失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInspirations();
    loadModels();
  }, [loadInspirations, loadModels]);

  // 打开编辑对话框
  const openEditDialog = (inspiration: Inspiration) => {
    setEditingInspiration({ ...inspiration });
    setTagInput('');
    setEditDialogOpen(true);
  };

  // 打开新增对话框
  const openAddDialog = () => {
    const newInspiration: Inspiration = {
      id: `inspiration-${Date.now()}`,
      title: '新作品',
      image: '',
      prompt: '',
      tags: [],
      aspectRatio: '1:1',
      model: 'Midjourney',
      likes: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setEditingInspiration(newInspiration);
    setTagInput('');
    setEditDialogOpen(true);
  };

  // 添加标签
  const addTag = () => {
    if (!tagInput.trim() || !editingInspiration) return;
    if (editingInspiration.tags.includes(tagInput.trim())) {
      toast.error('标签已存在');
      return;
    }
    setEditingInspiration({
      ...editingInspiration,
      tags: [...editingInspiration.tags, tagInput.trim()],
    });
    setTagInput('');
  };

  // 删除标签
  const removeTag = (tag: string) => {
    if (!editingInspiration) return;
    setEditingInspiration({
      ...editingInspiration,
      tags: editingInspiration.tags.filter(t => t !== tag),
    });
  };

  // 计算最接近的宽高比
  const calculateAspectRatio = (width: number, height: number): string => {
    const ratios = [
      { value: '1:1', ratio: 1 },
      { value: '4:5', ratio: 4 / 5 },
      { value: '9:12', ratio: 9 / 12 },
      { value: '9:16', ratio: 9 / 16 },
      { value: '2:3', ratio: 2 / 3 },
      { value: '3:2', ratio: 3 / 2 },
      { value: '16:9', ratio: 16 / 9 },
    ];

    const actualRatio = width / height;
    let closestRatio = ratios[0];
    let minDiff = Math.abs(actualRatio - closestRatio.ratio);

    for (const ratio of ratios) {
      const diff = Math.abs(actualRatio - ratio.ratio);
      if (diff < minDiff) {
        minDiff = diff;
        closestRatio = ratio;
      }
    }

    return closestRatio.value;
  };

  // 从图片URL获取尺寸并自动设置宽高比
  const getImageDimensions = (url: string): Promise<{ width: number; height: number } | null> => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined') {
        resolve(null);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
      };
      img.onerror = () => {
        resolve(null);
      };
      img.src = url;
    });
  };

  // 上传图片
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('不支持的文件类型，请上传 JPG、PNG、GIF 或 WebP 图片');
      return;
    }

    // 验证文件大小 (最大 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('文件大小不能超过 5MB');
      return;
    }

    setUploading(true);
    try {
      // 先在本地获取图片尺寸
      const localUrl = URL.createObjectURL(file);
      const dimensions = await getImageDimensions(localUrl);
      
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (result.success) {
        const imageUrl = result.data.url;
        
        // 如果获取到了本地尺寸，计算宽高比
        let aspectRatio = editingInspiration?.aspectRatio || '1:1';
        if (dimensions) {
          aspectRatio = calculateAspectRatio(dimensions.width, dimensions.height);
        }
        
        setEditingInspiration(prev => prev ? {
          ...prev,
          image: imageUrl,
          aspectRatio,
        } : null);
        
        toast.success('图片上传成功');
      } else {
        toast.error(result.error || '上传失败');
      }
      
      // 清理本地URL
      URL.revokeObjectURL(localUrl);
    } catch {
      toast.error('上传失败');
    } finally {
      setUploading(false);
      // 清空input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // 当图片链接变化时，自动识别宽高比
  const handleImageUrlChange = async (url: string) => {
    setEditingInspiration(prev => prev ? { ...prev, image: url } : null);
    
    if (url) {
      const dimensions = await getImageDimensions(url);
      if (dimensions) {
        const aspectRatio = calculateAspectRatio(dimensions.width, dimensions.height);
        setEditingInspiration(prev => prev ? { ...prev, aspectRatio } : null);
      }
    }
  };

  // 保存灵感
  const saveInspiration = async () => {
    if (!editingInspiration) return;

    if (!editingInspiration.image) {
      toast.error('请填写图片链接');
      return;
    }

    try {
      const existingInspiration = inspirations.find(i => i.id === editingInspiration.id);
      const method = existingInspiration ? 'PUT' : 'POST';
      
      const response = await fetch('/api/admin/inspirations', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingInspiration),
      });

      const result = await response.json();
      if (result.success) {
        toast.success('保存成功');
        setEditDialogOpen(false);
        loadInspirations();
      } else {
        toast.error(result.error || '保存失败');
      }
    } catch {
      toast.error('保存失败');
    }
  };

  // 删除灵感
  const deleteInspiration = async (id: string) => {
    if (!confirm('确定要删除此作品吗？')) return;

    try {
      const response = await fetch(`/api/admin/inspirations?id=${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        toast.success('删除成功');
        loadInspirations();
      } else {
        toast.error('删除失败');
      }
    } catch {
      toast.error('删除失败');
    }
  };

  // 添加大模型
  const addModel = async () => {
    if (!newModelName.trim()) {
      toast.error('请输入大模型名称');
      return;
    }

    try {
      const response = await fetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newModelName.trim() }),
      });
      const result = await response.json();
      if (result.success) {
        toast.success('添加成功');
        setNewModelName('');
        loadModels();
      } else {
        toast.error(result.error || '添加失败');
      }
    } catch {
      toast.error('添加失败');
    }
  };

  // 删除大模型
  const deleteModel = async (id: string) => {
    try {
      const response = await fetch(`/api/admin/models?id=${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        toast.success('删除成功');
        loadModels();
      } else {
        toast.error(result.error || '删除失败');
      }
    } catch {
      toast.error('删除失败');
    }
  };

  // 格式化日期
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('zh-CN');
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminNav current="inspirations" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  管理【灵感】页面的作品内容
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setModelDialogOpen(true)}>
                    <Cpu className="mr-2 h-4 w-4" />
                    管理大模型
                  </Button>
                  <Button size="sm" onClick={openAddDialog}>
                    <Plus className="mr-2 h-4 w-4" />
                    添加作品
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 作品列表 */}
          <Card>
            <CardContent className="pt-6">
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">
                  加载中...
                </div>
              ) : inspirations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  暂无作品
                </div>
              ) : (
                <div className="space-y-3">
                  {inspirations.map((inspiration) => (
                    <div
                      key={inspiration.id}
                      className="flex items-center gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                    >
                      {/* 图片预览 */}
                      <div className="w-16 h-16 rounded overflow-hidden flex-shrink-0 bg-muted">
                        {inspiration.image ? (
                          <Image
                            src={inspiration.image}
                            alt={inspiration.title}
                            width={64}
                            height={64}
                            unoptimized
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ImageIcon className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                      </div>

                      {/* 信息 */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium truncate">{inspiration.title}</span>
                        </div>
                        <p className="text-sm text-muted-foreground truncate mt-1">
                          {inspiration.prompt.slice(0, 80)}...
                        </p>
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Heart className="h-3 w-3" />
                            {inspiration.likes}
                          </span>
                          <span className="flex items-center gap-1">
                            <ImageIcon className="h-3 w-3" />
                            {inspiration.aspectRatio}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDate(inspiration.createdAt)}
                          </span>
                        </div>
                      </div>

                      {/* 标签 */}
                      <div className="hidden md:flex flex-wrap gap-1 max-w-32">
                        {inspiration.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-full bg-muted text-xs"
                          >
                            {tag}
                          </span>
                        ))}
                        {inspiration.tags.length > 3 && (
                          <span className="text-xs text-muted-foreground">
                            +{inspiration.tags.length - 3}
                          </span>
                        )}
                      </div>

                      {/* 操作按钮 */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Link href={`/inspiration`} target="_blank">
                          <Button variant="ghost" size="icon" title="查看">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(inspiration)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteInspiration(inspiration.id)}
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
        </div>
      </main>

      {/* 编辑对话框 */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="!max-w-[95vw] sm:!max-w-[95vw] w-full max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingInspiration && inspirations.find(i => i.id === editingInspiration.id)
                ? '编辑作品'
                : '添加作品'}
            </DialogTitle>
          </DialogHeader>

          {editingInspiration && (
            <div className="space-y-4 py-4">
              {/* 基本信息 */}
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>标题</Label>
                  <Input
                    value={editingInspiration.title}
                    onChange={(e) =>
                      setEditingInspiration({ ...editingInspiration, title: e.target.value })
                    }
                    placeholder="作品标题"
                  />
                </div>
                <div className="space-y-2">
                  <Label>宽高比（可自动识别）</Label>
                  <select
                    value={editingInspiration.aspectRatio}
                    onChange={(e) =>
                      setEditingInspiration({ ...editingInspiration, aspectRatio: e.target.value })
                    }
                    className="w-full h-9 rounded-md border bg-background px-3"
                  >
                    {ASPECT_RATIONS.map((ratio) => (
                      <option key={ratio.value} value={ratio.value}>
                        {ratio.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>大模型</Label>
                  <select
                    value={editingInspiration.model || ''}
                    onChange={(e) =>
                      setEditingInspiration({ ...editingInspiration, model: e.target.value })
                    }
                    className="w-full h-9 rounded-md border bg-background px-3"
                  >
                    {models.map((model) => (
                      <option key={model.id} value={model.name}>
                        {model.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 图片上传和链接 */}
              <div className="space-y-2">
                <Label>图片</Label>
                <div className="flex gap-2">
                  <Input
                    value={editingInspiration.image}
                    onChange={(e) => handleImageUrlChange(e.target.value)}
                    placeholder="https://example.com/image.jpg"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  支持上传图片或填写图片链接，上传图片会自动识别宽高比
                </p>
                {editingInspiration.image && (
                  <div className="mt-2 rounded overflow-hidden w-32 h-32 bg-muted relative">
                    <Image
                      src={editingInspiration.image}
                      alt="预览"
                      width={128}
                      height={128}
                      unoptimized
                      className="w-full h-full object-cover"
                    />
                    {editingInspiration.aspectRatio && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-xs">
                        {editingInspiration.aspectRatio}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* 提示词 */}
              <div className="space-y-2">
                <Label>提示词</Label>
                <div data-color-mode="light">
                  <MDEditor
                    value={editingInspiration.prompt}
                    onChange={(value) =>
                      setEditingInspiration({ ...editingInspiration, prompt: value || '' })
                    }
                    height={300}
                    preview="edit"
                  />
                </div>
              </div>

              {/* 标签 */}
              <div className="space-y-2">
                <Label>标签</Label>
                <div className="flex gap-2">
                  <Input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="输入标签"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  />
                  <Button type="button" variant="outline" onClick={addTag}>
                    添加
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {editingInspiration.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-muted text-sm"
                    >
                      {tag}
                      <button
                        onClick={() => removeTag(tag)}
                        className="hover:text-destructive"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* 点赞数 */}
              <div className="space-y-2">
                <Label>初始点赞数</Label>
                <Input
                  type="number"
                  value={editingInspiration.likes}
                  onChange={(e) =>
                    setEditingInspiration({ ...editingInspiration, likes: parseInt(e.target.value) || 0 })
                  }
                  placeholder="0"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={saveInspiration}>
              <Save className="mr-2 h-4 w-4" />
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 大模型管理弹窗 */}
      <Dialog open={modelDialogOpen} onOpenChange={setModelDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>管理大模型</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* 添加新模型 */}
            <div className="flex gap-2">
              <Input
                value={newModelName}
                onChange={(e) => setNewModelName(e.target.value)}
                placeholder="输入大模型名称"
                onKeyDown={(e) => e.key === 'Enter' && addModel()}
              />
              <Button onClick={addModel}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            
            {/* 模型列表 */}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {models.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  暂无大模型
                </p>
              ) : (
                models.map((model) => (
                  <div
                    key={model.id}
                    className="flex items-center justify-between p-2 rounded-lg border bg-card"
                  >
                    <span className="text-sm">{model.name}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteModel(model.id)}
                      className="h-8 w-8 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// 宽高比选项数组
const ASPECT_RATIONS = [
  { value: '1:1', label: '1:1 (正方形)' },
  { value: '4:5', label: '4:5 (竖版)' },
  { value: '9:12', label: '9:12 (竖版)' },
  { value: '9:16', label: '9:16 (竖版)' },
  { value: '2:3', label: '2:3 (竖版)' },
  { value: '3:2', label: '3:2 (横版)' },
  { value: '16:9', label: '16:9 (横版)' },
];
