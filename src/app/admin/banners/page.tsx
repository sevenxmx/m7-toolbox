'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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
  Eye,
  EyeOff,
  Image as ImageIcon,
  Upload,
  X,
  ExternalLink,
} from 'lucide-react';
import { AdminNav } from '@/components/admin-nav';
import { toast } from 'sonner';

// 可用渐变色列表
const AVAILABLE_GRADIENTS = [
  { value: 'from-purple-600 to-pink-600', label: '紫粉', preview: 'bg-gradient-to-r from-purple-600 to-pink-600' },
  { value: 'from-blue-600 to-cyan-600', label: '蓝青', preview: 'bg-gradient-to-r from-blue-600 to-cyan-600' },
  { value: 'from-orange-600 to-amber-600', label: '橙黄', preview: 'bg-gradient-to-r from-orange-600 to-amber-600' },
  { value: 'from-emerald-600 to-teal-600', label: '绿青', preview: 'bg-gradient-to-r from-emerald-600 to-teal-600' },
  { value: 'from-rose-600 to-red-600', label: '玫红', preview: 'bg-gradient-to-r from-rose-600 to-red-600' },
  { value: 'from-indigo-600 to-violet-600', label: '靛紫', preview: 'bg-gradient-to-r from-indigo-600 to-violet-600' },
  { value: 'from-slate-700 to-slate-900', label: '深灰', preview: 'bg-gradient-to-r from-slate-700 to-slate-900' },
  { value: 'from-pink-500 to-rose-500', label: '粉红', preview: 'bg-gradient-to-r from-pink-500 to-rose-500' },
];

interface BannerConfig {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  gradient: string;
  image: string;
  link: string;
  visible: boolean;
  order: number;
}

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<BannerConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerConfig | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载 Banner 配置
  const loadBanners = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/banners');
      const result = await response.json();
      if (result.success) {
        setBanners(result.data.sort((a: BannerConfig, b: BannerConfig) => a.order - b.order));
      } else {
        toast.error('加载 Banner 配置失败');
      }
    } catch {
      toast.error('加载 Banner 配置失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  // 保存 Banner 配置
  const saveBanners = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/admin/banners', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ banners }),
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

  // 上传图片
  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (result.success && result.data?.url) {
        if (editingBanner) {
          setEditingBanner({ ...editingBanner, image: result.data.url });
        }
        toast.success('上传成功');
      } else {
        toast.error(result.error || '上传失败');
      }
    } catch {
      toast.error('上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 打开编辑对话框
  const openEditDialog = (banner: BannerConfig) => {
    setEditingBanner({ ...banner });
    setEditDialogOpen(true);
  };

  // 打开新增对话框
  const openAddDialog = () => {
    const newBanner: BannerConfig = {
      id: `banner-${Date.now()}`,
      title: '新 Banner',
      subtitle: '',
      description: '',
      gradient: 'from-purple-600 to-pink-600',
      image: '',
      link: '',
      visible: true,
      order: banners.length + 1,
    };
    setEditingBanner(newBanner);
    setEditDialogOpen(true);
  };

  // 保存编辑
  const saveEdit = () => {
    if (!editingBanner) return;

    const existingIndex = banners.findIndex(b => b.id === editingBanner.id);
    if (existingIndex >= 0) {
      const newBanners = [...banners];
      newBanners[existingIndex] = editingBanner;
      setBanners(newBanners);
    } else {
      setBanners([...banners, editingBanner]);
    }

    setEditDialogOpen(false);
    setEditingBanner(null);
    toast.success('已保存，请点击"保存配置"按钮使更改生效');
  };

  // 删除 Banner
  const deleteBanner = (id: string) => {
    if (!confirm('确定要删除此 Banner 吗？')) return;
    setBanners(banners.filter(b => b.id !== id));
    toast.success('已删除，请点击"保存配置"按钮使更改生效');
  };

  // 切换显示/隐藏
  const toggleVisible = (id: string) => {
    const newBanners = banners.map(b =>
      b.id === id ? { ...b, visible: !b.visible } : b
    );
    setBanners(newBanners);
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

    const newBanners = [...banners];
    const [draggedItem] = newBanners.splice(dragIndex, 1);
    newBanners.splice(index, 0, draggedItem);

    newBanners.forEach((b, i) => {
      b.order = i + 1;
    });

    setBanners(newBanners);
    setDragIndex(index);
  };

  // 判断是否为外部链接
  const isExternalLink = (link: string) => {
    return link.startsWith('http://') || link.startsWith('https://');
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminNav current="banners" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">共 {banners.length} 个 Banner</Badge>
                  <Badge variant="outline">
                    显示 {banners.filter(b => b.visible).length} 个
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={loadBanners}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    重置
                  </Button>
                  <Button size="sm" onClick={openAddDialog}>
                    <Plus className="mr-2 h-4 w-4" />
                    添加 Banner
                  </Button>
                  <Button size="sm" onClick={saveBanners} disabled={saving}>
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? '保存中...' : '保存配置'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Banner 列表 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Banner 列表</CardTitle>
              <p className="text-sm text-muted-foreground">
                拖拽卡片可调整轮播顺序
              </p>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">
                  加载中...
                </div>
              ) : banners.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  暂无 Banner，点击"添加 Banner"按钮创建
                </div>
              ) : (
                <div className="space-y-3">
                  {banners.map((banner, index) => {
                    const gradientInfo = AVAILABLE_GRADIENTS.find(g => g.value === banner.gradient);
                    const hasImage = banner.image && banner.image.length > 0;
                    const hasLink = banner.link && banner.link.length > 0;
                    
                    return (
                      <div
                        key={banner.id}
                        draggable
                        onDragStart={() => handleDragStart(index)}
                        onDragEnd={handleDragEnd}
                        onDragOver={(e) => handleDragOver(e, index)}
                        className={`flex items-center gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors cursor-move ${
                          dragIndex === index ? 'opacity-50' : ''
                        } ${!banner.visible ? 'opacity-60' : ''}`}
                      >
                        {/* 拖拽手柄 */}
                        <GripVertical className="h-5 w-5 text-muted-foreground flex-shrink-0" />

                        {/* 预览 */}
                        <div 
                          className={`w-24 h-14 rounded overflow-hidden flex items-center justify-center ${hasImage ? '' : gradientInfo?.preview || 'bg-gradient-to-r ' + banner.gradient}`}
                        >
                          {hasImage ? (
                            <img 
                              src={banner.image} 
                              alt={banner.title} 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="h-6 w-6 text-white/50" />
                          )}
                        </div>

                        {/* 信息 */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium truncate">{banner.title}</span>
                            {!banner.visible && (
                              <Badge variant="secondary" className="text-xs">
                                隐藏
                              </Badge>
                            )}
                            {hasImage && (
                              <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
                                图片
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">
                            {banner.subtitle || '暂无副标题'}
                          </p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {!hasImage && (
                              <Badge variant="outline" className="text-xs">
                                {gradientInfo?.label || '自定义'}
                              </Badge>
                            )}
                            {hasLink && (
                              <Badge 
                                variant="outline" 
                                className="text-xs bg-primary/10 text-primary border-primary/20 cursor-pointer hover:bg-primary/20"
                                onClick={() => {
                                  if (isExternalLink(banner.link)) {
                                    window.open(banner.link, '_blank');
                                  } else {
                                    window.location.href = banner.link;
                                  }
                                }}
                              >
                                <ExternalLink className="h-3 w-3 mr-1" />
                                链接: {banner.link.length > 20 ? banner.link.substring(0, 20) + '...' : banner.link}
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* 操作按钮 */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => toggleVisible(banner.id)}
                            title={banner.visible ? '隐藏' : '显示'}
                          >
                            {banner.visible ? (
                              <Eye className="h-4 w-4" />
                            ) : (
                              <EyeOff className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(banner)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteBanner(banner.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 提示 */}
          <Card>
            <CardContent className="pt-4">
              <div className="text-sm text-muted-foreground space-y-1">
                <p>• 修改后请点击"保存配置"按钮使更改生效</p>
                <p>• 拖拽卡片可调整 Banner 轮播顺序</p>
                <p>• 隐藏的 Banner 不会在首页轮播中显示</p>
                <p>• Banner 支持图片上传，建议尺寸: 宽高比 16:9</p>
                <p>• 添加链接后，Banner 在首页可点击跳转</p>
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
              {editingBanner && banners.find(b => b.id === editingBanner.id)
                ? '编辑 Banner'
                : '添加 Banner'}
            </DialogTitle>
          </DialogHeader>

          {editingBanner && (
            <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
              {/* 预览 */}
              <div className="flex items-center justify-center">
                <div 
                  className={`w-full h-24 rounded-lg overflow-hidden flex items-center px-8 ${
                    editingBanner.image ? '' : editingBanner.gradient
                  }`}
                  style={editingBanner.image ? {} : undefined}
                >
                  {editingBanner.image ? (
                    <img 
                      src={editingBanner.image} 
                      alt="预览" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-white">
                      <h3 className="font-bold">{editingBanner.title || '标题'}</h3>
                      <p className="text-sm text-white/90">{editingBanner.subtitle || '副标题'}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* 图片上传 */}
              <div className="space-y-2">
                <Label>图片（可选，优先于渐变色）</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    {uploading ? '上传中...' : '上传图片'}
                  </Button>
                  {editingBanner.image && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingBanner({ ...editingBanner, image: '' })}
                      className="text-destructive hover:text-destructive"
                    >
                      <X className="h-4 w-4 mr-2" />
                      移除
                    </Button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleUpload(file);
                      }
                    }}
                  />
                </div>
                {editingBanner.image && (
                  <p className="text-xs text-muted-foreground">
                    图片将覆盖渐变色背景
                  </p>
                )}
              </div>

              {/* 标题 */}
              <div className="space-y-2">
                <Label>标题</Label>
                <Input
                  value={editingBanner.title}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, title: e.target.value })
                  }
                  placeholder="Banner 主标题"
                />
              </div>

              {/* 副标题 */}
              <div className="space-y-2">
                <Label>副标题</Label>
                <Input
                  value={editingBanner.subtitle}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, subtitle: e.target.value })
                  }
                  placeholder="Banner 副标题"
                />
              </div>

              {/* 描述 */}
              <div className="space-y-2">
                <Label>描述</Label>
                <Input
                  value={editingBanner.description}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, description: e.target.value })
                  }
                  placeholder="简短描述"
                />
              </div>

              {/* 渐变色选择 */}
              {!editingBanner.image && (
                <div className="space-y-2">
                  <Label>渐变色</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {AVAILABLE_GRADIENTS.map((gradient) => (
                      <button
                        key={gradient.value}
                        type="button"
                        onClick={() =>
                          setEditingBanner({ ...editingBanner, gradient: gradient.value })
                        }
                        className={`h-10 rounded-lg ${gradient.preview} ${
                          editingBanner.gradient === gradient.value
                            ? 'ring-2 ring-primary ring-offset-2'
                            : ''
                        }`}
                        title={gradient.label}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* 链接 */}
              <div className="space-y-2">
                <Label>链接（可选）</Label>
                <Input
                  value={editingBanner.link}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, link: e.target.value })
                  }
                  placeholder="/tools/xxx 或 https://..."
                />
                {editingBanner.link && (
                  <p className="text-xs text-muted-foreground">
                    添加链接后，Banner 在首页将显示可点击样式
                  </p>
                )}
              </div>

              {/* 是否显示 */}
              <div className="flex items-center justify-between">
                <Label>是否显示</Label>
                <Switch
                  checked={editingBanner.visible}
                  onCheckedChange={(v) =>
                    setEditingBanner({ ...editingBanner, visible: v })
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
