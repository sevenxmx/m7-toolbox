import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 工具配置类型
export interface ToolConfig {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  href: string;
  visible: boolean;
  order: number;
}

// 配置文件路径
const CONFIG_PATH = path.join(process.cwd(), 'data', 'tools.json');

// 读取工具配置
async function readTools(): Promise<ToolConfig[]> {
  try {
    const data = await fs.readFile(CONFIG_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 写入工具配置
async function writeTools(tools: ToolConfig[]): Promise<void> {
  await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  await fs.writeFile(CONFIG_PATH, JSON.stringify(tools, null, 2), 'utf-8');
}

// GET - 获取所有工具
export async function GET() {
  try {
    const tools = await readTools();
    return NextResponse.json({ success: true, data: tools });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '读取工具配置失败' },
      { status: 500 }
    );
  }
}

// PUT - 更新工具配置
export async function PUT(request: NextRequest) {
  try {
    const { tools } = await request.json();
    
    if (!Array.isArray(tools)) {
      return NextResponse.json(
        { success: false, error: '无效的工具配置' },
        { status: 400 }
      );
    }

    await writeTools(tools);
    return NextResponse.json({ success: true, message: '保存成功' });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '保存工具配置失败' },
      { status: 500 }
    );
  }
}

// POST - 添加新工具
export async function POST(request: NextRequest) {
  try {
    const newTool = await request.json();
    const tools = await readTools();
    
    // 检查 ID 是否已存在
    if (tools.some(t => t.id === newTool.id)) {
      return NextResponse.json(
        { success: false, error: '工具 ID 已存在' },
        { status: 400 }
      );
    }

    // 设置默认值
    const tool: ToolConfig = {
      id: newTool.id || `tool-${Date.now()}`,
      name: newTool.name || '新工具',
      description: newTool.description || '',
      icon: newTool.icon || 'Package',
      color: newTool.color || 'bg-gray-500',
      category: newTool.category || '其他',
      href: newTool.href || `/tools/${newTool.id}`,
      visible: newTool.visible ?? true,
      order: tools.length + 1,
    };

    tools.push(tool);
    await writeTools(tools);
    
    return NextResponse.json({ success: true, data: tool });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '添加工具失败' },
      { status: 500 }
    );
  }
}

// DELETE - 删除工具
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json(
        { success: false, error: '缺少工具 ID' },
        { status: 400 }
      );
    }

    const tools = await readTools();
    const filteredTools = tools.filter(t => t.id !== id);
    
    if (filteredTools.length === tools.length) {
      return NextResponse.json(
        { success: false, error: '工具不存在' },
        { status: 404 }
      );
    }

    await writeTools(filteredTools);
    return NextResponse.json({ success: true, message: '删除成功' });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '删除工具失败' },
      { status: 500 }
    );
  }
}
