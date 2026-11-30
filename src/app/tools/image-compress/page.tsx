'use client';

import { useState, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  Download,
  Image as ImageIcon,
  X,
  FileArchive,
  Trash2,
  Settings,
  Zap,
} from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// 标准分辨率定义（16:9）
const RESOLUTIONS = {
  original: { label: '保持原分辨率', width: 0, height: 0 },
  '4K': { label: '4K (3840×2160)', width: 3840, height: 2160 },
  '2K': { label: '2K (2560×1440)', width: 2560, height: 1440 },
  '1080P': { label: '1080P (1920×1080)', width: 1920, height: 1080 },
  '720P': { label: '720P (1280×720)', width: 1280, height: 720 },
  '480P': { label: '480P (854×480)', width: 854, height: 480 },
} as const;

// 大小阈值选项
const SIZE_THRESHOLDS = [
  { label: '1 MB', value: 1 * 1024 * 1024 },
  { label: '2 MB', value: 2 * 1024 * 1024 },
  { label: '5 MB', value: 5 * 1024 * 1024 },
  { label: '自定义', value: 'custom' },
];

// 支持的图片格式
const SUPPORTED_FORMATS = ['image/jpeg', 'image/png', 'image/webp'];
const MIN_FILE_SIZE = 100 * 1024; // 100KB

// 图片信息类型
interface ImageInfo {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  compressedSize?: number;
  status: 'pending' | 'processing' | 'done' | 'skipped' | 'error';
  message?: string;
  blob?: Blob;
}

// 压缩结果类型
interface CompressResult {
  totalOriginal: number;
  totalCompressed: number;
  zipSize: number;
  processedCount: number;
  skippedCount: number;
}

export default function ImageCompressPage() {
  // 状态管理
  const [images, setImages] = useState<ImageInfo[]>([]);
  const [resolution, setResolution] = useState<string>('original');
  const [compressMode, setCompressMode] = useState<'size' | 'quality'>('quality');
  const [sizeThreshold, setSizeThreshold] = useState<number>(1 * 1024 * 1024);
  const [customSize, setCustomSize] = useState<number>(2);
  const [quality, setQuality] = useState<number>(80);
  const [progress, setProgress] = useState<number>(0);
  const [currentFile, setCurrentFile] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<CompressResult | null>(null);
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 处理文件上传
  const handleFileUpload = useCallback((files: FileList | null) => {
    if (!files) return;

    const validFiles: ImageInfo[] = [];
    const fileArray = Array.from(files);

    // 递归处理文件夹
    const processEntries = (entries: FileSystemEntry[]): void => {
      entries.forEach((entry) => {
        if (entry.isFile) {
          (entry as FileSystemFileEntry).file((file) => {
            if (
              SUPPORTED_FORMATS.includes(file.type) &&
              file.size >= MIN_FILE_SIZE
            ) {
              validFiles.push({
                id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                file,
                name: file.name,
                originalSize: file.size,
                status: 'pending',
              });
              setImages((prev) => [...prev, ...validFiles]);
            }
          });
        } else if (entry.isDirectory) {
          const reader = (entry as FileSystemDirectoryEntry).createReader();
          reader.readEntries(processEntries);
        }
      });
    };

    // 处理拖拽的文件
    if (fileArray.length > 0 && 'webkitRelativePath' in fileArray[0]) {
      // 文件夹上传
      fileArray.forEach((file) => {
        if (
          SUPPORTED_FORMATS.includes(file.type) &&
          file.size >= MIN_FILE_SIZE
        ) {
          validFiles.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            file,
            name: file.webkitRelativePath || file.name,
            originalSize: file.size,
            status: 'pending',
          });
        }
      });
      setImages((prev) => [...prev, ...validFiles]);
    } else {
      // 普通文件上传
      fileArray.forEach((file) => {
        if (
          SUPPORTED_FORMATS.includes(file.type) &&
          file.size >= MIN_FILE_SIZE
        ) {
          validFiles.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            file,
            name: file.name,
            originalSize: file.size,
            status: 'pending',
          });
        }
      });
      setImages((prev) => [...prev, ...validFiles]);
    }
  }, []);

  // 删除图片
  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  // 清空所有
  const clearAll = () => {
    setImages([]);
    setResult(null);
    setZipBlob(null);
    setProgress(0);
  };

  // 等比例缩放计算
  const calculateDimensions = (
    originalWidth: number,
    originalHeight: number,
    maxWidth: number,
    maxHeight: number
  ): { width: number; height: number } => {
    if (maxWidth === 0 || maxHeight === 0) {
      return { width: originalWidth, height: originalHeight };
    }

    // 检查是否需要缩放
    if (originalWidth <= maxWidth && originalHeight <= maxHeight) {
      return { width: originalWidth, height: originalHeight };
    }

    // 计算缩放比例，保持宽高比
    const widthRatio = maxWidth / originalWidth;
    const heightRatio = maxHeight / originalHeight;
    const ratio = Math.min(widthRatio, heightRatio);

    return {
      width: Math.round(originalWidth * ratio),
      height: Math.round(originalHeight * ratio),
    };
  };

  // 压缩单张图片
  const compressImage = async (
    imageInfo: ImageInfo
  ): Promise<{ blob: Blob; size: number } | null> => {
    return new Promise((resolve) => {
      const img = new window.Image();
      const url = URL.createObjectURL(imageInfo.file);

      img.onload = async () => {
        try {
          const resConfig =
            RESOLUTIONS[resolution as keyof typeof RESOLUTIONS];
          const { width: newWidth, height: newHeight } = calculateDimensions(
            img.width,
            img.height,
            resConfig.width,
            resConfig.height
          );

          // 创建 canvas
          const canvas = document.createElement('canvas');
          canvas.width = newWidth;
          canvas.height = newHeight;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            resolve(null);
            return;
          }

          // 绘制图片
          ctx.drawImage(img, 0, 0, newWidth, newHeight);

          // 确定输出格式
          const outputType = imageInfo.file.type || 'image/jpeg';

          if (compressMode === 'quality') {
            // 按画质压缩
            canvas.toBlob(
              (blob) => {
                URL.revokeObjectURL(url);
                if (blob) {
                  resolve({ blob, size: blob.size });
                } else {
                  resolve(null);
                }
              },
              outputType,
              quality / 100
            );
          } else {
            // 按大小压缩 - 二分法调整画质
            const targetSize =
              sizeThreshold === 0
                ? 1 * 1024 * 1024
                : typeof sizeThreshold === 'number'
                  ? sizeThreshold
                  : customSize * 1024 * 1024;

            let minQuality = 0;
            let maxQuality = 1;
            let bestBlob: Blob | null = null;
            let iterations = 0;
            const maxIterations = 10;

            const tryCompress = (q: number): Promise<Blob | null> => {
              return new Promise((res) => {
                canvas.toBlob(
                  (blob) => res(blob),
                  outputType,
                  q
                );
              });
            };

            while (iterations < maxIterations) {
              const midQuality = (minQuality + maxQuality) / 2;
              const blob = await tryCompress(midQuality);

              if (blob) {
                if (blob.size <= targetSize) {
                  bestBlob = blob;
                  maxQuality = midQuality;
                } else {
                  minQuality = midQuality;
                }
              }
              iterations++;
            }

            // 如果仍然超过目标大小，尝试降低分辨率
            if (!bestBlob || bestBlob.size > targetSize) {
              const scale = Math.sqrt(targetSize / (bestBlob?.size || targetSize));
              const scaledWidth = Math.round(newWidth * scale * 0.9);
              const scaledHeight = Math.round(newHeight * scale * 0.9);

              canvas.width = scaledWidth;
              canvas.height = scaledHeight;
              ctx.drawImage(img, 0, 0, scaledWidth, scaledHeight);

              bestBlob = await tryCompress(0.8);
            }

            URL.revokeObjectURL(url);
            if (bestBlob) {
              resolve({ blob: bestBlob, size: bestBlob.size });
            } else {
              resolve(null);
            }
          }
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };

      img.src = url;
    });
  };

  // 执行压缩
  const startCompress = async () => {
    if (images.length === 0) return;

    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setZipBlob(null);

    let processedCount = 0;
    let skippedCount = 0;
    let totalOriginal = 0;
    let totalCompressed = 0;
    const compressedImages: { name: string; blob: Blob }[] = [];

    for (let i = 0; i < images.length; i++) {
      const imgInfo = images[i];
      setCurrentFile(imgInfo.name);
      setProgress(Math.round((i / images.length) * 100));

      // 更新状态为处理中
      setImages((prev) =>
        prev.map((img) =>
          img.id === imgInfo.id ? { ...img, status: 'processing' } : img
        )
      );

      try {
        const result = await compressImage(imgInfo);

        if (result) {
          totalOriginal += imgInfo.originalSize;
          totalCompressed += result.size;
          compressedImages.push({ name: imgInfo.name, blob: result.blob });

          setImages((prev) =>
            prev.map((img) =>
              img.id === imgInfo.id
                ? {
                    ...img,
                    status: 'done',
                    compressedSize: result.size,
                    blob: result.blob,
                  }
                : img
            )
          );
          processedCount++;
        } else {
          setImages((prev) =>
            prev.map((img) =>
              img.id === imgInfo.id
                ? { ...img, status: 'error', message: '压缩失败' }
                : img
            )
          );
          skippedCount++;
        }
      } catch {
        setImages((prev) =>
          prev.map((img) =>
            img.id === imgInfo.id
              ? { ...img, status: 'error', message: '处理出错' }
              : img
          )
        );
        skippedCount++;
      }
    }

    // 创建 ZIP 文件
    if (compressedImages.length > 0) {
      const zip = new JSZip();
      compressedImages.forEach(({ name, blob }) => {
        zip.file(name, blob);
      });

      const zipContent = await zip.generateAsync({ type: 'blob' });
      setZipBlob(zipContent);

      const now = new Date();
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

      setResult({
        totalOriginal,
        totalCompressed,
        zipSize: zipContent.size,
        processedCount,
        skippedCount,
      });
    }

    setProgress(100);
    setIsProcessing(false);
    setCurrentFile('');
  };

  // 下载 ZIP
  const downloadZip = () => {
    if (!zipBlob) return;

    const now = new Date();
    const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    saveAs(zipBlob, `压缩图片_${dateStr}.zip`);
  };

  // 格式化文件大小
  const formatSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  // 计算压缩率
  const calcCompressRate = (original: number, compressed: number): string => {
    if (original === 0) return '0%';
    const rate = ((original - compressed) / original) * 100;
    return `${rate.toFixed(1)}%`;
  };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={ImageIcon} title="图片压缩" />

      <main className="container px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 左侧：设置面板 */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  压缩设置
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* 分辨率设置 */}
                <div className="space-y-2">
                  <Label>分辨率设置</Label>
                  <Select value={resolution} onValueChange={setResolution}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(RESOLUTIONS).map(([key, config]) => (
                        <SelectItem key={key} value={key}>
                          {config.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    等比例缩放，不拉伸变形
                  </p>
                </div>

                {/* 压缩模式 */}
                <div className="space-y-2">
                  <Label>压缩模式</Label>
                  <div className="flex items-center gap-4">
                    <Button
                      variant={compressMode === 'quality' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setCompressMode('quality')}
                    >
                      按画质
                    </Button>
                    <Button
                      variant={compressMode === 'size' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setCompressMode('size')}
                    >
                      按大小
                    </Button>
                  </div>
                </div>

                {/* 画质模式设置 */}
                {compressMode === 'quality' && (
                  <div className="space-y-2">
                    <Label>画质 ({quality}%)</Label>
                    <Slider
                      value={[quality]}
                      onValueChange={(v) => setQuality(v[0])}
                      min={50}
                      max={100}
                      step={1}
                    />
                    <p className="text-xs text-muted-foreground">
                      画质越高，文件越大
                    </p>
                  </div>
                )}

                {/* 大小模式设置 */}
                {compressMode === 'size' && (
                  <div className="space-y-2">
                    <Label>目标大小上限</Label>
                    <Select
                      value={
                        sizeThreshold === 0 || typeof sizeThreshold === 'number'
                          ? String(sizeThreshold)
                          : 'custom'
                      }
                      onValueChange={(v) => {
                        if (v === 'custom') {
                          setSizeThreshold(0);
                        } else {
                          setSizeThreshold(Number(v));
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SIZE_THRESHOLDS.map((item) => (
                          <SelectItem
                            key={item.label}
                            value={String(item.value)}
                          >
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {sizeThreshold === 0 && (
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={customSize}
                          onChange={(e) => setCustomSize(Number(e.target.value))}
                          min={0.1}
                          step={0.1}
                          className="w-24"
                        />
                        <span className="text-sm">MB</span>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      优先保分辨率，再调画质
                    </p>
                  </div>
                )}

                {/* 操作按钮 */}
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    onClick={startCompress}
                    disabled={images.length === 0 || isProcessing}
                  >
                    <Zap className="mr-2 h-4 w-4" />
                    开始压缩
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={clearAll}
                    disabled={isProcessing}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 右侧：文件列表和结果 */}
          <div className="lg:col-span-2 space-y-6">
            {/* 上传区域 */}
            <Card>
              <CardContent className="pt-6">
                <div
                  className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileUpload(e.dataTransfer.files);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                >
                  <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-lg font-medium mb-2">
                    点击或拖拽上传图片
                  </p>
                  <p className="text-sm text-muted-foreground mb-4">
                    支持 JPG、PNG、WebP 格式，小于100KB的图片将被跳过
                  </p>
                  <div className="flex justify-center gap-4">
                    <Button variant="outline" size="sm">
                      选择文件
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.webkitdirectory = true;
                        input.multiple = true;
                        input.onchange = (ev) => {
                          handleFileUpload((ev.target as HTMLInputElement).files);
                        };
                        input.click();
                      }}
                    >
                      选择文件夹
                    </Button>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />
              </CardContent>
            </Card>

            {/* 进度条 */}
            {isProcessing && (
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>处理中...</span>
                      <span>{progress}%</span>
                    </div>
                    <Progress value={progress} />
                    <p className="text-sm text-muted-foreground truncate">
                      正在处理: {currentFile}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 压缩结果 */}
            {result && (
              <Card className="border-green-500">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-lg flex items-center gap-2">
                        <FileArchive className="h-5 w-5 text-green-500" />
                        压缩完成
                      </h3>
                      <div className="mt-2 grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">处理图片</p>
                          <p className="font-medium">{result.processedCount} 张</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">跳过/失败</p>
                          <p className="font-medium">{result.skippedCount} 张</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">原始大小</p>
                          <p className="font-medium">{formatSize(result.totalOriginal)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">压缩后大小</p>
                          <p className="font-medium">{formatSize(result.totalCompressed)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">压缩率</p>
                          <p className="font-medium text-green-500">
                            {calcCompressRate(result.totalOriginal, result.totalCompressed)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">ZIP包大小</p>
                          <p className="font-medium">{formatSize(result.zipSize)}</p>
                        </div>
                      </div>
                    </div>
                    <Button onClick={downloadZip} className="shrink-0">
                      <Download className="mr-2 h-4 w-4" />
                      一键下载
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 文件列表 */}
            {images.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    文件列表 ({images.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="max-h-96 overflow-y-auto space-y-2">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <ImageIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">
                              {img.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatSize(img.originalSize)}
                              {img.compressedSize && (
                                <>
                                  {' → '}
                                  <span className="text-green-500">
                                    {formatSize(img.compressedSize)}
                                  </span>
                                  <span className="ml-2">
                                    (-{calcCompressRate(img.originalSize, img.compressedSize)})
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {img.status === 'pending' && (
                            <Badge variant="secondary">待处理</Badge>
                          )}
                          {img.status === 'processing' && (
                            <Badge variant="default">处理中</Badge>
                          )}
                          {img.status === 'done' && (
                            <Badge variant="default" className="bg-green-500">
                              已完成
                            </Badge>
                          )}
                          {img.status === 'skipped' && (
                            <Badge variant="secondary">已跳过</Badge>
                          )}
                          {img.status === 'error' && (
                            <Badge variant="destructive">
                              {img.message || '错误'}
                            </Badge>
                          )}
                          {!isProcessing && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => removeImage(img.id)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
