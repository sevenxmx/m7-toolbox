'use client';

import { useState, useEffect, useCallback } from 'react';
import { SidebarNav } from '@/components/sidebar-nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import {
  Search,
  Heart,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Copy,
  Check,
  X,
  Loader2,
} from 'lucide-react';
import Image from 'next/image';
import { toast } from 'sonner';

// 管理员头像
const ADMIN_AVATAR = 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin';

interface Work {
  id: string;
  title: string;
  author: string;
  authorAvatar: string;
  image: string;
  likes: number;
  date: string;
  prompt: string;
  tags: string[];
  aspectRatio: string;
  model: string;
  liked?: boolean;
}

export default function InspirationPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWork, setSelectedWork] = useState<Work | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);

  // 从 API 加载数据
  const loadInspirations = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/inspirations');
      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        // 将 API 数据转换为前端 Work 格式
        const loadedWorks: Work[] = result.data.map((item: {
          id: string;
          title: string;
          image: string;
          prompt: string;
          tags: string[];
          aspectRatio: string;
          model: string;
          likes: number;
          createdAt: string;
        }) => ({
          id: item.id,
          title: item.title,
          author: '管理员',
          authorAvatar: ADMIN_AVATAR,
          image: item.image,
          likes: item.likes,
          date: new Date(item.createdAt).toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).replace(/\//g, '-'),
          prompt: item.prompt,
          tags: item.tags,
          aspectRatio: item.aspectRatio,
          model: item.model || 'Midjourney',
          liked: false,
        }));
        setWorks(loadedWorks);
      }
    } catch {
      toast.error('加载作品失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInspirations();
  }, [loadInspirations]);

  const handleWorkClick = (work: Work) => {
    const index = works.findIndex(w => w.id === work.id);
    setCurrentIndex(index);
    setSelectedWork(work);
  };

  const handlePrevWork = () => {
    const newIndex = currentIndex > 0 ? currentIndex - 1 : works.length - 1;
    setCurrentIndex(newIndex);
    setSelectedWork(works[newIndex]);
  };

  const handleNextWork = () => {
    const newIndex = currentIndex < works.length - 1 ? currentIndex + 1 : 0;
    setCurrentIndex(newIndex);
    setSelectedWork(works[newIndex]);
  };

  const handleCopyPrompt = async () => {
    if (!selectedWork) return;
    try {
      await navigator.clipboard.writeText(selectedWork.prompt);
      setCopied(true);
      toast.success('提示词已复制到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('复制失败，请手动复制');
    }
  };

  const handleLike = (workId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation(); // 阻止冒泡，避免触发卡片点击
    }
    setWorks(prev => prev.map(w => {
      if (w.id === workId) {
        return {
          ...w,
          liked: !w.liked,
          likes: w.liked ? w.likes - 1 : w.likes + 1,
        };
      }
      return w;
    }));
    // 同步更新选中的作品
    if (selectedWork && selectedWork.id === workId) {
      setSelectedWork(prev => prev ? {
        ...prev,
        liked: !prev.liked,
        likes: prev.liked ? prev.likes - 1 : prev.likes + 1,
      } : null);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* 左侧导航栏 */}
      <SidebarNav />

      {/* 右侧内容区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 overflow-y-auto">
          <div className="space-y-4">
            {/* 顶部标题和搜索 */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-2xl font-bold text-foreground">灵感库</h1>
                <p className="text-sm text-muted-foreground">发现设计灵感，浏览精选创意作品</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="搜索作品..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* 作品瀑布流 */}
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : works.length === 0 ? (
              <div className="text-center py-20 text-muted-foreground">
                暂无作品
              </div>
            ) : (
              <div className="columns-2 sm:columns-3 lg:columns-4 xl:columns-5 gap-4 space-y-4">
                {works
                  .filter(work => 
                    searchQuery === '' || 
                    work.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    work.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
                  )
                  .map((work) => (
                    <Card
                      key={work.id}
                      className="break-inside-avoid overflow-hidden group cursor-pointer hover:shadow-lg transition-shadow p-0"
                      onClick={() => handleWorkClick(work)}
                    >
                      <div className="relative">
                        <div className="relative overflow-hidden">
                          <Image
                            src={work.image}
                            alt={work.title}
                            width={400}
                            height={600}
                            unoptimized
                            className="w-full h-auto object-cover transition-transform group-hover:scale-105"
                            style={{ aspectRatio: work.aspectRatio.replace(':', '/') }}
                          />
                        </div>
                        
                        {/* 悬浮信息 */}
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                          <p className="text-white text-sm font-medium truncate">
                            {work.title}
                          </p>
                          <div className="flex items-center justify-between mt-1">
                            <div className="flex items-center gap-1">
                              <Image
                                src={work.authorAvatar}
                                alt={work.author}
                                width={20}
                                height={20}
                                unoptimized
                                className="rounded-full"
                              />
                              <span className="text-white/80 text-xs">{work.author}</span>
                            </div>
                            <button
                              onClick={(e) => handleLike(work.id, e)}
                              className="flex items-center gap-1 text-white/80 text-xs hover:text-white transition-colors"
                            >
                              <Heart className={`h-3 w-3 ${work.liked ? 'fill-red-500 text-red-500' : ''}`} />
                              {work.likes}
                            </button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
              </div>
            )}
          </div>
        </main>

        {/* 页脚 */}
        <footer className="border-t border-border/40 py-4 bg-muted/20">
          <div className="text-center text-sm text-muted-foreground px-6">
            <p>Me七妙妙屋 - 让工作更高效，让创意更简单</p>
          </div>
        </footer>
      </div>

      {/* 作品详情弹窗 */}
      <Dialog open={!!selectedWork} onOpenChange={() => setSelectedWork(null)}>
        <DialogContent className="!max-w-[95vw] sm:!max-w-[95vw] w-full h-[95vh] p-0 gap-0 bg-black border-none [&>button]:hidden">
          <VisuallyHidden>
            <DialogTitle>{selectedWork?.title || '作品详情'}</DialogTitle>
            <DialogDescription>查看作品详情和提示词</DialogDescription>
          </VisuallyHidden>
          <div className="relative w-full h-full flex">
            {/* 图片展示区（黑色背景） */}
            <div className="flex-1 flex items-center justify-center p-4 relative bg-black">
              {/* 左切换按钮 */}
              <button
                onClick={handlePrevWork}
                className="absolute left-4 top-1/2 -translate-y-1/2 z-50 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>

              {/* 右切换按钮 */}
              <button
                onClick={handleNextWork}
                className="absolute right-4 top-1/2 -translate-y-1/2 z-50 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              >
                <ChevronRight className="h-6 w-6" />
              </button>

              {/* 关闭按钮 */}
              <button
                onClick={() => setSelectedWork(null)}
                className="absolute top-4 right-4 z-50 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>

              {selectedWork && (
                <div className="relative max-h-full max-w-full">
                  <Image
                    src={selectedWork.image}
                    alt={selectedWork.title}
                    width={800}
                    height={1200}
                    unoptimized
                    className="max-h-[90vh] w-auto object-contain"
                  />
                </div>
              )}
            </div>

            {/* 右侧信息栏 */}
            {selectedWork && (
              <div className="hidden lg:block w-96 h-full bg-background overflow-y-auto">
                <div className="p-6 space-y-6">
                  {/* 作者信息 */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Image
                        src={selectedWork.authorAvatar}
                        alt={selectedWork.author}
                        width={40}
                        height={40}
                        unoptimized
                        className="rounded-full"
                      />
                      <div>
                        <p className="font-medium">{selectedWork.author}</p>
                        <p className="text-xs text-muted-foreground">{selectedWork.date} · 内容由 AI 生成</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={selectedWork.liked ? 'default' : 'outline'}
                        onClick={() => handleLike(selectedWork.id)}
                      >
                        <Heart className={`h-4 w-4 mr-1 ${selectedWork.liked ? 'fill-current' : ''}`} />
                        {selectedWork.likes}
                      </Button>
                    </div>
                  </div>

                  {/* 图片提示词 */}
                  <div className="space-y-2">
                    <h3 className="font-semibold flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      图片提示词
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {selectedWork.prompt}
                    </p>
                  </div>

                  {/* 标签 */}
                  <div className="space-y-2">
                    <h3 className="font-semibold">标签</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedWork.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1 rounded-full bg-muted text-sm"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 生成参数 */}
                  <div className="space-y-2">
                    <h3 className="font-semibold">生成参数</h3>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="px-2 py-1 rounded bg-muted">{selectedWork.model}</span>
                      <span className="px-2 py-1 rounded bg-muted">{selectedWork.aspectRatio}</span>
                    </div>
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex gap-3 pt-4 border-t">
                    <Button className="flex-1" onClick={handleCopyPrompt}>
                      {copied ? (
                        <Check className="h-4 w-4 mr-2" />
                      ) : (
                        <Copy className="h-4 w-4 mr-2" />
                      )}
                      {copied ? '已复制' : '复制提示词'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
