import { NextRequest, NextResponse } from 'next/server';
import { VectorEngineProvider } from '@/lib/ai-providers/vectorengine.provider';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const { modelImage, clothingImages, description, options } = await request.json();

    // 验证参数
    if (!modelImage) {
      return NextResponse.json(
        { error: '请上传模特图片' },
        { status: 400 }
      );
    }

    // 至少需要衣服图片或描述
    if (!clothingImages || clothingImages.length === 0) {
      if (!description || !description.trim()) {
        return NextResponse.json(
          { error: '请上传衣服图片或输入换装描述' },
          { status: 400 }
        );
      }
    }

    // 清理 base64 数据
    const cleanModelImage = modelImage.includes('base64,')
      ? modelImage.split('base64,')[1]
      : modelImage;

    const cleanClothingImages = (clothingImages || []).map((img: string) =>
      img.includes('base64,') ? img.split('base64,')[1] : img
    );

    // 创建 Provider 实例
    const provider = new VectorEngineProvider();

    // 调用换装 API
    const result = await provider.outfitChange(
      cleanModelImage,
      cleanClothingImages,
      description || '',
      options
    );

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      imageUrl: result.imageUrl,
    });
  } catch (error) {
    console.error('Outfit change API error:', error);
    return NextResponse.json(
      { error: '服务器错误，请稍后重试' },
      { status: 500 }
    );
  }
}
