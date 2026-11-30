'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  Download,
  Image as ImageIcon,
  X,
  FileArchive,
  Trash2,
  Droplet,
  Type,
  Settings,
  Eye,
  Loader2,
  Check,
} from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { toast } from 'sonner';

// 支持的图片格式
const SUPPORTED_FORMATS = ['image/jpeg', 'image/png', 'image/webp'];

// 水印位置选项
const POSITIONS = [
  { value: 'top-left', label: '左上角' },
  { value: 'top-center', label: '顶部居中' },
  { value: 'top-right', label: '右上角' },
  { value: 'middle-left', label: '左侧居中' },
  { value: 'middle-center', label: '正中间' },
  { value: 'middle-right', label: '右侧居中' },
  { value: 'bottom-left', label: '左下角' },
  { value: 'bottom-center', label: '底部居中' },
  { value: 'bottom-right', label: '右下角' },
  { value: 'tile', label: '平铺' },
];

// 预设颜色
const PRESET_COLORS = [
  { value: '#ffffff', label: '白色' },
  { value: '#000000', label: '黑色' },
  { value: '#ff0000', label: '红色' },
  { value: '#00ff00', label: '绿色' },
  { value: '#0000ff', label: '蓝色' },
  { value: '#ffff00', label: '黄色' },
  { value: '#ff00ff', label: '紫色' },
  { value: '#00ffff', label: '青色' },
  { value: '#808080', label: '灰色' },
];

// 图片信息类型
interface ImageInfo {
  id: string;
  file: File;
  name: string;
  preview: string;
  width: number;
  height: number;
  processedBlob?: Blob;
  status: 'pending' | 'processing' | 'done' | 'error';
}

// 水印设置类型
interface WatermarkSettings {
  type: 'text' | 'image';
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  watermarkImage: string | null;
  watermarkScale: number;
  opacity: number;
  rotation: number;
  position: string;
  offsetX: number;
  offsetY: number;
  tileSpacing: number;
}

export default function ImageWatermarkPage() {
  const [images, setImages] = useState<ImageInfo[]>([]);
  const [previewImage, setPreviewImage] = useState<ImageInfo | null>(null);
  const [previewCanvas, setPreviewCanvas] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  
  const [settings, setSettings] = useState<WatermarkSettings>({
    type: 'text',
    text: '水印文字',
    fontSize: 48,
    fontFamily: 'Arial',
    color: '#ffffff',
    watermarkImage: null,
    watermarkScale: 20,
    opacity: 50,
    rotation: 0,
    position: 'bottom-right',
    offsetX: 20,
    offsetY: 20,
    tileSpacing: 100,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const watermarkInputRef = useRef<HTMLInputElement>(null);
  const previewDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // 计算水印位置
  const calculatePosition = useCallback((
    imgWidth: number,
    imgHeight: number,
    watermarkWidth: number,
    watermarkHeight: number,
    position: string,
    offsetX: number,
    offsetY: number
  ): { x: number; y: number } => {
    let x = 0;
    let y = 0;

    switch (position) {
      case 'top-left':
        x = offsetX;
        y = offsetY;
        break;
      case 'top-center':
        x = (imgWidth - watermarkWidth) / 2;
        y = offsetY;
        break;
      case 'top-right':
        x = imgWidth - watermarkWidth - offsetX;
        y = offsetY;
        break;
      case 'middle-left':
        x = offsetX;
        y = (imgHeight - watermarkHeight) / 2;
        break;
      case 'middle-center':
        x = (imgWidth - watermarkWidth) / 2;
        y = (imgHeight - watermarkHeight) / 2;
        break;
      case 'middle-right':
        x = imgWidth - watermarkWidth - offsetX;
        y = (imgHeight - watermarkHeight) / 2;
        break;
      case 'bottom-left':
        x = offsetX;
        y = imgHeight - watermarkHeight - offsetY;
        break;
      case 'bottom-center':
        x = (imgWidth - watermarkWidth) / 2;
        y = imgHeight - watermarkHeight - offsetY;
        break;
      case 'bottom-right':
        x = imgWidth - watermarkWidth - offsetX;
        y = imgHeight - watermarkHeight - offsetY;
        break;
      default:
        x = imgWidth - watermarkWidth - offsetX;
        y = imgHeight - watermarkHeight - offsetY;
    }

    return { x, y };
  }, []);

  // 渲染预览
  const renderPreview = useCallback(async () => {
    if (!previewImage) {
      setPreviewCanvas(null);
      return;
    }

    // 检查必要条件
    if (settings.type === 'text' && !settings.text.trim()) {
      setPreviewCanvas(previewImage.preview);
      return;
    }
    if (settings.type === 'image' && !settings.watermarkImage) {
      setPreviewCanvas(previewImage.preview);
      return;
    }

    setIsPreviewLoading(true);

    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('加载图片失败'));
        img.src = previewImage.preview;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');

      if (!ctx) throw new Error('无法创建Canvas上下文');

      // 绘制原图
      ctx.drawImage(img, 0, 0);

      // 设置透明度
      ctx.globalAlpha = settings.opacity / 100;

      if (settings.type === 'text') {
        // 文字水印
        ctx.font = `${settings.fontSize}px ${settings.fontFamily}`;
        ctx.fillStyle = settings.color;
        ctx.textBaseline = 'top';

        const textWidth = ctx.measureText(settings.text).width;
        const textHeight = settings.fontSize;

        if (settings.position === 'tile') {
          const spacing = settings.tileSpacing;
          for (let y = 0; y < canvas.height + textHeight; y += textHeight + spacing) {
            for (let x = 0; x < canvas.width + textWidth; x += textWidth + spacing) {
              ctx.save();
              ctx.translate(x + textWidth / 2, y + textHeight / 2);
              ctx.rotate((settings.rotation * Math.PI) / 180);
              ctx.fillText(settings.text, -textWidth / 2, -textHeight / 2);
              ctx.restore();
            }
          }
        } else {
          const pos = calculatePosition(
            img.width, img.height, textWidth, textHeight,
            settings.position, settings.offsetX, settings.offsetY
          );
          ctx.save();
          ctx.translate(pos.x + textWidth / 2, pos.y + textHeight / 2);
          ctx.rotate((settings.rotation * Math.PI) / 180);
          ctx.fillText(settings.text, -textWidth / 2, -textHeight / 2);
          ctx.restore();
        }
      } else if (settings.watermarkImage) {
        // 图片水印
        const watermarkImg = new window.Image();
        watermarkImg.crossOrigin = 'anonymous';
        
        await new Promise<void>((resolve, reject) => {
          watermarkImg.onload = () => resolve();
          watermarkImg.onerror = () => reject(new Error('加载水印图片失败'));
          watermarkImg.src = settings.watermarkImage!;
        });

        const scale = settings.watermarkScale / 100;
        const wWidth = watermarkImg.width * scale;
        const wHeight = watermarkImg.height * scale;

        if (settings.position === 'tile') {
          const spacing = settings.tileSpacing;
          for (let y = 0; y < canvas.height; y += wHeight + spacing) {
            for (let x = 0; x < canvas.width; x += wWidth + spacing) {
              ctx.save();
              ctx.translate(x + wWidth / 2, y + wHeight / 2);
              ctx.rotate((settings.rotation * Math.PI) / 180);
              ctx.drawImage(watermarkImg, -wWidth / 2, -wHeight / 2, wWidth, wHeight);
              ctx.restore();
            }
          }
        } else {
          const pos = calculatePosition(
            img.width, img.height, wWidth, wHeight,
            settings.position, settings.offsetX, settings.offsetY
          );
          ctx.save();
          ctx.translate(pos.x + wWidth / 2, pos.y + wHeight / 2);
          ctx.rotate((settings.rotation * Math.PI) / 180);
          ctx.drawImage(watermarkImg, -wWidth / 2, -wHeight / 2, wWidth, wHeight);
          ctx.restore();
        }
      }

      setPreviewCanvas(canvas.toDataURL('image/png'));
    } catch (error) {
      console.error('预览渲染失败:', error);
      setPreviewCanvas(previewImage.preview);
    } finally {
      setIsPreviewLoading(false);
    }
  }, [previewImage, settings, calculatePosition]);

  // 防抖渲染预览
  useEffect(() => {
    if (previewDebounceRef.current) {
      clearTimeout(previewDebounceRef.current);
    }
    
    previewDebounceRef.current = setTimeout(() => {
      renderPreview();
    }, 100);

    return () => {
      if (previewDebounceRef.current) {
        clearTimeout(previewDebounceRef.current);
      }
    };
  }, [renderPreview]);

  // 处理文件上传
  const handleFileUpload = useCallback((files: FileList | null) => {
    if (!files) return;

    Array.from(files).forEach((file) => {
      if (!SUPPORTED_FORMATS.includes(file.type)) {
        toast.error(`不支持的文件格式: ${file.name}`);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new window.Image();
        img.onload = () => {
          const imageInfo: ImageInfo = {
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            file,
            name: file.name,
            preview: e.target?.result as string,
            width: img.width,
            height: img.height,
            status: 'pending',
          };
          setImages((prev) => {
            const newImages = [...prev, imageInfo];
            // 如果是第一张图片，自动设为预览图
            if (newImages.length === 1) {
              setPreviewImage(imageInfo);
            }
            return newImages;
          });
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  }, []);

  // 处理水印图片上传
  const handleWatermarkImageUpload = useCallback((files: FileList | null) => {
    if (!files || !files[0]) return;

    const file = files[0];
    if (!SUPPORTED_FORMATS.includes(file.type)) {
      toast.error('不支持的水印图片格式');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setSettings((prev) => ({
        ...prev,
        watermarkImage: e.target?.result as string,
      }));
    };
    reader.readAsDataURL(file);
  }, []);

  // 删除图片
  const handleRemoveImage = (id: string) => {
    setImages((prev) => {
      const newImages = prev.filter((img) => img.id !== id);
      if (previewImage?.id === id) {
        setPreviewImage(newImages[0] || null);
      }
      return newImages;
    });
  };

  // 清空所有
  const handleClearAll = () => {
    setImages([]);
    setPreviewImage(null);
    setPreviewCanvas(null);
  };

  // 添加水印到单个图片
  const addWatermark = async (imageInfo: ImageInfo): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          reject(new Error('无法创建Canvas上下文'));
          return;
        }

        ctx.drawImage(img, 0, 0);
        ctx.globalAlpha = settings.opacity / 100;

        if (settings.type === 'text') {
          ctx.font = `${settings.fontSize}px ${settings.fontFamily}`;
          ctx.fillStyle = settings.color;
          ctx.textBaseline = 'top';

          const textWidth = ctx.measureText(settings.text).width;
          const textHeight = settings.fontSize;

          if (settings.position === 'tile') {
            const spacing = settings.tileSpacing;
            for (let y = 0; y < canvas.height + textHeight; y += textHeight + spacing) {
              for (let x = 0; x < canvas.width + textWidth; x += textWidth + spacing) {
                ctx.save();
                ctx.translate(x + textWidth / 2, y + textHeight / 2);
                ctx.rotate((settings.rotation * Math.PI) / 180);
                ctx.fillText(settings.text, -textWidth / 2, -textHeight / 2);
                ctx.restore();
              }
            }
          } else {
            const pos = calculatePosition(
              img.width, img.height, textWidth, textHeight,
              settings.position, settings.offsetX, settings.offsetY
            );
            ctx.save();
            ctx.translate(pos.x + textWidth / 2, pos.y + textHeight / 2);
            ctx.rotate((settings.rotation * Math.PI) / 180);
            ctx.fillText(settings.text, -textWidth / 2, -textHeight / 2);
            ctx.restore();
          }

          ctx.globalAlpha = 1;
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('生成图片失败'));
          }, 'image/png');
        } else if (settings.watermarkImage) {
          const watermarkImg = new window.Image();
          watermarkImg.onload = () => {
            const scale = settings.watermarkScale / 100;
            const wWidth = watermarkImg.width * scale;
            const wHeight = watermarkImg.height * scale;

            if (settings.position === 'tile') {
              const spacing = settings.tileSpacing;
              for (let y = 0; y < canvas.height; y += wHeight + spacing) {
                for (let x = 0; x < canvas.width; x += wWidth + spacing) {
                  ctx.save();
                  ctx.translate(x + wWidth / 2, y + wHeight / 2);
                  ctx.rotate((settings.rotation * Math.PI) / 180);
                  ctx.drawImage(watermarkImg, -wWidth / 2, -wHeight / 2, wWidth, wHeight);
                  ctx.restore();
                }
              }
            } else {
              const pos = calculatePosition(
                img.width, img.height, wWidth, wHeight,
                settings.position, settings.offsetX, settings.offsetY
              );
              ctx.save();
              ctx.translate(pos.x + wWidth / 2, pos.y + wHeight / 2);
              ctx.rotate((settings.rotation * Math.PI) / 180);
              ctx.drawImage(watermarkImg, -wWidth / 2, -wHeight / 2, wWidth, wHeight);
              ctx.restore();
            }

            ctx.globalAlpha = 1;
            canvas.toBlob((blob) => {
              if (blob) resolve(blob);
              else reject(new Error('生成图片失败'));
            }, 'image/png');
          };
          watermarkImg.onerror = () => reject(new Error('加载水印图片失败'));
          watermarkImg.src = settings.watermarkImage;
        } else {
          reject(new Error('请上传水印图片'));
        }
      };
      img.onerror = () => reject(new Error('加载图片失败'));
      img.src = imageInfo.preview;
    });
  };

  // 处理单张图片
  const handleProcessOne = async (imageInfo: ImageInfo) => {
    setImages((prev) =>
      prev.map((img) => (img.id === imageInfo.id ? { ...img, status: 'processing' } : img))
    );

    try {
      const blob = await addWatermark(imageInfo);
      setImages((prev) =>
        prev.map((img) =>
          img.id === imageInfo.id ? { ...img, processedBlob: blob, status: 'done' } : img
        )
      );
      toast.success(`${imageInfo.name} 处理完成`);
    } catch (error) {
      setImages((prev) =>
        prev.map((img) => (img.id === imageInfo.id ? { ...img, status: 'error' } : img))
      );
      toast.error(`处理失败: ${imageInfo.name}`);
    }
  };

  // 批量处理
  const handleProcessAll = async () => {
    const pendingImages = images.filter((img) => img.status === 'pending');
    for (const imageInfo of pendingImages) {
      await handleProcessOne(imageInfo);
    }
  };

  // 下载单张
  const handleDownloadOne = (imageInfo: ImageInfo) => {
    if (!imageInfo.processedBlob) return;
    const fileName = imageInfo.name.replace(/\.[^.]+$/, '_watermark.png');
    saveAs(imageInfo.processedBlob, fileName);
  };

  // 批量下载ZIP
  const handleDownloadAll = async () => {
    const processedImages = images.filter((img) => img.status === 'done' && img.processedBlob);
    if (processedImages.length === 0) {
      toast.error('没有已处理的图片');
      return;
    }

    const zip = new JSZip();
    for (const imageInfo of processedImages) {
      if (imageInfo.processedBlob) {
        const fileName = imageInfo.name.replace(/\.[^.]+$/, '_watermark.png');
        zip.file(fileName, imageInfo.processedBlob);
      }
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    saveAs(zipBlob, `watermark_images_${Date.now()}.zip`);
    toast.success('打包下载完成');
  };

  // 下载预览图
  const handleDownloadPreview = async () => {
    if (!previewCanvas || !previewImage) return;
    
    const response = await fetch(previewCanvas);
    const blob = await response.blob();
    const fileName = previewImage.name.replace(/\.[^.]+$/, '_watermark.png');
    saveAs(blob, fileName);
  };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Droplet} title="图片加水印" />

      <main className="container px-4 py-6">
        <div className="grid lg:grid-cols-4 gap-6">
          {/* 左侧：设置区域 */}
          <div className="lg:col-span-1 space-y-6">
            {/* 水印类型 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">水印类型</CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs
                  value={settings.type}
                  onValueChange={(v) =>
                    setSettings((prev) => ({ ...prev, type: v as 'text' | 'image' }))
                  }
                >
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="text" className="flex items-center gap-1">
                      <Type className="h-4 w-4" />
                      文字
                    </TabsTrigger>
                    <TabsTrigger value="image" className="flex items-center gap-1">
                      <ImageIcon className="h-4 w-4" />
                      图片
                    </TabsTrigger>
                  </TabsList>

                  {/* 文字水印设置 */}
                  <TabsContent value="text" className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label>水印文字</Label>
                      <Input
                        value={settings.text}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, text: e.target.value }))
                        }
                        placeholder="输入水印文字"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>字体大小: {settings.fontSize}px</Label>
                      <Slider
                        value={[settings.fontSize]}
                        onValueChange={([v]) =>
                          setSettings((prev) => ({ ...prev, fontSize: v }))
                        }
                        min={12}
                        max={200}
                        step={1}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>字体</Label>
                      <Select
                        value={settings.fontFamily}
                        onValueChange={(v) =>
                          setSettings((prev) => ({ ...prev, fontFamily: v }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Arial">Arial</SelectItem>
                          <SelectItem value="Microsoft YaHei">微软雅黑</SelectItem>
                          <SelectItem value="SimHei">黑体</SelectItem>
                          <SelectItem value="SimSun">宋体</SelectItem>
                          <SelectItem value="KaiTi">楷体</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>颜色</Label>
                      <div className="flex flex-wrap gap-2">
                        {PRESET_COLORS.map((color) => (
                          <button
                            key={color.value}
                            className={`w-7 h-7 rounded border-2 ${
                              settings.color === color.value
                                ? 'border-primary'
                                : 'border-transparent'
                            }`}
                            style={{ backgroundColor: color.value }}
                            onClick={() =>
                              setSettings((prev) => ({ ...prev, color: color.value }))
                            }
                            title={color.label}
                          />
                        ))}
                        <input
                          type="color"
                          value={settings.color}
                          onChange={(e) =>
                            setSettings((prev) => ({ ...prev, color: e.target.value }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  </TabsContent>

                  {/* 图片水印设置 */}
                  <TabsContent value="image" className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label>水印图片</Label>
                      <input
                        ref={watermarkInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleWatermarkImageUpload(e.target.files)}
                      />
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => watermarkInputRef.current?.click()}
                      >
                        <Upload className="mr-2 h-4 w-4" />
                        上传水印图片
                      </Button>
                      {settings.watermarkImage && (
                        <div className="relative mt-2">
                          <img
                            src={settings.watermarkImage}
                            alt="水印预览"
                            className="max-h-20 mx-auto rounded border"
                          />
                          <Button
                            variant="destructive"
                            size="sm"
                            className="absolute -top-2 -right-2 h-5 w-5 p-0"
                            onClick={() =>
                              setSettings((prev) => ({ ...prev, watermarkImage: null }))
                            }
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>缩放比例: {settings.watermarkScale}%</Label>
                      <Slider
                        value={[settings.watermarkScale]}
                        onValueChange={([v]) =>
                          setSettings((prev) => ({ ...prev, watermarkScale: v }))
                        }
                        min={5}
                        max={100}
                        step={1}
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* 通用设置 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  通用设置
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>透明度: {settings.opacity}%</Label>
                  <Slider
                    value={[settings.opacity]}
                    onValueChange={([v]) =>
                      setSettings((prev) => ({ ...prev, opacity: v }))
                    }
                    min={0}
                    max={100}
                    step={1}
                  />
                </div>
                <div className="space-y-2">
                  <Label>旋转角度: {settings.rotation}°</Label>
                  <Slider
                    value={[settings.rotation]}
                    onValueChange={([v]) =>
                      setSettings((prev) => ({ ...prev, rotation: v }))
                    }
                    min={-180}
                    max={180}
                    step={1}
                  />
                </div>
                <div className="space-y-2">
                  <Label>位置</Label>
                  <Select
                    value={settings.position}
                    onValueChange={(v) =>
                      setSettings((prev) => ({ ...prev, position: v }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {POSITIONS.map((pos) => (
                        <SelectItem key={pos.value} value={pos.value}>
                          {pos.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {settings.position === 'tile' ? (
                  <div className="space-y-2">
                    <Label>平铺间距: {settings.tileSpacing}px</Label>
                    <Slider
                      value={[settings.tileSpacing]}
                      onValueChange={([v]) =>
                        setSettings((prev) => ({ ...prev, tileSpacing: v }))
                      }
                      min={20}
                      max={300}
                      step={10}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>X偏移: {settings.offsetX}px</Label>
                      <Slider
                        value={[settings.offsetX]}
                        onValueChange={([v]) =>
                          setSettings((prev) => ({ ...prev, offsetX: v }))
                        }
                        min={0}
                        max={200}
                        step={1}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Y偏移: {settings.offsetY}px</Label>
                      <Slider
                        value={[settings.offsetY]}
                        onValueChange={([v]) =>
                          setSettings((prev) => ({ ...prev, offsetY: v }))
                        }
                        min={0}
                        max={200}
                        step={1}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 右侧：预览和图片列表 */}
          <div className="lg:col-span-3 space-y-6">
            {/* 实时预览区域 */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Eye className="h-4 w-4" />
                    实时预览
                  </CardTitle>
                  {previewImage && (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{previewImage.width} × {previewImage.height}</Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleDownloadPreview}
                        disabled={!previewCanvas}
                      >
                        <Download className="mr-1 h-3 w-3" />
                        下载预览图
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {!previewImage ? (
                  <div
                    className="border-2 border-dashed rounded-lg p-12 text-center cursor-pointer hover:border-primary transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-lg font-medium">上传图片开始预览</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      支持 JPG、PNG、WebP 格式
                    </p>
                  </div>
                ) : (
                  <div className="relative">
                    <div className="relative rounded-lg overflow-hidden bg-muted/50 flex items-center justify-center">
                      {isPreviewLoading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 z-10">
                          <Loader2 className="h-8 w-8 animate-spin text-white" />
                        </div>
                      )}
                      <img
                        src={previewCanvas || previewImage.preview}
                        alt="预览"
                        className="max-w-full max-h-[500px] mx-auto"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      调整左侧参数，水印效果实时更新
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 上传区域 */}
            <Card>
              <CardContent className="pt-6">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />
                <div
                  className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileUpload(e.dataTransfer.files);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                >
                  <Upload className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
                  <p className="font-medium">点击或拖拽上传图片</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    支持 JPG、PNG、WebP 格式，可批量上传
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* 操作按钮 */}
            {images.length > 0 && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={handleProcessAll}>
                      <Eye className="mr-2 h-4 w-4" />
                      批量处理
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleDownloadAll}
                      disabled={images.filter((img) => img.status === 'done').length === 0}
                    >
                      <FileArchive className="mr-2 h-4 w-4" />
                      打包下载 ({images.filter((img) => img.status === 'done').length})
                    </Button>
                    <Button variant="outline" onClick={handleClearAll}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      清空全部
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 图片列表 */}
            {images.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    图片列表 ({images.length}) - 点击选择预览
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                    {images.map((imageInfo) => (
                      <div
                        key={imageInfo.id}
                        className={`relative group rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                          previewImage?.id === imageInfo.id
                            ? 'border-primary ring-2 ring-primary/30'
                            : 'border-transparent hover:border-muted-foreground/30'
                        }`}
                        onClick={() => setPreviewImage(imageInfo)}
                      >
                        <img
                          src={imageInfo.preview}
                          alt={imageInfo.name}
                          className="w-full aspect-square object-cover"
                        />
                        {/* 选中标记 */}
                        {previewImage?.id === imageInfo.id && (
                          <div className="absolute top-1 right-1 bg-primary rounded-full p-0.5">
                            <Check className="h-3 w-3 text-primary-foreground" />
                          </div>
                        )}
                        {/* 状态标记 */}
                        {imageInfo.status !== 'pending' && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                            {imageInfo.status === 'processing' ? (
                              <Loader2 className="h-5 w-5 animate-spin text-white" />
                            ) : imageInfo.status === 'done' ? (
                              <Badge className="bg-green-500 text-xs py-0">完成</Badge>
                            ) : (
                              <Badge variant="destructive" className="text-xs py-0">失败</Badge>
                            )}
                          </div>
                        )}
                        {/* 操作按钮 */}
                        <div className="absolute inset-x-0 bottom-0 p-1.5 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="flex justify-center gap-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              className="h-6 px-2 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleProcessOne(imageInfo);
                              }}
                              disabled={imageInfo.status === 'processing'}
                            >
                              处理
                            </Button>
                            {imageInfo.status === 'done' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="h-6 w-6 p-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDownloadOne(imageInfo);
                                }}
                              >
                                <Download className="h-3 w-3" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-6 w-6 p-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveImage(imageInfo.id);
                              }}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 使用说明 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">使用说明</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground space-y-2">
                <ol className="list-decimal list-inside space-y-1">
                  <li>上传需要添加水印的图片（支持批量上传）</li>
                  <li><strong>选择水印类型并调整参数，右侧实时预览效果</strong></li>
                  <li>点击图片列表中的图片切换预览</li>
                  <li>满意后点击"处理"按钮生成带水印的图片</li>
                  <li>单张下载或打包下载所有处理后的图片</li>
                </ol>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
