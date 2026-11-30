import type { Metadata } from 'next';
import { SidebarNav } from '@/components/sidebar-nav';
import { ArticleList } from '@/components/article-list';
import { promises as fs } from 'fs';
import path from 'path';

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

export const metadata: Metadata = {
  title: '动态 - Me七妙妙屋',
  description: '工具箱最新动态和文章',
};

async function getArticles(): Promise<Article[]> {
  try {
    const dataPath = path.join(process.cwd(), 'data', 'articles.json');
    const data = await fs.readFile(dataPath, 'utf-8');
    const articles: Article[] = JSON.parse(data);
    return articles
      .filter(a => a.published)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return [];
  }
}

export default async function ArticlesPage() {
  const articles = await getArticles();

  return (
    <div className="min-h-screen bg-background flex">
      {/* 左侧导航栏 */}
      <SidebarNav />

      {/* 右侧内容区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 overflow-y-auto">
          <div className="max-w-4xl space-y-4">
            {/* 标题 */}
            <div>
              <h1 className="text-2xl font-bold text-foreground">动态</h1>
              <p className="text-sm text-muted-foreground">工具箱最新动态和文章</p>
            </div>

            {/* 文章列表（带标签筛选） */}
            <ArticleList articles={articles} />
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
