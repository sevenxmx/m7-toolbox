import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { SiteNav } from '@/components/site-nav';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, ArrowLeft, User } from 'lucide-react';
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

interface Props {
  params: Promise<{ slug: string }>;
}

async function getArticle(slug: string): Promise<Article | null> {
  try {
    const dataPath = path.join(process.cwd(), 'data', 'articles.json');
    const data = await fs.readFile(dataPath, 'utf-8');
    const articles: Article[] = JSON.parse(data);
    return articles.find(a => a.slug === slug && a.published) || null;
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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);
  
  if (!article) {
    return { title: '文章不存在 - 工具箱' };
  }
  
  return {
    title: `${article.title} - 工具箱`,
    description: article.summary,
  };
}

export default async function ArticleDetailPage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />

      <main className="container px-4 py-8">
        <article className="mx-auto max-w-3xl">
          {/* 返回按钮 */}
          <Link href="/articles" className="inline-block mb-6">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回列表
            </Button>
          </Link>

          {/* 文章卡片 */}
          <Card>
            <CardContent className="pt-6">
              {/* 标题 */}
              <h1 className="text-3xl font-bold mb-4">{article.title}</h1>
              
              {/* 元信息 */}
              <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-6 pb-6 border-b">
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {formatDate(article.createdAt)}
                </span>
                <span className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  {article.author}
                </span>
                {article.tags.length > 0 && (
                  <div className="flex gap-1">
                    {article.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* 内容 */}
              <div 
                className="prose prose-neutral dark:prose-invert max-w-none"
                dangerouslySetInnerHTML={{ 
                  __html: `<p class="my-4">${renderMarkdown(article.content)}</p>` 
                }}
              />

              {/* 更新时间 */}
              {article.updatedAt !== article.createdAt && (
                <div className="mt-8 pt-4 border-t text-sm text-muted-foreground">
                  最后更新：{formatDate(article.updatedAt)}
                </div>
              )}
            </CardContent>
          </Card>
        </article>
      </main>

      {/* 页脚 */}
      <footer className="border-t py-6 mt-auto">
        <div className="container px-4 text-center text-sm text-muted-foreground">
          <p>工具箱 - 让工作更高效</p>
        </div>
      </footer>
    </div>
  );
}
