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
  ZoomIn,
  ZoomOut,
  Scan,
} from 'lucide-react';
import { toast } from 'sonner';

const SUPPORTED_FORMATS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp'];
const MIN_SIZE = 16;
const ZOOM_MIN = 1;
const ZOOM_MAX = 12;
// 图片短边在屏幕上的最小显示像素：低于此值裁切手柄无法精确操作
const MIN_SHORT_SIDE_PX = 120;

// 常用比例预设（label 用短名称，避免小屏溢出）
const RATIOS: { value: string; label: string; hint: string; w?: number; h?: number }[] = [
  { value: 'free', label: '自由裁切', hint: '任意拖拽' },
  { value: '1:1', label: '1:1', hint: '头像', w: 1, h: 1 },
  { value: '4:3', label: '4:3', hint: '相机横图', w: 4, h: 3 },
  { value: '3:4', label: '3:4', hint: '小红书', w: 3, h: 4 },
  { value: '16:9', label: '16:9', hint: '宽屏', w: 16, h: 9 },
  { value: '9:16', label: '9:16', hint: '竖屏', w: 9, h: 16 },
  { value: '3:2', label: '3:2', hint: '摄影横', w: 3, h: 2 },
  { value: '2:3', label: '2:3', hint: '摄影竖', w: 2, h: 3 },
  { value: '2:1', label: '2:1', hint: '文章封面', w: 2, h: 1 },
  { value: '2.35:1', label: '2.35:1', hint: '公众号首图', w: 235, h: 100 },
  { value: '5:4', label: '5:4', hint: '商品图', w: 5, h: 4 },
  { value: '4:5', label: '4:5', hint: 'Instagram', w: 4, h: 5 },
];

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
  const [zoom, setZoom] = useState(1);

  const wrapRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ mode: DragMode; startX: number; startY: number; start: CropRect } | null>(null);
  // rAF 节流：拖拽时不每像素都触发 React 渲染
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<CropRect | null>(null);
  const scaleRef = useRef(1);

  const ratioValue = useMemo<number | null>(() => {
    if (customRatio) return customRatio.w / customRatio.h;
    const preset = RATIOS.find((r) => r.value === ratio);
    if (!preset || !preset.w || !preset.h) return null;
    return preset.w / preset.h;
  }, [ratio, customRatio]);

  // 适应窗口的缩放（不放大小图）；极端长宽比时按短边保底，保证裁切框手柄可操作
  const fitScale = image ? Math.min(boxSize.w / image.w, boxSize.h / image.h, 1) : 1;
  const shortSide = image ? Math.min(image.w, image.h) : 0;
  const baseScale =
    image && shortSide * fitScale < MIN_SHORT_SIDE_PX
      ? MIN_SHORT_SIDE_PX / shortSide
      : fitScale;
  const scale = baseScale * zoom;
  const dispW = image ? Math.max(1, Math.round(image.w * scale)) : 0;
  const dispH = image ? Math.max(1, Math.round(image.h * scale)) : 0;
  scaleRef.current = scale;

  // 容器尺寸自适应
  useEffect(() => {
    const update = () => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1) return;
      setBoxSize({
        w: Math.max(180, Math.floor(rect.width - 16)),
        h: Math.max(200, Math.floor(Math.min(window.innerHeight * 0.66, 640))),
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [image]);

  // 换图时重置缩放
  useEffect(() => {
    setZoom(1);
  }, [image?.src]);

  const fitCrop = useCallback((img: LoadedImage, ratioNum: number | null): CropRect => {
    if (!ratioNum) {
      const pad = 0.06;
      return {
        x: Math.round(img.w * pad),
        y: Math.round(img.h * pad),
        w: Math.max(MIN_SIZE, Math.round(img.w * (1 - pad * 2))),
        h: Math.max(MIN_SIZE, Math.round(img.h * (1 - pad * 2))),
      };
    }
    let w = img.w;
    let h = Math.round(w / ratioNum);
    if (h > img.h) {
      h = img.h;
      w = Math.round(h * ratioNum);
    }
    w = Math.max(MIN_SIZE, Math.min(w, img.w));
    h = Math.max(MIN_SIZE, Math.min(h, img.h));
    return {
      x: Math.round((img.w - w) / 2),
      y: Math.round((img.h - h) / 2),
      w,
      h,
    };
  }, []);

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
        setZoom(1);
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

  const applyRatio = useCallback(
    (value: string, ratioNum: number | null) => {
      setRatio(value);
      if (image) setCrop(fitCrop(image, ratioNum));
    },
    [image, fitCrop],
  );

  // 提交裁剪框（rAF 节流）
  const commitCrop = useCallback((next: CropRect) => {
    pendingRef.current = next;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const p = pendingRef.current;
      pendingRef.current = null;
      if (p) setCrop(p);
    });
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent, mode: DragMode) => {
      if (!image) return;
      e.preventDefault();
      e.stopPropagation();
      dragRef.current = { mode, startX: e.clientX, startY: e.clientY, start: { ...crop } };
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    [image, crop],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || !image) return;

      const s = scaleRef.current || 1;
      const dx = (e.clientX - drag.startX) / s;
      const dy = (e.clientY - drag.startY) / s;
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
        if (hasR) w = clamp(start.w + dx, MIN_SIZE, image.w - start.x);
        if (hasT) {
          const ny = clamp(start.y + dy, 0, start.y + start.h - MIN_SIZE);
          h = start.y + start.h - ny;
          y = ny;
        }
        if (hasB) h = clamp(start.h + dy, MIN_SIZE, image.h - start.y);

        if (ratioValue) {
          const corner = (hasL || hasR) && (hasT || hasB);
          if (corner || hasR || hasL) h = w / ratioValue;
          else w = h * ratioValue;

          if (h > image.h - y) {
            h = image.h - y;
            w = h * ratioValue;
          }
          if (w > image.w - x) {
            w = image.w - x;
            h = w / ratioValue;
          }
          if (hasT) y = clamp(start.y + start.h - h, 0, image.h - h);
          if (hasL) x = clamp(start.x + start.w - w, 0, image.w - w);
          w = Math.max(MIN_SIZE, w);
          h = Math.max(MIN_SIZE, h);
        }
      }

      commitCrop({
        x: Math.round(clamp(x, 0, image.w - MIN_SIZE)),
        y: Math.round(clamp(y, 0, image.h - MIN_SIZE)),
        w: Math.round(w),
        h: Math.round(h),
      });
    },
    [image, ratioValue, commitCrop],
  );

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  // 滚轮缩放（Ctrl/⌘ + 滚轮，或直接滚轮在图片上）
  const onWheel = useCallback((e: React.WheelEvent) => {
    if (!image) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey) return;
    e.preventDefault();
    const next = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setZoom((z) => clamp(+(z * next).toFixed(3), ZOOM_MIN, ZOOM_MAX));
  }, [image]);

  const zoomBy = useCallback((factor: number) => {
    setZoom((z) => clamp(+(z * factor).toFixed(3), ZOOM_MIN, ZOOM_MAX));
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  const handleExport = async () => {
    if (!image || crop.w < 1 || crop.h < 1) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = crop.w;
      canvas.height = crop.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas unavailable');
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
    setZoom(1);
    setCrop(fitCrop(image, ratioValue));
  };

  const clearImage = () => {
    if (image) URL.revokeObjectURL(image.src);
    setImage(null);
    setCrop({ x: 0, y: 0, w: 0, h: 0 });
    setRatio('free');
    setCustomRatio(null);
    setZoom(1);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 显示坐标（用精确 scale，保证与图片边缘对齐）
  const disp = {
    x: crop.x * scale,
    y: crop.y * scale,
    w: crop.w * scale,
    h: crop.h * scale,
  };

  const handleStyle = 'absolute bg-primary border border-background rounded-sm shadow z-10';

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Crop} title="图片裁切" />

      <main className="container px-3 py-4 sm:px-4 sm:py-8">
        <div className="grid gap-4 lg:grid-cols-4 lg:gap-6">
          {/* 左侧设置 */}
          <div className="lg:col-span-1 space-y-4 sm:space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Maximize2 className="h-4 w-4 shrink-0" />
                  裁切比例
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  {RATIOS.map((item) => {
                    const active = ratio === item.value && !customRatio;
                    return (
                      <Button
                        key={item.value}
                        variant={active ? 'default' : 'outline'}
                        size="sm"
                        className="h-auto min-w-0 flex-col items-start gap-0 px-2 py-1.5"
                        onClick={() => {
                          setCustomRatio(null);
                          applyRatio(item.value, item.w && item.h ? item.w / item.h : null);
                        }}
                        disabled={!image}
                      >
                        <span className="w-full truncate text-left text-xs font-medium">{item.label}</span>
                        <span className="w-full truncate text-left text-[10px] leading-tight opacity-70">
                          {item.hint}
                        </span>
                      </Button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-1">
                  <Label className="text-xs">自定义比例</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min={1}
                      placeholder="宽"
                      className="h-8 min-w-0 flex-1"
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
                    <span className="shrink-0 text-muted-foreground">:</span>
                    <Input
                      type="number"
                      min={1}
                      placeholder="高"
                      className="h-8 min-w-0 flex-1"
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
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ImageIcon className="h-4 w-4 shrink-0" />
                  输出设置
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 sm:space-y-4">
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

                <div className="space-y-1 rounded-md bg-muted p-2.5 sm:p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="shrink-0 text-muted-foreground">原图</span>
                    <span className="truncate font-mono">{image ? `${image.w} × ${image.h}` : '—'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="shrink-0 text-muted-foreground">裁切后</span>
                    <span className="truncate font-mono font-medium">{image ? `${crop.w} × ${crop.h}` : '—'}</span>
                  </div>
                  <div className="flex items-start gap-1 pt-1">
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-green-600" />
                    <span className="text-[11px] leading-snug text-green-700 dark:text-green-500">
                      按原图像素 1:1 裁切，不缩放、不压缩
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button className="flex-1 gap-1" onClick={handleExport} disabled={!image || isExporting}>
                    {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    下载
                  </Button>
                  <Button variant="outline" onClick={reset} disabled={!image} title="重置裁切框并恢复缩放">
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" onClick={clearImage} disabled={!image} title="清空图片">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 右侧画布 */}
          <div className="lg:col-span-3 min-w-0">
            <Card className="h-full">
              <CardContent className="p-2 sm:p-4">
                {!image ? (
                  <div
                    onDrop={onDrop}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-8 transition-colors sm:p-12 ${
                      isDraggingFile ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
                    }`}
                    style={{ minHeight: 300 }}
                  >
                    <div className="rounded-full bg-primary/10 p-4">
                      <Upload className="h-7 w-7 text-primary sm:h-8 sm:w-8" />
                    </div>
                    <div className="space-y-1 text-center">
                      <p className="text-sm font-medium sm:text-base">点击或拖拽图片到这里</p>
                      <p className="text-xs text-muted-foreground sm:text-sm">
                        支持 JPG / PNG / WebP / GIF / BMP
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 sm:space-y-3">
                    {/* 顶部信息条 */}
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Badge variant="secondary" className="max-w-[40%] truncate text-[11px]">
                        {image.file.name}
                      </Badge>
                      <Badge variant="outline" className="shrink-0 text-[11px]">
                        {ratio === 'custom'
                          ? `自定义 ${customRatio?.w}:${customRatio?.h}`
                          : RATIOS.find((r) => r.value === ratio)?.label}
                      </Badge>
                      <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                        {crop.w} × {crop.h}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto h-7 shrink-0 gap-1 px-2 text-[11px]"
                        onClick={clearImage}
                        title="清除图片，回到可拖拽上传的状态"
                      >
                        <X className="h-3 w-3" />
                        清除图片
                      </Button>
                    </div>

                    {/* 画布：滚动 + 缩放，四周留白保证手柄不被裁掉；有图时也可直接拖入新图替换 */}
                    <div
                      ref={wrapRef}
                      className={`relative w-full overflow-auto rounded-lg bg-muted/30 transition-colors ${
                        isDraggingFile ? 'ring-2 ring-primary ring-inset' : ''
                      }`}
                      style={{ maxHeight: boxSize.h + 32 }}
                      onWheel={onWheel}
                      onDrop={onDrop}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingFile(true);
                      }}
                      onDragLeave={() => setIsDraggingFile(false)}
                    >
                      {isDraggingFile && (
                        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-primary/10">
                          <div className="rounded-md bg-background/90 px-3 py-1.5 text-xs font-medium shadow">
                            松开替换为新图片
                          </div>
                        </div>
                      )}
                      <div
                        className="select-none touch-none p-2.5"
                        style={{ width: dispW + 20, height: dispH + 20 }}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                        onPointerLeave={onPointerUp}
                      >
                        <div className="relative" style={{ width: dispW, height: dispH }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={image.src}
                            alt="待裁切图片"
                            draggable={false}
                            className="block select-none"
                            style={{ width: dispW, height: dispH, maxWidth: 'none' }}
                          />

                          {/* 遮罩 */}
                          <div className="pointer-events-none absolute inset-0 overflow-hidden">
                            <div
                              className="absolute bg-black/50"
                              style={{ left: 0, top: 0, right: 0, height: Math.max(0, disp.y) }}
                            />
                            <div
                              className="absolute bg-black/50"
                              style={{ left: 0, top: disp.y + disp.h, right: 0, bottom: 0 }}
                            />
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
                            className="absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
                            style={{
                              left: disp.x,
                              top: disp.y,
                              width: disp.w,
                              height: disp.h,
                              cursor: 'move',
                            }}
                            onPointerDown={(e) => onPointerDown(e, 'move')}
                          >
                            <div className="pointer-events-none absolute inset-0 opacity-40">
                              <div className="absolute left-1/3 top-0 h-full w-px bg-white" />
                              <div className="absolute left-2/3 top-0 h-full w-px bg-white" />
                              <div className="absolute top-1/3 left-0 h-px w-full bg-white" />
                              <div className="absolute top-2/3 left-0 h-px w-full bg-white" />
                            </div>

                            <div
                              className={handleStyle}
                              style={{ left: -5, top: -5, width: 10, height: 10, cursor: 'nwse-resize' }}
                              onPointerDown={(e) => onPointerDown(e, 'nw')}
                            />
                            <div
                              className={handleStyle}
                              style={{
                                left: '50%',
                                top: -5,
                                width: 10,
                                height: 10,
                                marginLeft: -5,
                                cursor: 'ns-resize',
                              }}
                              onPointerDown={(e) => onPointerDown(e, 'n')}
                            />
                            <div
                              className={handleStyle}
                              style={{ right: -5, top: -5, width: 10, height: 10, cursor: 'nesw-resize' }}
                              onPointerDown={(e) => onPointerDown(e, 'ne')}
                            />
                            <div
                              className={handleStyle}
                              style={{
                                right: -5,
                                top: '50%',
                                width: 10,
                                height: 10,
                                marginTop: -5,
                                cursor: 'ew-resize',
                              }}
                              onPointerDown={(e) => onPointerDown(e, 'e')}
                            />
                            <div
                              className={handleStyle}
                              style={{ right: -5, bottom: -5, width: 10, height: 10, cursor: 'nwse-resize' }}
                              onPointerDown={(e) => onPointerDown(e, 'se')}
                            />
                            <div
                              className={handleStyle}
                              style={{
                                left: '50%',
                                bottom: -5,
                                width: 10,
                                height: 10,
                                marginLeft: -5,
                                cursor: 'ns-resize',
                              }}
                              onPointerDown={(e) => onPointerDown(e, 's')}
                            />
                            <div
                              className={handleStyle}
                              style={{ left: -5, bottom: -5, width: 10, height: 10, cursor: 'nesw-resize' }}
                              onPointerDown={(e) => onPointerDown(e, 'sw')}
                            />
                            <div
                              className={handleStyle}
                              style={{
                                left: -5,
                                top: '50%',
                                width: 10,
                                height: 10,
                                marginTop: -5,
                                cursor: 'ew-resize',
                              }}
                              onPointerDown={(e) => onPointerDown(e, 'w')}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 缩放工具条 */}
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0 px-2"
                        onClick={() => zoomBy(1 / 1.4)}
                        disabled={zoom <= ZOOM_MIN + 1e-6}
                        title="缩小"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </Button>
                      <div className="min-w-[72px] shrink-0 text-center font-mono text-[11px] text-muted-foreground">
                        {Math.round(scale * 100)}%
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0 px-2"
                        onClick={() => zoomBy(1.4)}
                        disabled={zoom >= ZOOM_MAX - 1e-6}
                        title="放大"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0 gap-1 px-2 text-[11px]"
                        onClick={() => setZoom(1)}
                        title="适应窗口"
                      >
                        <Scan className="h-3.5 w-3.5" />
                        适应
                      </Button>
                      <span className="ml-auto hidden text-[11px] text-muted-foreground sm:inline">
                        Ctrl + 滚轮可放大细长图
                      </span>
                    </div>

                    <p className="text-center text-[11px] leading-snug text-muted-foreground">
                      拖动边框调整大小，拖动内部移动位置；细长图可放大后再精确裁切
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
