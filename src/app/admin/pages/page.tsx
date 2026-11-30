'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// 动态导入 Markdown 编辑器，避免 SSR 问题
const MDEditor = dynamic(
  () => import('@uiw/react-md-editor').then((mod) => mod.default),
  { ssr: false }
);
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
  FileText,
  Link as LinkIcon,
  Calendar,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AdminNav } from '@/components/admin-nav';

interface Page {
  id: string;
  title: string;
  slug: string;
  content: string;
  updatedAt: string;
}

export default function AdminPagesPage() {
  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingPage, setEditingPage] = useState<Page | null>(null);

  // 加载单页
  const loadPages = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/pages');
      const result = await response.json();
      if (result.success) {
        setPages(result.data);
      }
    } catch {
      toast.error('加载页面失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPages();
  }, [loadPages]);

  // 打开编辑对话框
  const openEditDialog = (page: Page) => {
    setEditingPage({ ...page });
    setEditDialogOpen(true);
  };

  // 打开新增对话框
  const openAddDialog = () => {
    const newPage: Page = {
      id: `page-${Date.now()}`,
      title: '新页面',
      slug: `page-${Date.now()}`,
      content: '',
      updatedAt: new Date().toISOString(),
    };
    setEditingPage(newPage);
    setEditDialogOpen(true);
  };

  // 保存页面
  const savePage = async () => {
    if (!editingPage) return;

    try {
      const existingPage = pages.find(p => p.id === editingPage.id);
      const method = existingPage ? 'PUT' : 'POST';
      
      const response = await fetch('/api/admin/pages', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingPage),
      });

      const result = await response.json();
      if (result.success) {
        toast.success('保存成功');
        setEditDialogOpen(false);
        loadPages();
      } else {
        toast.error(result.error || '保存失败');
      }
    } catch {
      toast.error('保存失败');
    }
  };

  // 删除页面
  const deletePage = async (id: string) => {
    if (!confirm('确定要删除此页面吗？')) return;

    try {
      const response = await fetch(`/api/admin/pages?id=${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        toast.success('删除成功');
        loadPages();
      } else {
        toast.error('删除失败');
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
      <AdminNav current="pages" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* 操作栏 */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  管理网站的独立页面，如"关于"、"联系我们"等
                </p>
                <Button size="sm" onClick={openAddDialog}>
                  <Plus className="mr-2 h-4 w-4" />
                  添加页面
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 页面列表 */}
          <Card>
            <CardContent className="pt-6">
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">
                  加载中...
                </div>
              ) : pages.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  暂无页面
                </div>
              ) : (
                <div className="space-y-3">
                  {pages.map((page) => (
                    <div
                      key={page.id}
                      className="flex items-center gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                    >
                      {/* 信息 */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium truncate">{page.title}</span>
                        </div>
                        <p className="text-sm text-muted-foreground truncate">
                          {page.content.replace(/[#*`]/g, '').slice(0, 100) || '暂无内容'}
                        </p>
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <LinkIcon className="h-3 w-3" />
                            /{page.slug}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDate(page.updatedAt)}
                          </span>
                        </div>
                      </div>

                      {/* 操作按钮 */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Link href={`/${page.slug}`} target="_blank">
                          <Button variant="ghost" size="icon" title="查看">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(page)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deletePage(page.id)}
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
              {editingPage && pages.find(p => p.id === editingPage.id)
                ? '编辑页面'
                : '添加页面'}
            </DialogTitle>
          </DialogHeader>

          {editingPage && (
            <div className="space-y-4 py-4">
              {/* 基本信息 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>标题</Label>
                  <Input
                    value={editingPage.title}
                    onChange={(e) =>
                      setEditingPage({ ...editingPage, title: e.target.value })
                    }
                    placeholder="页面标题"
                  />
                </div>
                <div className="space-y-2">
                  <Label>别名 (URL)</Label>
                  <Input
                    value={editingPage.slug}
                    onChange={(e) =>
                      setEditingPage({ ...editingPage, slug: e.target.value })
                    }
                    placeholder="about"
                  />
                  <p className="text-xs text-muted-foreground">
                    访问地址：/{editingPage.slug}
                  </p>
                </div>
              </div>

              {/* 内容 */}
              <div className="space-y-2">
                <Label>内容 (Markdown)</Label>
                <div data-color-mode="light">
                  <MDEditor
                    value={editingPage.content}
                    onChange={(value) =>
                      setEditingPage({ ...editingPage, content: value || '' })
                    }
                    height={500}
                    preview="edit"
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={savePage}>
              <Save className="mr-2 h-4 w-4" />
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
