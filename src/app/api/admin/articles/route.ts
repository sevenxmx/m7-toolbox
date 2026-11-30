import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 文章类型
export interface Article {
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

// 配置文件路径
const DATA_PATH = path.join(process.cwd(), 'data', 'articles.json');

// 读取文章
async function readArticles(): Promise<Article[]> {
  try {
    const data = await fs.readFile(DATA_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 写入文章
async function writeArticles(articles: Article[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(articles, null, 2), 'utf-8');
}

// GET - 获取文章列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const id = searchParams.get('id');
    const published = searchParams.get('published');
    
    const articles = await readArticles();
    
    // 获取单篇文章
    if (slug) {
      const article = articles.find(a => a.slug === slug);
      if (!article) {
        return NextResponse.json({ success: false, error: '文章不存在' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: article });
    }
    
    // 通过ID获取
    if (id) {
      const article = articles.find(a => a.id === id);
      if (!article) {
        return NextResponse.json({ success: false, error: '文章不存在' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: article });
    }
    
    // 获取列表
    let filtered = articles;
    if (published === 'true') {
      filtered = articles.filter(a => a.published);
    }
    
    // 按创建时间倒序
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    return NextResponse.json({ success: true, data: filtered });
  } catch (error) {
    return NextResponse.json({ success: false, error: '读取文章失败' }, { status: 500 });
  }
}

// POST - 添加文章
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const articles = await readArticles();
    
    const now = new Date().toISOString();
    const article: Article = {
      id: body.id || `article-${Date.now()}`,
      title: body.title || '无标题',
      slug: body.slug || `article-${Date.now()}`,
      summary: body.summary || '',
      content: body.content || '',
      cover: body.cover || '',
      author: body.author || '管理员',
      tags: body.tags || [],
      published: body.published ?? false,
      createdAt: now,
      updatedAt: now,
    };
    
    // 检查 slug 是否重复
    if (articles.some(a => a.slug === article.slug)) {
      return NextResponse.json({ success: false, error: '文章别名已存在' }, { status: 400 });
    }
    
    articles.push(article);
    await writeArticles(articles);
    
    return NextResponse.json({ success: true, data: article });
  } catch (error) {
    return NextResponse.json({ success: false, error: '添加文章失败' }, { status: 500 });
  }
}

// PUT - 更新文章
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;
    
    if (!id) {
      return NextResponse.json({ success: false, error: '缺少文章ID' }, { status: 400 });
    }
    
    const articles = await readArticles();
    const index = articles.findIndex(a => a.id === id);
    
    if (index === -1) {
      return NextResponse.json({ success: false, error: '文章不存在' }, { status: 404 });
    }
    
    articles[index] = {
      ...articles[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    await writeArticles(articles);
    
    return NextResponse.json({ success: true, data: articles[index] });
  } catch (error) {
    return NextResponse.json({ success: false, error: '更新文章失败' }, { status: 500 });
  }
}

// DELETE - 删除文章
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ success: false, error: '缺少文章ID' }, { status: 400 });
    }
    
    const articles = await readArticles();
    const filtered = articles.filter(a => a.id !== id);
    
    if (filtered.length === articles.length) {
      return NextResponse.json({ success: false, error: '文章不存在' }, { status: 404 });
    }
    
    await writeArticles(filtered);
    
    return NextResponse.json({ success: true, message: '删除成功' });
  } catch (error) {
    return NextResponse.json({ success: false, error: '删除文章失败' }, { status: 500 });
  }
}
