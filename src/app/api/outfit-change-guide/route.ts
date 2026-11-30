import { NextRequest, NextResponse } from 'next/server';
import { readFile, writeFile } from 'fs/promises';
import path from 'path';

export const runtime = 'nodejs';

const GUIDE_FILE_PATH = path.join(process.cwd(), 'data', 'outfit-change-guide.json');

// GET - 获取说明内容
export async function GET() {
  try {
    const fileContent = await readFile(GUIDE_FILE_PATH, 'utf-8');
    const guide = JSON.parse(fileContent);
    return NextResponse.json(guide);
  } catch (error) {
    console.error('Failed to read guide:', error);
    return NextResponse.json(
      { error: '读取说明内容失败' },
      { status: 500 }
    );
  }
}

// PUT - 更新说明内容
export async function PUT(request: NextRequest) {
  try {
    const guideData = await request.json();
    await writeFile(GUIDE_FILE_PATH, JSON.stringify(guideData, null, 2), 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update guide:', error);
    return NextResponse.json(
      { error: '更新说明内容失败' },
      { status: 500 }
    );
  }
}
