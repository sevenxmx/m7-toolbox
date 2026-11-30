'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, ArrowRight, ImageIcon } from 'lucide-react';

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

interface ArticleListProps {
  articles: Article[];
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function ArticleList({ articles }: ArticleListProps) {
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // 提取所有标签
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    articles.forEach(article => {
      article.tags.forEach(tag => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [articles]);

  // 筛选文章
  const filteredArticles = useMemo(() => {
    if (!selectedTag) return articles;
    return articles.filter(article => article.tags.includes(selectedTag));
  }, [articles, selectedTag]);

  if (articles.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          暂无文章
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* 标签筛选 */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          <Button
            variant={selectedTag === null ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedTag(null)}
          >
            全部
          </Button>
          {allTags.map(tag => (
            <Button
              key={tag}
              variant={selectedTag === tag ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedTag(tag)}
            >
              {tag}
            </Button>
          ))}
        </div>
      )}

      {/* 文章数量 */}
      <p className="text-sm text-muted-foreground mb-4">
        {selectedTag ? (
          <>共 {filteredArticles.length} 篇 "{selectedTag}" 相关文章</>
        ) : (
          <>共 {articles.length} 篇文章</>
        )}
      </p>

      {/* 文章列表 */}
      {filteredArticles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            没有找到相关文章
          </CardContent>
        </Card>
      ) : (
        <div>
          {filteredArticles.map((article, index) => (
            <Link 
              key={article.id} 
              href={`/articles/${article.slug}`}
              className={index < filteredArticles.length - 1 ? 'mb-[30px] block' : 'block'}
            >
              <Card className="hover:shadow-md transition-shadow cursor-pointer overflow-hidden py-4">
                <div className="flex flex-col sm:flex-row">
                  {/* 封面图 - 4:3 比例 */}
                  <div className="w-full sm:w-40 aspect-[4/3] sm:aspect-[4/3] flex-shrink-0 bg-muted sm:ml-4 sm:my-2 rounded-lg overflow-hidden">
                    {article.cover ? (
                      <img 
                        src={article.cover} 
                        alt={article.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageIcon className="h-10 w-10 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  
                  {/* 内容 */}
                  <CardContent className="flex-1 px-4 py-3 sm:px-5 sm:py-4">
                    <h2 className="text-xl font-semibold mb-2 group flex items-center justify-between">
                      <span className="line-clamp-1">{article.title}</span>
                      <ArrowRight className="h-4 w-4 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity ml-2" />
                    </h2>
                    <p className="text-muted-foreground mb-4 line-clamp-2">
                      {article.summary}
                    </p>
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-4 text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(article.createdAt)}
                        </span>
                        <span>{article.author}</span>
                      </div>
                      {article.tags.length > 0 && (
                        <div className="flex gap-1">
                          {article.tags.slice(0, 3).map((tag) => (
                            <Badge 
                              key={tag} 
                              variant={selectedTag === tag ? 'default' : 'secondary'} 
                              className="text-xs cursor-pointer"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedTag(tag);
                              }}
                            >
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
