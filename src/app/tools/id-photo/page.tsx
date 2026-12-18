'use client';

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  Download,
  RefreshCw,
  Loader2,
  Image as ImageIcon,
  Eraser,
  RotateCcw,
  LayoutGrid,
  IdCard,
} from 'lucide-react';
import { toast } from 'sonner';

// 证件照换背景 + 打印排版
// 基础功能（裁剪、排版、下载）全在浏览器本地完成，免费免注册；
// 「AI 抠图换背景」走服务端 /api/id-photo/cutout 代理 SnapEdit，抠完在本地合成底色。

interface SizeSpec {
  id: string;
  name: string;
  w: number; // mm
  h: number; // mm
}

const PHOTO_SPECS: SizeSpec[] = [
  { id: 'one-inch', name: '一寸', w: 25, h: 35 },
  { id: 'small-one-inch', name: '小一寸', w: 22, h: 32 },
  { id: 'two-inch', name: '二寸', w: 35, h: 49 },
  { id: 'small-two-inch', name: '小二寸', w: 33, h: 48 },
  { id: 'passport', name: '护照', w: 33, h: 48 },
  { id: 'id-card', name: '身份证', w: 26, h: 32 },
  { id: 'us-visa', name: '美签', w: 51, h: 51 },
  { id: 'driver-license', name: '驾驶证', w: 22, h: 32 },
  { id: 'custom', name: '自定义', w: 25, h: 35 },
];

const PAPER_SPECS: SizeSpec[] = [
  { id: '3r', name: '3R', w: 89, h: 127 },
  { id: '4r', name: '4R', w: 102, h: 152 },
  { id: '5r', name: '5R', w: 127, h: 178 },
  { id: '6r', name: '6R', w: 152, h: 203 },
  { id: 'a4', name: 'A4', w: 210, h: 297 },
  { id: 'a5', name: 'A5', w: 148, h: 210 },
  { id: 'l', name: 'L', w: 89, h: 127 },
  { id: '2l', name: '2L', w: 127, h: 178 },
];

const BG_OPTIONS = [
  { value: '#ffffff', label: '白底' },
  { value: '#438edb', label: '蓝底' },
  { value: '#d9001b', label: '红底' },
];

const LINE_COLORS = [
  { value: '#ffffff', label: '白' },
  { value: '#000000', label: '黑' },
  { value: '#ff0000', label: '红' },
  { value: '#0066ff', label: '蓝' },
];

const DPI_OPTIONS = [150, 300, 600];

const SUPPORTED_TYPES = ['image/jpeg', 'image/png'];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const CUTOUT_TIMEOUT_MS = 90_000;

const DEFAULTS = {
  specId: 'one-inch',
  customW: 25,
  customH: 35,
  paperId: '6r',
  bg: '#438edb',
  lineColor: '#ffffff',
  lineWidth: 0.5, // mm
  margin: 2, // mm
  dpi: 300,
  zoom: 1,
};

const mmToPx = (mm: number, dpi: number) => Math.round((mm * dpi) / 25.4);

interface Layout {
  cols: number;
  rows: number;
  count: number;
  paperW: number; // mm（可能横竖互换）
  paperH: number;
  rotated: boolean;
}

// 横竖两种方向各算一遍，取张数多的；张数相同取不旋转的
function computeLayout(
  photoW: number,
  photoH: number,
  paperW: number,
  paperH: number,
  margin: number,
  gap: number,
): Layout {
  const calc = (pw: number, ph: number, rotated: boolean): Layout => {
    const usableW = pw - margin * 2;
    const usableH = ph - margin * 2;
    const cols = Math.max(0, Math.floor((usableW + gap) / (photoW + gap)));
    const rows = Math.max(0, Math.floor((usableH + gap) / (photoH + gap)));
    return { cols, rows, count: cols * rows, paperW: pw, paperH: ph, rotated };
  };
  const normal = calc(paperW, paperH, false);
  const rotated = calc(paperH, paperW, true);
  return rotated.count > normal.count ? rotated : normal;
}

export default function IdPhotoPage() {
  const [file, setFile] = useState<File | null>(null);
  const [originalSrc, setOriginalSrc] = useState('');
  const [cutoutSrc, setCutoutSrc] = useState('');
  const [useCutout, setUseCutout] = useState(false);
  const [isCutting, setIsCutting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [specId, setSpecId] = useState(DEFAULTS.specId);
  const [customW, setCustomW] = useState(DEFAULTS.customW);
  const [customH, setCustomH] = useState(DEFAULTS.customH);
  const [paperId, setPaperId] = useState(DEFAULTS.paperId);
  const [bg, setBg] = useState(DEFAULTS.bg);
  const [customBg, setCustomBg] = useState('#438edb');
  const [lineColor, setLineColor] = useState(DEFAULTS.lineColor);
  const [lineWidth, setLineWidth] = useState(DEFAULTS.lineWidth);
  const [margin, setMargin] = useState(DEFAULTS.margin);
  const [dpi, setDpi] = useState(DEFAULTS.dpi);
  const [zoom, setZoom] = useState(DEFAULTS.zoom);
  // 裁剪中心相对图片中心的偏移（占图片宽/高的比例，-0.5~0.5）
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);
  const [sourceReady, setSourceReady] = useState(0); // 图片加载完成计数，触发预览重绘
  const singleCanvasRef = useRef<HTMLCanvasElement>(null);
  const layoutCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; offsetX: number; offsetY: number } | null>(
    null,
  );

  const spec = useMemo<SizeSpec>(() => {
    if (specId === 'custom') {
      return { id: 'custom', name: '自定义', w: customW, h: customH };
    }
    return PHOTO_SPECS.find((s) => s.id === specId) ?? PHOTO_SPECS[0];
  }, [specId, customW, customH]);

  const paper = PAPER_SPECS.find((p) => p.id === paperId) ?? PAPER_SPECS[3];
  const layout = useMemo(
    () => computeLayout(spec.w, spec.h, paper.w, paper.h, margin, lineWidth),
    [spec, paper, margin, lineWidth],
  );

  const activeSrc = useCutout && cutoutSrc ? cutoutSrc : originalSrc;
  const bgColor = bg === 'custom' ? customBg : bg;

  // 当前要裁剪的源图（原图或抠图结果）加载进内存
  useEffect(() => {
    if (!activeSrc) {
      sourceImgRef.current = null;
      return;
    }
    const img = new window.Image();
    img.onload = () => {
      sourceImgRef.current = img;
      setSourceReady((n) => n + 1);
    };
    img.src = activeSrc;
  }, [activeSrc]);

  // 按规格比例算裁剪框（源图像素坐标）
  const getCropRect = useCallback(() => {
    const img = sourceImgRef.current;
    if (!img) return null;
    const aspect = spec.w / spec.h;
    // zoom=1 时裁剪框是能装进原图的最大同比例框；zoom 越大框越小（放大看）
    let cropW = Math.min(img.naturalWidth, img.naturalHeight * aspect) / zoom;
    let cropH = cropW / aspect;
    if (cropH > img.naturalHeight) {
      cropH = img.naturalHeight;
      cropW = cropH * aspect;
    }
    const cx = img.naturalWidth / 2 + offset.x * img.naturalWidth;
    const cy = img.naturalHeight / 2 + offset.y * img.naturalHeight;
    const x = Math.min(Math.max(cx - cropW / 2, 0), img.naturalWidth - cropW);
    const y = Math.min(Math.max(cy - cropH / 2, 0), img.naturalHeight - cropH);
    return { x, y, w: cropW, h: cropH };
  }, [spec, zoom, offset]);

  // 把单张证件照画到指定 canvas（真实像素尺寸 = mm × DPI）
  const drawSingle = useCallback(
    (canvas: HTMLCanvasElement, targetDpi: number) => {
      const img = sourceImgRef.current;
      const crop = getCropRect();
      if (!img || !crop) return false;
      canvas.width = mmToPx(spec.w, targetDpi);
      canvas.height = mmToPx(spec.h, targetDpi);
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
      return true;
    },
    [getCropRect, spec, bgColor],
  );

  // 把整张排版图画到指定 canvas
  const drawLayout = useCallback(
    (canvas: HTMLCanvasElement, targetDpi: number) => {
      const single = document.createElement('canvas');
      if (!drawSingle(single, targetDpi)) return false;
      canvas.width = mmToPx(layout.paperW, targetDpi);
      canvas.height = mmToPx(layout.paperH, targetDpi);
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.fillStyle = lineColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const photoPxW = mmToPx(spec.w, targetDpi);
      const photoPxH = mmToPx(spec.h, targetDpi);
      const gapPx = mmToPx(lineWidth, targetDpi);
      const totalW = layout.cols * photoPxW + Math.max(0, layout.cols - 1) * gapPx;
      const totalH = layout.rows * photoPxH + Math.max(0, layout.rows - 1) * gapPx;
      const startX = Math.round((canvas.width - totalW) / 2);
      const startY = Math.round((canvas.height - totalH) / 2);
      for (let r = 0; r < layout.rows; r++) {
        for (let c = 0; c < layout.cols; c++) {
          ctx.drawImage(
            single,
            startX + c * (photoPxW + gapPx),
            startY + r * (photoPxH + gapPx),
          );
        }
      }
      return true;
    },
    [drawSingle, layout, spec, lineColor, lineWidth],
  );

  // 预览重绘（单张按 150 DPI 画、排版按 72 DPI 画，够看清又不卡）
  useEffect(() => {
    if (!sourceReady) return;
    if (singleCanvasRef.current) drawSingle(singleCanvasRef.current, 150);
    if (layoutCanvasRef.current) drawLayout(layoutCanvasRef.current, 72);
  }, [sourceReady, drawSingle, drawLayout]);

  const loadFile = useCallback((f: File) => {
    if (!SUPPORTED_TYPES.includes(f.type)) {
      toast.error('只支持 JPG / PNG');
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      toast.error('图片不能超过 10MB');
      return;
    }
    const src = URL.createObjectURL(f);
    const el = new window.Image();
    el.onload = () => {
      setOriginalSrc((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return src;
      });
      setFile(f);
      setCutoutSrc((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
      setUseCutout(false);
      setOffset({ x: 0, y: 0 });
      setZoom(1);
    };
    el.onerror = () => {
      toast.error('图片读取失败，请换一张试试');
      URL.revokeObjectURL(src);
    };
    el.src = src;
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const f = e.dataTransfer.files?.[0];
    if (f) loadFile(f);
  };

  // AI 抠图换背景：原图发服务端代理，拿回透明 PNG，底色在本地合成
  const handleCutout = async () => {
    if (!file) {
      toast.error('请先上传一张照片');
      return;
    }
    setIsCutting(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CUTOUT_TIMEOUT_MS);
    try {
      const formData = new FormData();
      formData.append('input_image', file);
      const response = await fetch('/api/id-photo/cutout', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error || '抠图失败，请重试');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setCutoutSrc((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setUseCutout(true);
      toast.success('抠图完成，选个底色看看');
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof DOMException && err.name === 'AbortError') {
        toast.error('抠图超时，请重试');
      } else {
        toast.error(err instanceof Error ? err.message : '抠图失败，请重试');
      }
    } finally {
      setIsCutting(false);
    }
  };

  // 在单张预览上拖动调整裁剪位置
  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { startX: e.clientX, startY: e.clientY, offsetX: offset.x, offsetY: offset.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const img = sourceImgRef.current;
    if (!drag || !img) return;
    const rect = e.currentTarget.getBoundingClientRect();
    // 预览拖动距离换算成源图比例（近似即可，裁剪框会自动夹在图内）
    const dx = ((e.clientX - drag.startX) / rect.width) * (spec.w / spec.h) * 0.6;
    const dy = ((e.clientY - drag.startY) / rect.height) * 0.6;
    setOffset({
      x: Math.min(0.5, Math.max(-0.5, drag.offsetX - dx)),
      y: Math.min(0.5, Math.max(-0.5, drag.offsetY - dy)),
    });
  };
  const handlePreviewPointerUp = () => {
    dragRef.current = null;
  };

  const triggerDownload = (canvas: HTMLCanvasElement, filename: string) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error('导出失败，请重试');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      toast.success('已下载，去冲印店打印就行');
    }, 'image/png');
  };

  const downloadSingle = () => {
    const canvas = document.createElement('canvas');
    if (!drawSingle(canvas, dpi)) {
      toast.error('请先上传一张照片');
      return;
    }
    triggerDownload(canvas, `证件照-${spec.name}-${spec.w}x${spec.h}mm-${dpi}dpi.png`);
  };

  const downloadLayout = () => {
    if (layout.count === 0) {
      toast.error('这张相纸排不下所选规格，换大一点的相纸试试');
      return;
    }
    const canvas = document.createElement('canvas');
    if (!drawLayout(canvas, dpi)) {
      toast.error('请先上传一张照片');
      return;
    }
    triggerDownload(
      canvas,
      `证件照排版-${spec.name}-${paper.name}相纸-${layout.count}张-${dpi}dpi.png`,
    );
  };

  const resetSettings = () => {
    setSpecId(DEFAULTS.specId);
    setCustomW(DEFAULTS.customW);
    setCustomH(DEFAULTS.customH);
    setPaperId(DEFAULTS.paperId);
    setBg(DEFAULTS.bg);
    setLineColor(DEFAULTS.lineColor);
    setLineWidth(DEFAULTS.lineWidth);
    setMargin(DEFAULTS.margin);
    setDpi(DEFAULTS.dpi);
    setZoom(DEFAULTS.zoom);
    setOffset({ x: 0, y: 0 });
    toast.success('已恢复默认设置');
  };

  const clampCustom = (v: number) => Math.min(100, Math.max(10, Math.round(v) || 10));

  const optionButtonClass = (active: boolean) =>
    `rounded-md border px-3 py-1.5 text-sm transition-colors ${
      active
        ? 'border-blue-600 bg-blue-600 text-white'
        : 'border-gray-200 bg-white text-gray-700 hover:border-blue-300'
    }`;

  return (
    <div>
      <ToolHeader icon={IdCard} title="证件照换背景" />

      <main className="container mx-auto px-[5%] py-6">
        <p className="mb-6 text-sm text-gray-600">
          上传照片，一键换白底/蓝底/红底，按一寸、二寸等规格裁剪，再排版成一整张去冲印。
          裁剪排版免费免注册；抠图换背景建议传手机原图，边缘更细。
        </p>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* 左：上传 + 单张预览 */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">1. 上传照片</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') fileInputRef.current?.click();
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDrop}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors ${
                    isDraggingFile ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'
                  }`}
                >
                  <Upload className="mb-2 h-8 w-8 text-gray-400" />
                  <p className="text-sm text-gray-700">
                    {file ? file.name : '点击或拖拽上传照片'}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">JPG / PNG，不超过 10MB，建议传原图</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) loadFile(f);
                  }}
                />

                <div className="flex flex-wrap items-center gap-3">
                  <Button onClick={handleCutout} disabled={!file || isCutting}>
                    {isCutting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Eraser className="mr-2 h-4 w-4" />
                    )}
                    {isCutting ? '抠图中…' : 'AI 抠图换背景'}
                  </Button>
                  {cutoutSrc && (
                    <Button
                      variant="outline"
                      onClick={() => setUseCutout((v) => !v)}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      {useCutout ? '看原图效果' : '看换背景效果'}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-gray-500">
                  不抠图也可以：直接选规格裁剪排版，适合已经是纯色背景的照片。
                </p>

                <div>
                  <Label className="mb-2 block">背景色</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    {BG_OPTIONS.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => setBg(o.value)}
                        className={optionButtonClass(bg === o.value)}
                      >
                        <span
                          className="mr-1.5 inline-block h-3 w-3 rounded-full border border-gray-300 align-[-1px]"
                          style={{ backgroundColor: o.value }}
                        />
                        {o.label}
                      </button>
                    ))}
                    <label
                      className={`${optionButtonClass(bg === 'custom')} inline-flex cursor-pointer items-center gap-1.5`}
                    >
                      <input
                        type="color"
                        value={customBg}
                        onChange={(e) => {
                          setCustomBg(e.target.value);
                          setBg('custom');
                        }}
                        className="h-4 w-6 cursor-pointer border-0 bg-transparent p-0"
                      />
                      自定义
                    </label>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  2. 单张预览（{spec.name} {spec.w}×{spec.h}mm）
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {activeSrc ? (
                  <div className="flex flex-col items-center gap-3">
                    <canvas
                      ref={singleCanvasRef}
                      onPointerDown={handlePreviewPointerDown}
                      onPointerMove={handlePreviewPointerMove}
                      onPointerUp={handlePreviewPointerUp}
                      className="max-h-80 w-auto cursor-move touch-none rounded-md border border-gray-200 shadow-sm"
                      style={{ aspectRatio: `${spec.w} / ${spec.h}` }}
                    />
                    <p className="text-xs text-gray-500">拖动照片调整位置，滑杆缩放大小</p>
                    <div className="flex w-full max-w-xs items-center gap-3">
                      <Label className="shrink-0">缩放</Label>
                      <input
                        type="range"
                        min={0.6}
                        max={3}
                        step={0.01}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center py-10 text-gray-400">
                    <ImageIcon className="mb-2 h-10 w-10" />
                    <p className="text-sm">上传照片后这里显示单张效果</p>
                  </div>
                )}
                <Button variant="outline" onClick={downloadSingle} disabled={!activeSrc}>
                  <Download className="mr-2 h-4 w-4" />
                  下载单张证件照
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* 右：规格 + 排版 */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">3. 证件照规格</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {PHOTO_SPECS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSpecId(s.id)}
                      className={optionButtonClass(specId === s.id)}
                    >
                      {s.name}
                      {s.id !== 'custom' && (
                        <span className="ml-1 text-xs opacity-80">
                          {s.w}×{s.h}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {specId === 'custom' && (
                  <div className="flex items-center gap-3 text-sm text-gray-700">
                    <Label>宽(mm)</Label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={customW}
                      onChange={(e) => setCustomW(clampCustom(Number(e.target.value)))}
                      className="w-20 rounded-md border border-gray-200 px-2 py-1.5"
                    />
                    <Label>高(mm)</Label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={customH}
                      onChange={(e) => setCustomH(clampCustom(Number(e.target.value)))}
                      className="w-20 rounded-md border border-gray-200 px-2 py-1.5"
                    />
                    <span className="text-xs text-gray-500">10–100mm</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">4. 打印排版</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <Label className="mb-2 block">相纸</Label>
                  <div className="flex flex-wrap gap-2">
                    {PAPER_SPECS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPaperId(p.id)}
                        className={optionButtonClass(paperId === p.id)}
                      >
                        {p.name}
                        <span className="ml-1 text-xs opacity-80">
                          {p.w}×{p.h}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="mb-2 block">分割线颜色</Label>
                    <div className="flex flex-wrap gap-2">
                      {LINE_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => setLineColor(c.value)}
                          className={optionButtonClass(lineColor === c.value)}
                        >
                          <span
                            className="mr-1.5 inline-block h-3 w-3 rounded-full border border-gray-300 align-[-1px]"
                            style={{ backgroundColor: c.value }}
                          />
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="mb-2 block">清晰度 DPI</Label>
                    <div className="flex flex-wrap gap-2">
                      {DPI_OPTIONS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDpi(d)}
                          className={optionButtonClass(dpi === d)}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-gray-500">冲印选 300 就够</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="mb-2 block">分割线宽 {lineWidth.toFixed(1)}mm</Label>
                    <input
                      type="range"
                      min={0.2}
                      max={2}
                      step={0.1}
                      value={lineWidth}
                      onChange={(e) => setLineWidth(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <Label className="mb-2 block">边距 {margin}mm</Label>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={margin}
                      onChange={(e) => setMargin(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>

                <div className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-700">
                  {layout.count > 0 ? (
                    <>
                      {paper.name} 相纸{layout.rotated ? '（横放）' : ''}可排{' '}
                      <strong className="text-blue-700">
                        {layout.rows} 行 × {layout.cols} 列，共 {layout.count} 张
                      </strong>
                      ，整图 {mmToPx(layout.paperW, dpi)}×{mmToPx(layout.paperH, dpi)} 像素
                    </>
                  ) : (
                    <span className="text-red-600">
                      这张相纸排不下所选规格，换大一点的相纸或减小边距
                    </span>
                  )}
                </div>

                {activeSrc && layout.count > 0 && (
                  <div className="flex justify-center">
                    <canvas
                      ref={layoutCanvasRef}
                      className="max-h-96 w-auto rounded-md border border-gray-200 shadow-sm"
                    />
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <Button onClick={downloadLayout} disabled={!activeSrc || layout.count === 0}>
                    <LayoutGrid className="mr-2 h-4 w-4" />
                    下载排版整图
                  </Button>
                  <Button variant="outline" onClick={resetSettings}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    重置设置
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
