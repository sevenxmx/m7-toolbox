'use client';

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  Download,
  Crop,
  X,
  RefreshCw,
  Maximize2,
  Loader2,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';

// 支持格式
const SUPPORTED_FORMATS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp'];

// 最小裁切尺寸（原图像素）
const MIN_SIZE = 16;

// 常用比例预设
const RATIOS: { value: string; label: string; hint?: string; w?: number; h?: number }[] = [
  { value: 'free', label: '自由裁切' },
  { value: '1:1', label: '1:1', hint: '头像 / 方形', w: 1, h: 1 },
  { value: '4:3', label: '4:3', hint: '相机横图', w: 4, h: 3 },
  { value: '3:4', label: '3:4', hint: '小红书竖图', w: 3, h: 4 },
  { value: '16:9', label: '16:9', hint: '视频 / 宽屏', w: 16, h: 9 },
  { value: '9:16', label: '9:16', hint: '手机竖屏 / 视频号', w: 9, h: 16 },
  { value: '3:2', label: '3:2', hint: '摄影横图', w: 3, h: 2 },
  { value: '2:3', label: '2:3', hint: '摄影竖图', w: 2, h: 3 },
  { value: '2:1', label: '2:1', hint: '文章封面', w: 2, h: 1 },
  { value: '2.35:1', label: '2.35:1', hint: '公众号首图', w: 235, h: 100 },
  { value: '5:4', label: '5:4', hint: '商品图', w: 5, h: 4 },
  { value: '4:5', label: '4:5', hint: 'Instagram', w: 4, h: 5 },
];

// 拖拽模式
type DragMode = 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LoadedImage {
  file: File;
  el: HTMLImageElement;
  src: string;
  w: number;
  h: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export default function ImageCropPage() {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 0, h: 0 });
  const [ratio, setRatio] = useState<string>('free');
  const [customRatio, setCustomRatio] = useState<{ w: number; h: number } | null>(null);
  const [outputFormat, setOutputFormat] = useState<'png' | 'original'>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [boxSize, setBoxSize] = useState({ w: 880, h: 560 });

  const wrapRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ mode: DragMode; startX: number; startY: number; start: CropRect } | null>(null);

  // 当前比例数值
  const ratioValue = useMemo<number | null>(() => {
    if (customRatio) return customRatio.w / customRatio.h;
    const preset = RATIOS.find((r) => r.value === ratio);
    if (!preset || !preset.w || !preset.h) return null;
    return preset.w / preset.h;
  }, [ratio, customRatio]);

  // 显示缩放：图片按容器等比缩放显示，导出时按原图像素 1:1 裁切
  const scale = image ? Math.min(boxSize.w / image.w, boxSize.h / image.h, 1) : 1;
  const dispW = image ? Math.round(image.w * scale) : 0;
  const dispH = image ? Math.round(image.h * scale) : 0;

  // 自适应容器尺寸
  useEffect(() => {
    const update = () => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setBoxSize({
        w: Math.max(240, Math.floor(rect.width)),
        h: Math.max(240, Math.floor(Math.min(window.innerHeight * 0.62, 620))),
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [image]);

  // 按比例生成居中的裁切框
  const fitCrop = useCallback((img: LoadedImage, ratioNum: number | null): CropRect => {
    if (!ratioNum) {
      const pad = 0.06;
      return {
        x: Math.round(img.w * pad),
        y: Math.round(img.h * pad),
        w: Math.round(img.w * (1 - pad * 2)),
        h: Math.round(img.h * (1 - pad * 2)),
      };
    }
    let w = img.w;
    let h = Math.round(w / ratioNum);
    if (h > img.h) {
      h = img.h;
      w = Math.round(h * ratioNum);
    }
    w = Math.max(MIN_SIZE, w);
    h = Math.max(MIN_SIZE, h);
    return {
      x: Math.round((img.w - w) / 2),
      y: Math.round((img.h - h) / 2),
      w,
      h,
    };
  }, []);

  // 读取文件
  const loadFile = useCallback(
    (file: File) => {
      if (!SUPPORTED_FORMATS.includes(file.type)) {
        toast.error('不支持的图片格式，请上传 JPG / PNG / WebP / GIF / BMP');
        return;
      }
      const src = URL.createObjectURL(file);
      const el = new window.Image();
      el.onload = () => {
        const loaded: LoadedImage = { file, el, src, w: el.naturalWidth, h: el.naturalHeight };
        setImage(loaded);
        setCrop(fitCrop(loaded, ratioValue));
      };
      el.onerror = () => {
        toast.error('图片读取失败，请换一张试试');
        URL.revokeObjectURL(src);
      };
      el.src = src;
    },
    [fitCrop, ratioValue],
  );

  // 切换比例
  const applyRatio = (value: string, ratioNum: number | null) => {
    setRatio(value);
    if (image) setCrop(fitCrop(image, ratioNum));
  };

  // 开始拖拽
  const onPointerDown = (e: React.PointerEvent, mode: DragMode) => {
    if (!image) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, start: { ...crop } };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  // 拖拽过程
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !image) return;

    const dx = (e.clientX - drag.startX) / scale;
    const dy = (e.clientY - drag.startY) / scale;
    const { start } = drag;
    let { x, y, w, h } = start;

    if (drag.mode === 'move') {
      x = clamp(start.x + dx, 0, image.w - start.w);
      y = clamp(start.y + dy, 0, image.h - start.h);
    } else {
      const hasL = drag.mode.includes('w');
      const hasR = drag.mode.includes('e');
      const hasT = drag.mode.includes('n');
      const hasB = drag.mode.includes('s');

      if (hasL) {
        const nx = clamp(start.x + dx, 0, start.x + start.w - MIN_SIZE);
        w = start.x + start.w - nx;
        x = nx;
      }
      if (hasR) {
        w = clamp(start.w + dx, MIN_SIZE, image.w - start.x);
      }
      if (hasT) {
        const ny = clamp(start.y + dy, 0, start.y + start.h - MIN_SIZE);
        h = start.y + start.h - ny;
        y = ny;
      }
      if (hasB) {
        h = clamp(start.h + dy, MIN_SIZE, image.h - start.y);
      }

      // 锁定比例：以宽度为准推导高度（单边拖拽时按主要方向）
      if (ratioValue) {
        const corner = (hasL || hasR) && (hasT || hasB);
        if (corner || hasR || hasL) {
          h = w / ratioValue;
        } else {
          w = h * ratioValue;
        }
        const maxH = image.h - y;
        const maxW = image.w - x;
        if (h > maxH) {
          h = maxH;
          w = h * ratioValue;
        }
        if (w > maxW) {
          w = maxW;
          h = w / ratioValue;
        }
        if (hasT) y = clamp(start.y + start.h - h, 0, image.h - h);
        if (hasL) x = clamp(start.x + start.w - w, 0, image.w - w);
        w = Math.max(MIN_SIZE, w);
        h = Math.max(MIN_SIZE, h);
      }
    }

    setCrop({
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w),
      h: Math.round(h),
    });
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  // 拖入文件
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  // 导出：按原图像素 1:1 裁切，PNG 无损
  const handleExport = async () => {
    if (!image || crop.w < 1 || crop.h < 1) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = crop.w;
      canvas.height = crop.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas unavailable');

      // 1:1 像素裁切，不做任何缩放，避免二次采样损失
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image.el, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);

      const isPng = outputFormat === 'png' || image.file.type !== 'image/jpeg';
      const mime = isPng ? 'image/png' : 'image/jpeg';
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, isPng ? undefined : 1),
      );
      if (!blob) throw new Error('export failed');

      const baseName = image.file.name.replace(/\.[^.]+$/, '');
      const ext = isPng ? 'png' : 'jpg';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${baseName}_${crop.w}x${crop.h}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);

      toast.success(`已导出 ${crop.w} × ${crop.h}，原始像素无缩放`);
    } catch {
      toast.error('导出失败，请重试');
    } finally {
      setIsExporting(false);
    }
  };

  const reset = () => {
    if (!image) return;
    setCrop(fitCrop(image, ratioValue));
  };

  const clearImage = () => {
    if (image) URL.revokeObjectURL(image.src);
    setImage(null);
    setCrop({ x: 0, y: 0, w: 0, h: 0 });
    setRatio('free');
    setCustomRatio(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 裁切框显示坐标
  const disp = {
    x: crop.x * scale,
    y: crop.y * scale,
    w: crop.w * scale,
    h: crop.h * scale,
  };

  const handleStyle = 'absolute bg-primary border border-background rounded-sm shadow';

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Crop} title="图片裁切" />

      <main className="container px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-4">
          {/* 左侧设置 */}
          <div className="lg:col-span-1 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Maximize2 className="h-5 w-5" />
                  裁切比例
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {RATIOS.map((item) => {
                    const active = ratio === item.value && !customRatio;
                    return (
                      <Button
                        key={item.value}
                        variant={active ? 'default' : 'outline'}
                        size="sm"
                        className="h-auto flex-col items-start gap-0.5 py-1.5"
                        onClick={() => {
                          setCustomRatio(null);
                          applyRatio(item.value, item.w && item.h ? item.w / item.h : null);
                        }}
                        disabled={!image}
                      >
                        <span className="text-xs font-medium">{item.label}</span>
                        {item.hint && <span className="text-[10px] opacity-70">{item.hint}</span>}
                      </Button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-1">
                  <Label className="text-xs">自定义比例</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      placeholder="宽"
                      className="h-8"
                      value={customRatio?.w ?? ''}
                      onChange={(e) => {
                        const w = Number(e.target.value);
                        const h = customRatio?.h || 1;
                        if (w > 0) {
                          setCustomRatio({ w, h });
                          setRatio('custom');
                          if (image) setCrop(fitCrop(image, w / h));
                        }
                      }}
                      disabled={!image}
                    />
                    <span className="text-muted-foreground">:</span>
                    <Input
                      type="number"
                      min={1}
                      placeholder="高"
                      className="h-8"
                      value={customRatio?.h ?? ''}
                      onChange={(e) => {
                        const h = Number(e.target.value);
                        const w = customRatio?.w || 1;
                        if (h > 0) {
                          setCustomRatio({ w, h });
                          setRatio('custom');
                          if (image) setCrop(fitCrop(image, w / h));
                        }
                      }}
                      disabled={!image}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  输出设置
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs">输出格式</Label>
                  <div className="flex gap-2">
                    <Button
                      variant={outputFormat === 'png' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setOutputFormat('png')}
                    >
                      PNG 无损
                    </Button>
                    <Button
                      variant={outputFormat === 'original' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setOutputFormat('original')}
                    >
                      原格式
                    </Button>
                  </div>
                </div>

                <div className="rounded-md bg-muted p-3 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">原图</span>
                    <span className="font-mono">{image ? `${image.w} × ${image.h}` : '—'}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">裁切后</span>
                    <span className="font-mono font-medium">{image ? `${crop.w} × ${crop.h}` : '—'}</span>
                  </div>
                  <div className="flex items-center gap-1 pt-1">
                    <CheckCircle2 className="h-3 w-3 text-green-600" />
                    <span className="text-[11px] text-green-700 dark:text-green-500">
                      按原图像素 1:1 裁切，不缩放、不压缩
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button className="flex-1 gap-1" onClick={handleExport} disabled={!image || isExporting}>
                    {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    下载
                  </Button>
                  <Button variant="outline" onClick={reset} disabled={!image}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" onClick={clearImage} disabled={!image}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 右侧画布 */}
          <div className="lg:col-span-3">
            <Card className="h-full">
              <CardContent className="p-4">
                {!image ? (
                  <div
                    onDrop={onDrop}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-12 transition-colors ${
                      isDraggingFile ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
                    }`}
                    style={{ minHeight: 420 }}
                  >
                    <div className="rounded-full bg-primary/10 p-4">
                      <Upload className="h-8 w-8 text-primary" />
                    </div>
                    <div className="text-center space-y-1">
                      <p className="font-medium">点击或拖拽图片到这里</p>
                      <p className="text-sm text-muted-foreground">支持 JPG / PNG / WebP / GIF / BMP，单张图片</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">
                        {image.file.name.length > 30 ? `${image.file.name.slice(0, 28)}…` : image.file.name}
                      </Badge>
                      <Badge variant="outline">
                        {ratio === 'custom'
                          ? `自定义 ${customRatio?.w}:${customRatio?.h}`
                          : RATIOS.find((r) => r.value === ratio)?.label}
                      </Badge>
                      <Badge variant="outline" className="font-mono">
                        {crop.w} × {crop.h}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto h-7 gap-1 text-xs"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <RefreshCw className="h-3 w-3" />
                        换一张
                      </Button>
                    </div>

                    <div
                      ref={wrapRef}
                      className="flex items-center justify-center rounded-lg bg-muted/30 p-2 select-none touch-none"
                      style={{ minHeight: 380 }}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      onPointerLeave={onPointerUp}
                    >
                      <div className="relative" style={{ width: dispW, height: dispH, cursor: 'crosshair' }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image.src}
                          alt="待裁切图片"
                          draggable={false}
                          className="block select-none"
                          style={{ width: dispW, height: dispH }}
                        />

                        {/* 遮罩 */}
                        <div className="pointer-events-none absolute inset-0">
                          <div className="absolute bg-black/50" style={{ left: 0, top: 0, right: 0, height: Math.max(0, disp.y) }} />
                          <div className="absolute bg-black/50" style={{ left: 0, top: disp.y + disp.h, right: 0, bottom: 0 }} />
                          <div
                            className="absolute bg-black/50"
                            style={{ left: 0, top: disp.y, width: Math.max(0, disp.x), height: disp.h }}
                          />
                          <div
                            className="absolute bg-black/50"
                            style={{ left: disp.x + disp.w, top: disp.y, right: 0, height: disp.h }}
                          />
                        </div>

                        {/* 选区 */}
                        <div
                          className="absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
                          style={{ left: disp.x, top: disp.y, width: disp.w, height: disp.h }}
                          onPointerDown={(e) => onPointerDown(e, 'move')}
                        >
                          <div className="pointer-events-none absolute inset-0 opacity-40">
                            <div className="absolute left-1/3 top-0 h-full w-px bg-white" />
                            <div className="absolute left-2/3 top-0 h-full w-px bg-white" />
                            <div className="absolute top-1/3 left-0 w-full h-px bg-white" />
                            <div className="absolute top-2/3 left-0 w-full h-px bg-white" />
                          </div>

                          <div
                            className={handleStyle}
                            style={{ left: -5, top: -5, width: 10, height: 10, cursor: 'nwse-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 'nw')}
                          />
                          <div
                            className={handleStyle}
                            style={{ left: '50%', top: -5, width: 10, height: 10, marginLeft: -5, cursor: 'ns-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 'n')}
                          />
                          <div
                            className={handleStyle}
                            style={{ right: -5, top: -5, width: 10, height: 10, cursor: 'nesw-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 'ne')}
                          />
                          <div
                            className={handleStyle}
                            style={{ right: -5, top: '50%', width: 10, height: 10, marginTop: -5, cursor: 'ew-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 'e')}
                          />
                          <div
                            className={handleStyle}
                            style={{ right: -5, bottom: -5, width: 10, height: 10, cursor: 'nwse-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 'se')}
                          />
                          <div
                            className={handleStyle}
                            style={{ left: '50%', bottom: -5, width: 10, height: 10, marginLeft: -5, cursor: 'ns-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 's')}
                          />
                          <div
                            className={handleStyle}
                            style={{ left: -5, bottom: -5, width: 10, height: 10, cursor: 'nesw-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 'sw')}
                          />
                          <div
                            className={handleStyle}
                            style={{ left: -5, top: '50%', width: 10, height: 10, marginTop: -5, cursor: 'ew-resize' }}
                            onPointerDown={(e) => onPointerDown(e, 'w')}
                          />
                        </div>
                      </div>
                    </div>

                    <p className="text-center text-xs text-muted-foreground">
                      拖动边框调整大小，拖动内部移动位置；导出按原始像素裁切，画质无损
                    </p>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept={SUPPORTED_FORMATS.join(',')}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      loadFile(file);
                      // 重置以便同一张图可再次选择
                      e.target.value = '';
                    }
                  }}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
