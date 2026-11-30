import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 单页类型
export interface Page {
  id: string;
  title: string;
  slug: string;
  content: string;
  updatedAt: string;
}

// 配置文件路径
const DATA_PATH = path.join(process.cwd(), 'data', 'pages.json');

// 读取单页
async function readPages(): Promise<Page[]> {
  try {
    const data = await fs.readFile(DATA_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 写入单页
async function writePages(pages: Page[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(pages, null, 2), 'utf-8');
}

// GET - 获取单页
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const id = searchParams.get('id');
    
    const pages = await readPages();
    
    // 获取单个页面
    if (slug) {
      const page = pages.find(p => p.slug === slug);
      if (!page) {
        return NextResponse.json({ success: false, error: '页面不存在' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: page });
    }
    
    // 通过ID获取
    if (id) {
      const page = pages.find(p => p.id === id);
      if (!page) {
        return NextResponse.json({ success: false, error: '页面不存在' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: page });
    }
    
    // 获取列表
    return NextResponse.json({ success: true, data: pages });
  } catch (error) {
    return NextResponse.json({ success: false, error: '读取页面失败' }, { status: 500 });
  }
}

// POST - 添加单页
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const pages = await readPages();
    
    const page: Page = {
      id: body.id || `page-${Date.now()}`,
      title: body.title || '无标题',
      slug: body.slug || `page-${Date.now()}`,
      content: body.content || '',
      updatedAt: new Date().toISOString(),
    };
    
    // 检查 slug 是否重复
    if (pages.some(p => p.slug === page.slug)) {
      return NextResponse.json({ success: false, error: '页面别名已存在' }, { status: 400 });
    }
    
    pages.push(page);
    await writePages(pages);
    
    return NextResponse.json({ success: true, data: page });
  } catch (error) {
    return NextResponse.json({ success: false, error: '添加页面失败' }, { status: 500 });
  }
}

// PUT - 更新单页
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;
    
    if (!id) {
      return NextResponse.json({ success: false, error: '缺少页面ID' }, { status: 400 });
    }
    
    const pages = await readPages();
    const index = pages.findIndex(p => p.id === id);
    
    if (index === -1) {
      return NextResponse.json({ success: false, error: '页面不存在' }, { status: 404 });
    }
    
    pages[index] = {
      ...pages[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    await writePages(pages);
    
    return NextResponse.json({ success: true, data: pages[index] });
  } catch (error) {
    return NextResponse.json({ success: false, error: '更新页面失败' }, { status: 500 });
  }
}

// DELETE - 删除单页
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ success: false, error: '缺少页面ID' }, { status: 400 });
    }
    
    const pages = await readPages();
    const filtered = pages.filter(p => p.id !== id);
    
    if (filtered.length === pages.length) {
      return NextResponse.json({ success: false, error: '页面不存在' }, { status: 404 });
    }
    
    await writePages(filtered);
    
    return NextResponse.json({ success: true, message: '删除成功' });
  } catch (error) {
    return NextResponse.json({ success: false, error: '删除页面失败' }, { status: 500 });
  }
}
