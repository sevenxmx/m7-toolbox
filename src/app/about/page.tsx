import type { Metadata } from 'next';
import { SidebarNav } from '@/components/sidebar-nav';
import { Card, CardContent } from '@/components/ui/card';
import { promises as fs } from 'fs';
import path from 'path';

interface Page {
  id: string;
  title: string;
  slug: string;
  content: string;
  updatedAt: string;
}

export const metadata: Metadata = {
  title: '关于 - Me七妙妙屋',
  description: '关于工具箱',
};

async function getAboutPage(): Promise<Page | null> {
  try {
    const dataPath = path.join(process.cwd(), 'data', 'pages.json');
    const data = await fs.readFile(dataPath, 'utf-8');
    const pages: Page[] = JSON.parse(data);
    return pages.find(p => p.slug === 'about') || null;
  } catch {
    return null;
  }
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// 简单的 Markdown 渲染
function renderMarkdown(content: string): string {
  return content
    // 标题
    .replace(/^### (.*$)/gim, '<h3 class="text-lg font-semibold mt-6 mb-2">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 class="text-xl font-semibold mt-8 mb-3">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold mt-8 mb-4">$1</h1>')
    // 粗体
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    // 列表
    .replace(/^- (.*$)/gim, '<li class="ml-4 list-disc">$1</li>')
    // 段落
    .replace(/\n\n/g, '</p><p class="my-4">')
    // 换行
    .replace(/\n/g, '<br>');
}

export default async function AboutPage() {
  const page = await getAboutPage();

  return (
    <div className="min-h-screen bg-background flex">
      {/* 左侧导航栏 */}
      <SidebarNav />

      {/* 右侧内容区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 overflow-y-auto">
          <div className="max-w-3xl space-y-4">
            {/* 标题 */}
            <div>
              <h1 className="text-2xl font-bold text-foreground">关于</h1>
              <p className="text-sm text-muted-foreground">了解 Me七妙妙屋</p>
            </div>

            {/* 内容 */}
            <Card>
              <CardContent className="pt-6">
                {page ? (
                  <>
                    <div 
                      className="prose prose-neutral dark:prose-invert max-w-none"
                      dangerouslySetInnerHTML={{ 
                        __html: `<p class="my-4">${renderMarkdown(page.content)}</p>` 
                      }}
                    />
                    <div className="mt-8 pt-4 border-t text-sm text-muted-foreground">
                      最后更新：{formatDate(page.updatedAt)}
                    </div>
                  </>
                ) : (
                  <p className="text-muted-foreground">内容正在建设中...</p>
                )}
              </CardContent>
            </Card>
          </div>
        </main>

        {/* 页脚 */}
        <footer className="border-t border-border/40 py-4 bg-muted/20">
          <div className="text-center text-sm text-muted-foreground px-6">
            <p>Me七妙妙屋 - 让工作更高效，让创意更简单</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
