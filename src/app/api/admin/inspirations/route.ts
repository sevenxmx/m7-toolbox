import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 灵感类型
export interface Inspiration {
  id: string;
  title: string;
  image: string;
  prompt: string;
  tags: string[];
  aspectRatio: string;
  model: string; // 大模型名称
  likes: number;
  createdAt: string;
  updatedAt: string;
}

// 配置文件路径
const DATA_PATH = path.join(process.cwd(), 'data', 'inspirations.json');

// 读取灵感
async function readInspirations(): Promise<Inspiration[]> {
  try {
    const data = await fs.readFile(DATA_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 写入灵感
async function writeInspirations(inspirations: Inspiration[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(inspirations, null, 2), 'utf-8');
}

// GET - 获取灵感列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    const inspirations = await readInspirations();
    
    // 通过ID获取
    if (id) {
      const inspiration = inspirations.find(i => i.id === id);
      if (!inspiration) {
        return NextResponse.json({ success: false, error: '作品不存在' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: inspiration });
    }
    
    // 按创建时间倒序
    inspirations.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    return NextResponse.json({ success: true, data: inspirations });
  } catch (error) {
    return NextResponse.json({ success: false, error: '读取作品失败' }, { status: 500 });
  }
}

// POST - 添加灵感
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const inspirations = await readInspirations();
    
    const now = new Date().toISOString();
    const inspiration: Inspiration = {
      id: body.id || `inspiration-${Date.now()}`,
      title: body.title || '无标题',
      image: body.image || '',
      prompt: body.prompt || '',
      tags: body.tags || [],
      aspectRatio: body.aspectRatio || '1:1',
      model: body.model || 'Midjourney',
      likes: body.likes || 0,
      createdAt: now,
      updatedAt: now,
    };
    
    inspirations.push(inspiration);
    await writeInspirations(inspirations);
    
    return NextResponse.json({ success: true, data: inspiration });
  } catch (error) {
    return NextResponse.json({ success: false, error: '添加作品失败' }, { status: 500 });
  }
}

// PUT - 更新灵感
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;
    
    if (!id) {
      return NextResponse.json({ success: false, error: '缺少作品ID' }, { status: 400 });
    }
    
    const inspirations = await readInspirations();
    const index = inspirations.findIndex(i => i.id === id);
    
    if (index === -1) {
      return NextResponse.json({ success: false, error: '作品不存在' }, { status: 404 });
    }
    
    inspirations[index] = {
      ...inspirations[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    await writeInspirations(inspirations);
    
    return NextResponse.json({ success: true, data: inspirations[index] });
  } catch (error) {
    return NextResponse.json({ success: false, error: '更新作品失败' }, { status: 500 });
  }
}

// DELETE - 删除灵感
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ success: false, error: '缺少作品ID' }, { status: 400 });
    }
    
    const inspirations = await readInspirations();
    const filtered = inspirations.filter(i => i.id !== id);
    
    if (filtered.length === inspirations.length) {
      return NextResponse.json({ success: false, error: '作品不存在' }, { status: 404 });
    }
    
    await writeInspirations(filtered);
    
    return NextResponse.json({ success: true, message: '删除成功' });
  } catch (error) {
    return NextResponse.json({ success: false, error: '删除作品失败' }, { status: 500 });
  }
}
