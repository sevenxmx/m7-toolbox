'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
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
  EyeOff,
  Calendar,
  Link as LinkIcon,
  Upload,
  X,
  ImageIcon,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import dynamic from 'next/dynamic';
import { AdminNav } from '@/components/admin-nav';

// 动态导入 Markdown 编辑器，避免 SSR 问题
const MDEditor = dynamic(
  () => import('@uiw/react-md-editor').then((mod) => mod.default),
  { ssr: false }
);

interface Article {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  cover: string;
  author: string;
  tags: string[];
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function AdminArticlesPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载文章
  const loadArticles = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/articles');
      const result = await response.json();
      if (result.success) {
        setArticles(result.data.sort((a: Article, b: Article) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ));
      }
    } catch {
      toast.error('加载文章失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  // 打开编辑对话框
  const openEditDialog = (article: Article) => {
    setEditingArticle({ ...article, tags: article.tags || [] });
    setEditDialogOpen(true);
  };

  // 打开新增对话框
  const openAddDialog = () => {
    const now = new Date().toISOString();
    const newArticle: Article = {
      id: `article-${Date.now()}`,
      title: '新文章',
      slug: `article-${Date.now()}`,
      summary: '',
      content: '',
      cover: '',
      author: '管理员',
      tags: [],
      published: false,
      createdAt: now,
      updatedAt: now,
    };
    setEditingArticle(newArticle);
    setEditDialogOpen(true);
  };

  // 保存文章
  const saveArticle = async () => {
    if (!editingArticle) return;

    try {
      const existingArticle = articles.find(a => a.id === editingArticle.id);
      const method = existingArticle ? 'PUT' : 'POST';
      
      const response = await fetch('/api/admin/articles', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingArticle),
      });

      const result = await response.json();
      if (result.success) {
        toast.success('保存成功');
        setEditDialogOpen(false);
        loadArticles();
      } else {
        toast.error(result.error || '保存失败');
      }
    } catch {
      toast.error('保存失败');
    }
  };

  // 删除文章
  const deleteArticle = async (id: string) => {
    if (!confirm('确定要删除此文章吗？')) return;

    try {
      const response = await fetch(`/api/admin/articles?id=${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        toast.success('删除成功');
        loadArticles();
      } else {
        toast.error('删除失败');
      }
    } catch {
      toast.error('删除失败');
    }
  };

  // 切换发布状态
  const togglePublished = async (article: Article) => {
    try {
      const response = await fetch('/api/admin/articles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...article, published: !article.published }),
      });
      const result = await response.json();
      if (result.success) {
        loadArticles();
      }
    } catch {
      toast.error('操作失败');
    }
  };

  // 上传封面图片
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (result.success) {
        setEditingArticle(prev => prev ? { ...prev, cover: result.data.url } : null);
        toast.success('封面上传成功');
      } else {
        toast.error(result.error || '上传失败');
      }
    } catch {
      toast.error('上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 清除封面
  const clearCover = () => {
    setEditingArticle(prev => prev ? { ...prev, cover: '' } : null);
  };

  // 格式化日期
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('zh-CN');
  };

  // 标签输入处理
  const handleTagsChange = (value: string) => {
    const tags = value.split(',').map(t => t.trim()).filter(Boolean);
    setEditingArticle(prev => prev ? { ...prev, tags } : null);
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminNav current="articles" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <Badge variant="outline">共 {articles.length} 篇文章</Badge>
                <Button size="sm" onClick={openAddDialog}>
                  <Plus className="mr-2 h-4 w-4" />
                  发布文章
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 文章列表 */}
          <Card>
            <CardContent className="pt-6">
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">
                  加载中...
                </div>
              ) : articles.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  暂无文章
                </div>
              ) : (
                <div className="space-y-4">
                  {articles.map((article) => (
                    <div
                      key={article.id}
                      className="flex items-center gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                    >
                      {/* 封面图 */}
                      <div className="w-20 h-14 rounded overflow-hidden bg-muted flex-shrink-0">
                        {article.cover ? (
                          <img 
                            src={article.cover} 
                            alt={article.title}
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
                          <span className="font-medium truncate">{article.title}</span>
                          {article.published ? (
                            <Badge variant="default" className="text-xs">已发布</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs">草稿</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">
                          {article.summary || '暂无摘要'}
                        </p>
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDate(article.createdAt)}
                          </span>
                          <span className="flex items-center gap-1">
                            <LinkIcon className="h-3 w-3" />
                            {article.slug}
                          </span>
                        </div>
                      </div>

                      {/* 操作按钮 */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {article.published && (
                          <Link href={`/articles/${article.slug}`} target="_blank">
                            <Button variant="ghost" size="icon" title="查看">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => togglePublished(article)}
                          title={article.published ? '取消发布' : '发布'}
                        >
                          {article.published ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(article)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteArticle(article.id)}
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
              {editingArticle && articles.find(a => a.id === editingArticle.id)
                ? '编辑文章'
                : '发布文章'}
            </DialogTitle>
          </DialogHeader>

          {editingArticle && (
            <div className="space-y-4 py-4">
              {/* 基本信息 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>标题</Label>
                  <Input
                    value={editingArticle.title}
                    onChange={(e) =>
                      setEditingArticle({ ...editingArticle, title: e.target.value })
                    }
                    placeholder="文章标题"
                  />
                </div>
                <div className="space-y-2">
                  <Label>别名 (URL)</Label>
                  <Input
                    value={editingArticle.slug}
                    onChange={(e) =>
                      setEditingArticle({ ...editingArticle, slug: e.target.value })
                    }
                    placeholder="article-slug"
                  />
                </div>
              </div>

              {/* 封面上传 */}
              <div className="space-y-2">
                <Label>封面图片</Label>
                <div className="flex items-start gap-4">
                  {editingArticle.cover ? (
                    <div className="relative w-40 h-28 rounded-lg overflow-hidden border">
                      <img 
                        src={editingArticle.cover} 
                        alt="封面" 
                        className="w-full h-full object-cover"
                      />
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute top-1 right-1 h-6 w-6"
                        onClick={clearCover}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div 
                      className="w-40 h-28 border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-6 w-6 text-muted-foreground mb-1" />
                      <span className="text-xs text-muted-foreground">点击上传</span>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleCoverUpload}
                  />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">
                      支持 JPG、PNG、GIF、WebP 格式，最大 5MB
                    </p>
                    {uploading && (
                      <p className="text-sm text-primary mt-1">上传中...</p>
                    )}
                  </div>
                </div>
              </div>

              {/* 摘要 */}
              <div className="space-y-2">
                <Label>摘要</Label>
                <Textarea
                  value={editingArticle.summary}
                  onChange={(e) =>
                    setEditingArticle({ ...editingArticle, summary: e.target.value })
                  }
                  placeholder="文章摘要，显示在列表中"
                  rows={2}
                />
              </div>

              {/* 内容 - Markdown 编辑器 */}
              <div className="space-y-2">
                <Label>内容 (Markdown)</Label>
                <div data-color-mode="light">
                  <MDEditor
                    value={editingArticle.content}
                    onChange={(v) =>
                      setEditingArticle({ ...editingArticle, content: v || '' })
                    }
                    height={400}
                    preview="live"
                    enableScroll={true}
                    visibleDragbar={false}
                    style={{
                      borderRadius: 'var(--radius)',
                    }}
                  />
                </div>
              </div>

              {/* 其他信息 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>作者</Label>
                  <Input
                    value={editingArticle.author}
                    onChange={(e) =>
                      setEditingArticle({ ...editingArticle, author: e.target.value })
                    }
                    placeholder="作者名称"
                  />
                </div>
                <div className="space-y-2">
                  <Label>标签 (逗号分隔)</Label>
                  <Input
                    value={editingArticle.tags.join(', ')}
                    onChange={(e) => handleTagsChange(e.target.value)}
                    placeholder="标签1, 标签2"
                  />
                </div>
              </div>

              {/* 发布状态 */}
              <div className="flex items-center justify-between">
                <Label>立即发布</Label>
                <Switch
                  checked={editingArticle.published}
                  onCheckedChange={(v) =>
                    setEditingArticle({ ...editingArticle, published: v })
                  }
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={saveArticle}>
              <Save className="mr-2 h-4 w-4" />
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
