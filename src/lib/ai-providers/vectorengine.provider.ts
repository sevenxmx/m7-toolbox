import { AIProvider } from '../ai-service';
import imageSize from 'image-size';
import { recordCostLog, estimateImageTokens } from '../cost-logger';

export interface VectorEngineImageConfig {
  modelName?: string;
  aspectRatio?: '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9' | '1:4' | '1:8' | '4:1' | '8:1';
  imageSize?: '1K';
}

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

    // 预设比例及其数值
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

    // 找到最接近的比例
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
      
      // imageSize 可能返回 undefined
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
   * 模特换装（支持多图片参考）
   * @param modelImage - 模特图片的 base64 数据
   * @param clothingImages - 衣服图片的 base64 数据数组（可选）
   * @param description - 换装描述（可选）
   * @param options - 额外配置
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
    const startTime = Date.now();
    let inputTokens = 0;
    let outputTokens = 0;
    let imageSizes: { width: number; height: number }[] = [];

    try {
      const modelName = options?.modelName || 'gemini-2.5-flash-image';

      // 自动检测模特图片的宽高比
      let aspectRatio = options?.aspectRatio || '1:1';
      const dimensions = this.getImageDimensions(modelImage);

      if (dimensions) {
        const detectedRatio = this.calculateAspectRatio(dimensions.width, dimensions.height);
        imageSizes.push(dimensions);
        if (detectedRatio) {
          console.log(`Detected image aspect ratio: ${detectedRatio} (${dimensions.width}x${dimensions.height})`);
          aspectRatio = detectedRatio;
        }
      }

      // 优化提示词 - 简洁明确，减少token消耗
      // 原版（冗长）：Replace the clothing of the characters in the input image with the target clothing...
      // 优化版：直接描述任务核心
      let prompt = 'Change the character\'s clothing to match the reference image. Keep the same pose, face, and background. Natural lighting.';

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
        const clothDims = this.getImageDimensions(clothingImage);
        if (clothDims) {
          imageSizes.push(clothDims);
        }
        parts.push({
          inline_data: {
            mime_type: 'image/jpeg',
            data: clothingImage
          }
        });
        parts.push({
          text: index === 0 ? 'Ref:' : ''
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

      const duration = Date.now() - startTime;

      // 尝试从响应中提取token使用情况
      const data = await response.json();

      if (response.ok) {
        // 提取usageMetadata（如果API返回）
        const usageMetadata = data.usageMetadata;
        if (usageMetadata) {
          inputTokens = usageMetadata.promptTokenCount || 0;
          outputTokens = usageMetadata.candidatesTokenCount || 0;
        } else {
          // 估算token数量
          imageSizes.forEach(size => {
            inputTokens += estimateImageTokens(size.width, size.height);
          });
          // 估算输出图片token（1K图片约100K tokens）
          outputTokens = 100000;
        }
      }

      if (!response.ok) {
        const errorText = JSON.stringify(data);
        console.error('VectorEngine API Error:', errorText);

        // 记录失败日志
        recordCostLog({
          tool: 'outfit-change',
          model: modelName,
          inputTokens,
          outputTokens,
          duration,
          success: false,
          error: `API调用失败: ${response.status}`,
          metadata: {
            aspectRatio,
            imageCount: imageSizes.length,
            imageSizes,
          },
        });

        return {
          success: false,
          error: `API调用失败: ${response.status} - ${errorText}`,
          imageUrl: ''
        };
      }

      // 记录完整的 API 响应数据（用于调试）
      console.log('VectorEngine API Response:', JSON.stringify(data, null, 2));

      // 解析返回的图片数据
      const imageUrl = this.extractImageUrl(data);

      if (!imageUrl) {
        console.error('Failed to extract image URL from response:', JSON.stringify(data, null, 2));

        // 记录失败日志
        recordCostLog({
          tool: 'outfit-change',
          model: modelName,
          inputTokens,
          outputTokens,
          duration,
          success: false,
          error: '未返回图片数据',
          metadata: {
            aspectRatio,
            imageCount: imageSizes.length,
            imageSizes,
          },
        });

        return {
          success: false,
          error: '未返回图片数据',
          imageUrl: ''
        };
      }

      // 记录成功日志
      recordCostLog({
        tool: 'outfit-change',
        model: modelName,
        inputTokens,
        outputTokens,
        duration,
        success: true,
        metadata: {
          aspectRatio,
          imageCount: imageSizes.length,
          imageSizes,
        },
      });

      console.log(`[CostLog] outfit-change - Input: ${inputTokens} tokens, Output: ${outputTokens} tokens, Duration: ${duration}ms`);

      return {
        success: true,
        imageUrl,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error('Outfit change error:', error);

      // 记录失败日志
      recordCostLog({
        tool: 'outfit-change',
        model: options?.modelName || 'gemini-2.5-flash-image',
        inputTokens,
        outputTokens,
        duration,
        success: false,
        error: error instanceof Error ? error.message : '未知错误',
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误',
        imageUrl: ''
      };
    }
  }



  /**
   * 从响应中提取图片URL
   */
  private extractImageUrl(data: any): string | null {
    try {
      const candidates = data.candidates || [];
      if (candidates.length === 0) return null;

      const parts = candidates[0].content?.parts || [];
      for (const part of parts) {
        // 兼容两种命名方式：inline_data (下划线) 和 inlineData (驼峰)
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

  // 保留接口兼容性（暂时不实现文本生成）
  async generateText(prompt: string): Promise<any> {
    throw new Error('文本生成功能暂未实现');
  }

  async checkQuota(): Promise<boolean> {
    // 暂时不实现额度检查
    return true;
  }
}
