# 向量引擎API接入指南

> 本文档总结了向量引擎API的完整接入流程，包括环境配置、核心实现、常见问题等，便于快速复用。

## 目录

- [项目概述](#项目概述)
- [环境配置](#环境配置)
- [核心实现](#核心实现)
- [API调用示例](#api调用示例)
- [常见问题](#常见问题)
- [最佳实践](#最佳实践)

---

## 项目概述

### 功能特点

- 支持多图片输入（模特图 + 衣服图）
- 自动检测图片尺寸并保持宽高比
- 专业提示词，保持模特动作、表情、背景不变
- 支持换装描述（可选）
- 返回base64格式的图片数据

### 技术栈

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **API**: VectorEngine AI (Gemini 2.5 Flash Image)
- **工具库**: image-size (图片尺寸检测)

---

## 环境配置

### 1. 安装依赖

```bash
pnpm add image-size
```

### 2. 环境变量配置

在项目根目录创建 `.env.local` 文件：

```env
# 向量引擎API配置
VECTOR_ENGINE_API_URL=https://api.vectorengine.ai
VECTOR_ENGINE_API_KEY=sk-your-api-key-here
```

**重要提示**：
- `VECTOR_ENGINE_API_KEY` 是必填项
- API密钥需要从向量引擎平台获取
- 不要将 `.env.local` 提交到版本控制

### 3. 服务器环境变量加载

在 `src/server.ts` 中添加环境变量自动加载：

```typescript
import dotenv from 'dotenv';

// Load environment variables from .env.local
dotenv.config({ path: '.env.local' });
```

---

## 核心实现

### 1. Provider 接口定义

```typescript
// src/lib/ai-service.ts
export interface AIProvider {
  name: string;
}

export interface VectorEngineImageConfig {
  modelName?: string;
  aspectRatio?: '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9' | '1:4' | '1:8' | '4:1' | '8:1';
  imageSize?: '1K';
}
```

### 2. Provider 实现

```typescript
// src/lib/ai-providers/vectorengine.provider.ts
import { AIProvider, VectorEngineImageConfig } from '../ai-service';
import imageSize from 'image-size';

export class VectorEngineProvider implements AIProvider {
  name = 'vectorengine';
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env.VECTOR_ENGINE_API_KEY || '';
    this.baseUrl = process.env.VECTOR_ENGINE_API_URL || 'https://api.vectorengine.ai';

    if (!this.apiKey) {
      throw new Error('VECTOR_ENGINE_API_KEY is required');
    }
  }

  /**
   * 根据图片尺寸计算最接近的宽高比
   */
  private calculateAspectRatio(width: number, height: number): VectorEngineImageConfig['aspectRatio'] {
    const ratio = width / height;

    const ratios = [
      { name: '1:1' as const, value: 1 },
      { name: '2:3' as const, value: 0.67 },
      { name: '3:2' as const, value: 1.5 },
      { name: '3:4' as const, value: 0.75 },
      { name: '4:3' as const, value: 1.33 },
      { name: '9:16' as const, value: 0.56 },
      { name: '16:9' as const, value: 1.78 },
      { name: '21:9' as const, value: 2.33 },
      { name: '1:4' as const, value: 0.25 },
      { name: '1:8' as const, value: 0.125 },
      { name: '4:1' as const, value: 4 },
      { name: '8:1' as const, value: 8 },
    ];

    let closestRatio = ratios[0];
    let minDiff = Math.abs(ratio - ratios[0].value);

    for (const r of ratios) {
      const diff = Math.abs(ratio - r.value);
      if (diff < minDiff) {
        minDiff = diff;
        closestRatio = r;
      }
    }

    return closestRatio.name;
  }

  /**
   * 从base64图片中读取尺寸
   */
  private getImageDimensions(base64: string): { width: number; height: number } | null {
    try {
      const buffer = Buffer.from(base64, 'base64');
      const dimensions = imageSize(buffer);

      if (!dimensions || !dimensions.width || !dimensions.height) {
        console.error('Invalid image dimensions');
        return null;
      }

      return dimensions;
    } catch (error) {
      console.error('Failed to read image dimensions:', error);
      return null;
    }
  }

  /**
   * 从响应中提取图片数据
   */
  private extractImageUrl(data: any): string | null {
    try {
      const candidates = data.candidates || [];
      if (candidates.length === 0) return null;

      const parts = candidates[0].content?.parts || [];
      for (const part of parts) {
        // 兼容两种命名方式：inline_data 和 inlineData
        if (part.inline_data?.data) {
          return part.inline_data.data;
        }
        if (part.inlineData?.data) {
          return part.inlineData.data;
        }
      }
      return null;
    } catch (error) {
      console.error('Extract image URL error:', error);
      return null;
    }
  }

  /**
   * 模特换装（支持多图片参考）
   */
  async outfitChange(
    modelImage: string,
    clothingImages: string[] = [],
    description: string = '',
    options?: VectorEngineImageConfig
  ): Promise<{
    imageUrl: string;
    success: boolean;
    error?: string;
  }> {
    try {
      const modelName = options?.modelName || 'gemini-2.5-flash-image';

      // 自动检测模特图片的宽高比
      let aspectRatio = options?.aspectRatio || '1:1';
      const dimensions = this.getImageDimensions(modelImage);

      if (dimensions) {
        const detectedRatio = this.calculateAspectRatio(dimensions.width, dimensions.height);
        if (detectedRatio) {
          console.log(`Detected image aspect ratio: ${detectedRatio} (${dimensions.width}x${dimensions.height})`);
          aspectRatio = detectedRatio;
        }
      }

      // 构建提示词 - 保持模特动作、表情、背景不变，只换衣服
      let prompt = 'Replace the clothing of the characters in the input image with the target clothing displayed in the reference image. Maintain the posture, facial expressions, background, and overall realism of the characters unchanged. Make new clothing look natural, fit well, and consistent with light and shadow. Do not change the character\'s identity or environment - only change their clothes.';

      if (description && description.trim()) {
        prompt = `${description}. ${prompt}`;
      }

      // 构建 parts 数组
      const parts: any[] = [
        {
          inline_data: {
            mime_type: 'image/jpeg',
            data: modelImage
          }
        },
        { text: prompt }
      ];

      // 添加衣服图片
      clothingImages.forEach((clothingImage, index) => {
        parts.push({
          inline_data: {
            mime_type: 'image/jpeg',
            data: clothingImage
          }
        });
        parts.push({
          text: index === 0 ? '参考服装：' : ''
        });
      });

      const requestBody = {
        contents: [
          {
            role: 'user',
            parts
          }
        ],
        generationConfig: {
          responseModalities: ['Image'],
          imageConfig: {
            aspectRatio,
            imageSize: options?.imageSize || '1K'
          }
        }
      };

      const url = `${this.baseUrl}/v1beta/models/${modelName}:generateContent?key=${this.apiKey}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('VectorEngine API Error:', errorText);
        return {
          success: false,
          error: `API调用失败: ${response.status} - ${errorText}`,
          imageUrl: ''
        };
      }

      const data = await response.json();

      // 解析返回的图片数据
      const imageUrl = this.extractImageUrl(data);

      if (!imageUrl) {
        console.error('Failed to extract image URL from response:', JSON.stringify(data, null, 2));
        return {
          success: false,
          error: '未返回图片数据',
          imageUrl: ''
        };
      }

      return {
        success: true,
        imageUrl,
      };
    } catch (error) {
      console.error('Outfit change error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误',
        imageUrl: ''
      };
    }
  }
}
```

### 3. API路由实现

```typescript
// src/app/api/vectorengine/outfit-change/route.ts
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

    // 清理 base64 数据（移除 data:image/jpeg;base64, 前缀）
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
```

---

## API调用示例

### 1. 前端调用

```typescript
const handleOutfitChange = async () => {
  const response = await fetch('/api/vectorengine/outfit-change', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      modelImage: 'data:image/jpeg;base64,/9j/4AAQ...',  // 模特图片base64
      clothingImages: ['data:image/jpeg;base64,/9j/4AAQ...'],  // 衣服图片base64数组
      description: '换成休闲风格',  // 可选
      options: {
        imageSize: '1K',
        // aspectRatio 会自动检测，也可以手动指定
      },
    }),
  });

  const data = await response.json();

  if (response.ok && data.success) {
    // data.imageUrl 是 base64 格式的图片数据
    const imageUrl = `data:image/jpeg;base64,${data.imageUrl}`;
    console.log('换装成功:', imageUrl);
  } else {
    console.error('换装失败:', data.error);
  }
};
```

### 2. 图片转base64

```typescript
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// 使用示例
const file = event.target.files[0];
const base64 = await fileToBase64(file);
```

---

## 常见问题

### 1. 环境变量未加载

**问题**：`VECTOR_ENGINE_API_KEY is required`

**原因**：
- 环境变量名称不匹配
- 未在 `src/server.ts` 中加载 `.env.local`
- 服务未重启

**解决方案**：
1. 确认 `.env.local` 中的变量名称为 `VECTOR_ENGINE_API_KEY`
2. 在 `src/server.ts` 添加 `dotenv.config({ path: '.env.local' })`
3. 重启服务

### 2. 未返回图片数据

**问题**：`未返回图片数据`

**原因**：
- API返回的字段名不匹配（`inlineData` vs `inline_data`）

**解决方案**：
```typescript
// 兼容两种命名方式
if (part.inline_data?.data) {
  return part.inline_data.data;
}
if (part.inlineData?.data) {
  return part.inlineData.data;
}
```

### 3. 图片比例错误

**问题**：生成的图片比例不正确

**解决方案**：
- 使用 `image-size` 库自动检测图片尺寸
- 计算最接近的预设比例
- 将检测到的比例传递给 API

### 4. API调用超时

**问题**：请求超时或响应慢

**解决方案**：
- 增加超时时间（默认30秒）
- 优化图片大小（建议 < 10MB）
- 检查网络连接

---

## 最佳实践

### 1. 图片处理

```typescript
// 验证图片类型
if (!file.type.startsWith('image/')) {
  throw new Error('请上传图片文件');
}

// 验证图片大小（建议 < 10MB）
if (file.size > 10 * 1024 * 1024) {
  throw new Error('图片大小不能超过10MB');
}
```

### 2. 错误处理

```typescript
try {
  const provider = new VectorEngineProvider();
  const result = await provider.outfitChange(...);
  
  if (!result.success) {
    console.error('换装失败:', result.error);
    // 返回用户友好的错误信息
  }
} catch (error) {
  console.error('系统错误:', error);
  // 记录详细错误日志
}
```

### 3. 提示词优化

```typescript
// 使用专业提示词，确保效果
const prompt = 'Replace the clothing of the characters in the input image with the target clothing displayed in the reference image. Maintain the posture, facial expressions, background, and overall realism of the characters unchanged. Make new clothing look natural, fit well, and consistent with light and shadow. Do not change the character\'s identity or environment - only change their clothes.';

// 可选：添加自定义描述
if (description) {
  prompt = `${description}. ${prompt}`;
}
```

### 4. 性能优化

```typescript
// 使用 AbortController 取消请求
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 60000); // 60秒超时

try {
  const response = await fetch(url, {
    signal: controller.signal,
    // ...其他配置
  });
  clearTimeout(timeoutId);
  // 处理响应
} catch (error) {
  if (error.name === 'AbortError') {
    console.error('请求超时');
  }
}
```

### 5. 日志记录

```typescript
// 记录API响应（用于调试）
console.log('VectorEngine API Response:', JSON.stringify(data, null, 2));

// 记录图片检测信息
if (dimensions) {
  console.log(`Detected image aspect ratio: ${detectedRatio} (${dimensions.width}x${dimensions.height})`);
}
```

---

## 项目结构

```
src/
├── lib/
│   ├── ai-service.ts                          # AI服务接口定义
│   └── ai-providers/
│       └── vectorengine.provider.ts          # 向量引擎实现
├── app/
│   └── api/
│       └── vectorengine/
│           └── outfit-change/
│               └── route.ts                   # API路由
└── server.ts                                   # 服务器入口（环境变量加载）
```

---

## 总结

### 关键要点

1. ✅ 环境变量必须在 `src/server.ts` 中加载
2. ✅ 环境变量名称要严格匹配
3. ✅ 支持多种字段命名方式（`inlineData` 和 `inline_data`）
4. ✅ 自动检测图片尺寸和比例
5. ✅ 使用专业提示词确保换装效果
6. ✅ 完善的错误处理和日志记录

### 快速启动

1. 安装依赖：`pnpm add image-size dotenv`
2. 配置环境变量：创建 `.env.local` 文件
3. 添加环境变量加载：在 `src/server.ts` 中添加 `dotenv.config()`
4. 复制代码：Provider + API Route
5. 测试调用：使用 curl 或前端调用

### 扩展建议

- 添加图片预处理（压缩、裁剪）
- 支持多种图片格式（PNG、WEBP）
- 添加图片缓存机制
- 实现批量处理功能
- 添加用户配额管理

---

**文档版本**: v1.0
**最后更新**: 2026-04-07
**维护者**: AI开发团队
