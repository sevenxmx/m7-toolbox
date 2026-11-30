import { NextRequest, NextResponse } from 'next/server';
import { synthesizeSpeech, ALL_VOICES } from '@/lib/edge-tts';

// GET - 获取可用语音列表
export async function GET() {
  return NextResponse.json({
    success: true,
    data: ALL_VOICES,
  });
}

// POST - 合成语音
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, voice = 'zh-CN-XiaoxiaoNeural', rate = '+0%', pitch = '+0Hz' } = body;

    // 验证文本
    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { success: false, error: '请输入要转换的文本' },
        { status: 400 }
      );
    }

    // 限制文本长度
    if (text.length > 5000) {
      return NextResponse.json(
        { success: false, error: '文本长度不能超过5000字符' },
        { status: 400 }
      );
    }

    // 验证语音名称
    const validVoice = ALL_VOICES.find(v => v.shortName === voice);
    if (!validVoice) {
      return NextResponse.json(
        { success: false, error: '无效的语音名称' },
        { status: 400 }
      );
    }

    // 合成语音
    const audioBuffer = await synthesizeSpeech(text, voice, { rate, pitch });

    // 返回音频文件 (将 Buffer 转换为 Uint8Array)
    return new NextResponse(new Uint8Array(audioBuffer), {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.length.toString(),
        'Content-Disposition': `attachment; filename="tts-${Date.now()}.mp3"`,
      },
    });
  } catch (error) {
    console.error('TTS合成失败:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '语音合成失败' },
      { status: 500 }
    );
  }
}
