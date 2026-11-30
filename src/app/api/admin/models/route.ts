import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 大模型类型
export interface AIModel {
  id: string;
  name: string;
}

// 配置文件路径
const DATA_PATH = path.join(process.cwd(), 'data', 'models.json');

// 读取大模型列表
async function readModels(): Promise<AIModel[]> {
  try {
    const data = await fs.readFile(DATA_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 写入大模型列表
async function writeModels(models: AIModel[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(models, null, 2), 'utf-8');
}

// GET - 获取大模型列表
export async function GET() {
  try {
    const models = await readModels();
    return NextResponse.json({ success: true, data: models });
  } catch {
    return NextResponse.json({ success: false, error: '读取大模型列表失败' }, { status: 500 });
  }
}

// POST - 添加大模型
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const models = await readModels();
    
    const name = body.name?.trim();
    if (!name) {
      return NextResponse.json({ success: false, error: '大模型名称不能为空' }, { status: 400 });
    }
    
    // 检查是否已存在
    if (models.some(m => m.name === name)) {
      return NextResponse.json({ success: false, error: '该大模型已存在' }, { status: 400 });
    }
    
    const newModel: AIModel = {
      id: `model-${Date.now()}`,
      name,
    };
    
    models.push(newModel);
    await writeModels(models);
    
    return NextResponse.json({ success: true, data: newModel });
  } catch {
    return NextResponse.json({ success: false, error: '添加大模型失败' }, { status: 500 });
  }
}

// DELETE - 删除大模型
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ success: false, error: '缺少大模型ID' }, { status: 400 });
    }
    
    const models = await readModels();
    const filtered = models.filter(m => m.id !== id);
    
    if (filtered.length === models.length) {
      return NextResponse.json({ success: false, error: '大模型不存在' }, { status: 404 });
    }
    
    await writeModels(filtered);
    
    return NextResponse.json({ success: true, message: '删除成功' });
  } catch {
    return NextResponse.json({ success: false, error: '删除大模型失败' }, { status: 500 });
  }
}
