'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ToolHeader } from '@/components/tool-header';
import { Wand2, Download, RefreshCw, Upload, Sparkles, Star, Info, CheckCircle2, AlertCircle, Lightbulb, Plus, X } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

interface OutfitChangeResult {
  success: boolean;
  imageUrl: string;
  error?: string;
}

interface GuideData {
  title: string;
  banner: {
    title: string;
    description: string;
    buttonText: string;
    buttonLink: string;
  };
  features: Array<{
    title: string;
    description: string;
  }>;
  steps: string[];
  tips: Array<{
    title: string;
    content: string;
  }>;
  notices: string[];
  examples: {
    title: string;
    images: Array<{
      url: string;
      alt: string;
    }>;
  };
}

export default function OutfitChangePage() {
  const [clothingImages, setClothingImages] = useState<string[]>([]);
  const [clothingFiles, setClothingFiles] = useState<File[]>([]);
  const [modelImage, setModelImage] = useState<string>('');
  const [modelFile, setModelFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [result, setResult] = useState<OutfitChangeResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [guide, setGuide] = useState<GuideData | null>(null);
  const clothingInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);

  // 加载说明内容
  useEffect(() => {
    fetch('/api/outfit-change-guide')
      .then(res => res.json())
      .then(data => setGuide(data))
      .catch(err => console.error('Failed to load guide:', err));
  }, []);

  // 处理文件上传
  const handleFileUpload = useCallback((file: File, type: 'clothing' | 'model') => {
    if (!file.type.startsWith('image/')) {
      alert('请上传图片文件');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('图片大小不能超过10MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;

      if (type === 'clothing') {
        setClothingImages(prev => [...prev, dataUrl]);
        setClothingFiles(prev => [...prev, file]);
      } else {
        setModelImage(dataUrl);
        setModelFile(file);
      }
      setResult(null);
    };
    reader.readAsDataURL(file);
  }, []);

  // 处理衣物图选择（支持多选）
  const handleClothingSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // 限制最多3张
    if (clothingImages.length + files.length > 3) {
      alert('最多只能上传3张衣服图片');
      return;
    }

    files.forEach(file => handleFileUpload(file, 'clothing'));
  };

  // 处理模特图选择
  const handleModelSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file, 'model');
    }
  };

  // 删除衣服图片
  const handleRemoveClothing = (index: number) => {
    setClothingImages(prev => prev.filter((_, i) => i !== index));
    setClothingFiles(prev => prev.filter((_, i) => i !== index));
  };

  // 处理拖拽上传
  const handleDrop = (e: React.DragEvent, type: 'clothing' | 'model') => {
    e.preventDefault();
    e.stopPropagation();
    const files = Array.from(e.dataTransfer.files);

    if (type === 'clothing') {
      // 限制最多3张
      if (clothingImages.length + files.length > 3) {
        alert('最多只能上传3张衣服图片');
        return;
      }
      files.forEach(file => handleFileUpload(file, 'clothing'));
    } else if (files.length > 0) {
      handleFileUpload(files[0], 'model');
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleClothingDrop = (e: React.DragEvent) => handleDrop(e, 'clothing');
  const handleModelDrop = (e: React.DragEvent) => handleDrop(e, 'model');

  // 执行换装
  const handleOutfitChange = async () => {
    if (!modelImage) {
      alert('请先上传模特图片');
      return;
    }

    if (clothingImages.length === 0 && !description.trim()) {
      alert('请上传衣服图片或输入换装描述');
      return;
    }

    setIsProcessing(true);
    setResult(null);

    try {
      const response = await fetch('/api/vectorengine/outfit-change', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          modelImage,
          clothingImages,
          description,
          options: {
            imageSize: '1K',
          },
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setResult({
          success: true,
          imageUrl: data.imageUrl,
        });
      } else {
        setResult({
          success: false,
          imageUrl: '',
          error: data.error || '换装失败，请重试',
        });
      }
    } catch (error) {
      console.error('Outfit change error:', error);
      setResult({
        success: false,
        imageUrl: '',
        error: '网络错误，请稍后重试',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // 下载图片
  const handleDownload = () => {
    if (result?.imageUrl) {
      const link = document.createElement('a');
      link.href = `data:image/jpeg;base64,${result.imageUrl}`;
      link.download = `outfit-change-${Date.now()}.jpg`;
      link.click();
    }
  };

  // 重置
  const handleReset = () => {
    setClothingImages([]);
    setClothingFiles([]);
    setModelImage('');
    setModelFile(null);
    setDescription('');
    setResult(null);
    if (clothingInputRef.current) {
      clothingInputRef.current.value = '';
    }
    if (modelInputRef.current) {
      modelInputRef.current.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Wand2} title="AI 模特换装" />

      <main className="container mx-auto px-[5%] py-6">
        {/* 右侧横幅 */}
        {guide?.banner && (
          <Card className="mb-6 bg-gradient-to-r from-blue-600 to-blue-700 text-white border-0">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Wand2 className="h-6 w-6" />
                    <h3 className="text-xl font-bold">{guide.banner.title}</h3>
                  </div>
                  <p className="text-blue-100 mt-1 text-sm">{guide.banner.description}</p>
                </div>
                <Button variant="secondary" size="sm" className="bg-white text-blue-600 hover:bg-blue-50">
                  {guide.banner.buttonText}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* 左侧：工具操作区 */}
          <div className="space-y-6">
            {/* 衣物图片上传 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  <span>衣物图片 *（最多3张）</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {clothingImages.length < 3 && (
                  <div
                    className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors mb-4"
                    onClick={() => clothingInputRef.current?.click()}
                    onDrop={handleClothingDrop}
                    onDragOver={handleDragOver}
                  >
                    <Plus className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm font-medium mb-1">点击或拖拽上传</p>
                    <p className="text-xs text-muted-foreground">
                      还可上传 {3 - clothingImages.length} 张
                    </p>
                  </div>
                )}

                {/* 缩略图列表 */}
                {clothingImages.length > 0 && (
                  <div className="grid grid-cols-3 gap-3">
                    {clothingImages.map((img, index) => (
                      <div key={index} className="relative group aspect-square">
                        <img
                          src={img}
                          alt={`衣物${index + 1}`}
                          className="w-full h-full object-cover border rounded-lg"
                        />
                        <Button
                          variant="destructive"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => handleRemoveClothing(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                        <div className="absolute bottom-1 left-1 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded">
                          {index + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  ref={clothingInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleClothingSelect}
                />
              </CardContent>
            </Card>

            {/* 模特图片上传 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  <span>模特图片 *</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!modelImage ? (
                  <div
                    className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                    onClick={() => modelInputRef.current?.click()}
                    onDrop={handleModelDrop}
                    onDragOver={handleDragOver}
                  >
                    <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm font-medium mb-1">点击或拖拽上传</p>
                    <p className="text-xs text-muted-foreground">
                      支持 JPG、PNG、WEBP 等格式
                    </p>
                  </div>
                ) : (
                  <div className="relative rounded-lg overflow-hidden border">
                    <img
                      src={modelImage}
                      alt="模特图片"
                      className="w-full max-h-[400px] object-contain bg-muted/10"
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8"
                      onClick={() => {
                        setModelImage('');
                        setModelFile(null);
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                <input
                  ref={modelInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleModelSelect}
                />
              </CardContent>
            </Card>

            {/* 换装描述（可选） */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="h-5 w-5" />
                  <span>换装描述（可选）</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder="例如：换成休闲风格、正式场合等（不上传衣服图片时可使用此选项）"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-[100px]"
                />
                <div className="flex gap-2">
                  <Button
                    onClick={handleOutfitChange}
                    disabled={isProcessing || (clothingImages.length === 0 && !description.trim())}
                    className="flex-1"
                    size="lg"
                  >
                    <Sparkles className="h-5 w-5 mr-2" />
                    {isProcessing ? '换装中...' : '立即生成'}
                  </Button>
                  <Button variant="outline" onClick={handleReset} size="lg">
                    <RefreshCw className="h-4 w-4 mr-2" />
                    重置
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 换装结果 */}
            {result && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="h-5 w-5" />
                    <span>换装结果</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {result.success && result.imageUrl && (
                    <div className="space-y-4">
                      <div className="border rounded-lg overflow-hidden">
                        <img
                          src={`data:image/jpeg;base64,${result.imageUrl}`}
                          alt="换装结果"
                          className="w-full h-auto"
                        />
                      </div>
                      <Button onClick={handleDownload} className="w-full" size="lg">
                        <Download className="h-5 w-5 mr-2" />
                        下载图片
                      </Button>
                    </div>
                  )}

                  {!result.success && (
                    <div className="border border-destructive rounded-lg bg-destructive/10 p-6 text-center">
                      <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-3" />
                      <p className="text-sm text-destructive font-medium">
                        换装失败
                      </p>
                      <p className="text-xs text-destructive/80 mt-2">
                        {result.error}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={handleOutfitChange}
                      >
                        重试
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* 版权声明 */}
            <div className="text-center text-xs text-muted-foreground">
              <p>使用 AI 功能表示您已了解 版权免责声明</p>
            </div>
          </div>

          {/* 右侧：教程指引区 */}
          <div>
            {guide && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lightbulb className="h-5 w-5" />
                    <span>使用指南</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* 新版本特点 */}
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <Star className="h-4 w-4 text-yellow-500" />
                      新版本特点
                    </h4>
                    <div className="space-y-2">
                      {guide.features.map((feature, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">{feature.title}</p>
                            <p className="text-xs text-muted-foreground">{feature.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 基本操作 */}
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <Wand2 className="h-4 w-4 text-blue-500" />
                      基本操作
                    </h4>
                    <div className="space-y-2">
                      {guide.steps.map((step, index) => (
                        <div key={index} className="flex items-start gap-3">
                          <Badge variant="outline" className="mt-0.5">{index + 1}</Badge>
                          <p className="text-sm">{step}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 使用技巧 */}
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <Star className="h-4 w-4 text-purple-500" />
                      使用技巧
                    </h4>
                    <div className="space-y-2">
                      {guide.tips.map((tip, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-blue-500 flex-shrink-0 mt-0.5" />
                          <p className="text-sm">
                            <span className="font-medium">{tip.title}：</span>
                            {tip.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 注意事项 */}
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-orange-500" />
                      注意事项
                    </h4>
                    <div className="space-y-2">
                      {guide.notices.map((notice, index) => (
                        <div key={index} className="bg-muted/50 rounded-lg p-3">
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {notice}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 效果示例 */}
                  {guide.examples && (
                    <div>
                      <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <Star className="h-4 w-4 text-pink-500" />
                        {guide.examples.title}
                      </h4>
                      <div className="grid grid-cols-2 gap-3">
                        {guide.examples.images.map((example, index) => (
                          <div key={index} className="aspect-[3/4] bg-muted rounded-lg flex items-center justify-center">
                            <p className="text-xs text-muted-foreground">{example.alt}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
