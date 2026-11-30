import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export const runtime = 'nodejs';

// 运行时读取上传文件：Next.js 生产模式的 public 目录是构建时快照，
// 构建后新上传的文件不会被静态服务，必须走后端读取。
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;

  // 防目录穿越
  if (!name || name.includes('/') || name.includes('\\') || name.includes('..')) {
    return new NextResponse('Bad request', { status: 400 });
  }

  const filePath = path.join(UPLOAD_DIR, name);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(UPLOAD_DIR) + path.sep)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  try {
    const stat = await fs.stat(resolved);
    if (!stat.isFile()) {
      return new NextResponse('Not found', { status: 404 });
    }
    const data = await fs.readFile(resolved);
    const ext = name.split('.').pop()?.toLowerCase() || '';
    const contentType = MIME[ext] || 'application/octet-stream';

    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(data.byteLength),
        // 文件名带时间戳，可长期缓存
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
