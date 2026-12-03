'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  Download,
  RefreshCw,
  Wand2,
  Loader2,
  Image as ImageIcon,
  Eraser,
  Sparkles,
  Star,
  CheckCircle2,
  AlertCircle,
  X,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';

// 场景（默认配置与 data/remove-bg-prompts.json 保持一致；打开页面时会从接口刷新一次）
interface SceneConfig {
  id: string;
  name: string;
  description: string;
  prompt: string;
}

const DEFAULT_SCENES: SceneConfig[] = [
  {
    id: 'complex',
    name: '通用抠图',
    description: '背景再杂也分得清',
    prompt: '背景再杂也先分清主体，只留主体，边缘不残留，背景全部去掉。',
  },
  {
    id: 'portrait',
    name: '肖像',
    description: '发丝细节留住',
    prompt: '保留人物发丝、手指细节，边缘自然过渡，背景全部去掉。',
  },
  {
    id: 'product',
    name: '产品',
    description: '边缘干净利落',
    prompt: '保留产品完整轮廓，边缘干净利落，阴影自然，背景全部去掉。',
  },
  {
    id: 'pet',
    name: '宠物',
    description: '毛发蓬松自然',
    prompt: '保留宠物毛发蓬松感，边缘柔和不生硬，背景全部去掉。',
  },
  {
    id: 'element',
    name: '抠元素',
    description: '只抠主体',
    prompt: '只抠画面里的主体元素，其他东西全部去掉，边缘干净。',
  },
  {
    id: 'idphoto',
    name: '证件照',
    description: '面部清晰，换底色',
    prompt: '按证件照标准抠，面部清晰端正，背景全部去掉，方便换底色。',
  },
];

const SUPPORTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
// 抠图接口可能要等模型跑几十秒；超时只报一次错，不自动重传（每次提交都会扣费）
const PROCESS_TIMEOUT_MS = 150_000;

// 背景色选项（transparent = 棋盘格，代表透明）
const BG_OPTIONS: Array<{ value: string; label: string; color: string | null }> = [
  { value: 'transparent', label: '透明', color: null },
  { value: '#ffffff', label: '白色', color: '#ffffff' },
  { value: '#111827', label: '黑色', color: '#111827' },
  { value: '#ef4444', label: '红色', color: '#ef4444' },
  { value: '#2563eb', label: '蓝色', color: '#2563eb' },
  { value: '#16a34a', label: '绿色', color: '#16a34a' },
];

const CHECKER_STYLE: CSSProperties = {
  backgroundImage: 'conic-gradient(#d1d5db 25%, #fff 0 50%, #d1d5db 0 75%, #fff 0)',
  backgroundSize: '18px 18px',
};

export default function ImageRemoveBgPage() {
  const [file, setFile] = useState<File | null>(null);
  const [originalSrc, setOriginalSrc] = useState('');
  const [originalSize, setOriginalSize] = useState<{ w: number; h: number } | null>(null);
  const [resultUrl, setResultUrl] = useState('');
  const [resultSize, setResultSize] = useState<{ w: number; h: number } | null>(null);
  const [scenes, setScenes] = useState<SceneConfig[]>(DEFAULT_SCENES);
  const [scene, setScene] = useState('complex');
  const [note, setNote] = useState('');
  const [bg, setBg] = useState('transparent');
  const [customBg, setCustomBg] = useState('#f59e0b');
  const [format, setFormat] = useState<'png' | 'jpg'>('png');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [sliderPos, setSliderPos] = useState(50);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cmpRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const currentScene = scenes.find((s) => s.id === scene) ?? DEFAULT_SCENES[0];
  // 选中的背景色（null = 透明）；JPG 没有透明，导出和预览时透明按白色算
  const bgColor = bg === 'transparent' ? null : bg === 'custom' ? customBg : bg;
  const previewBgColor = format === 'jpg' ? (bgColor ?? '#ffffff') : bgColor;

  // 打开页面时从接口读一份最新场景配置（后台改完提示词，这里不用刷新页面就跟上）
  useEffect(() => {
    fetch('/api/image-remove-bg')
      .then((res) => res.json())
      .then((result) => {
        if (result.success && Array.isArray(result.data?.scenes) && result.data.scenes.length > 0) {
          setScenes(result.data.scenes as SceneConfig[]);
        }
      })
      .catch(() => {
        // 读不到就用默认场景
      });
  }, []);

  const clearImage = useCallback(() => {
    setOriginalSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setFile(null);
    setOriginalSize(null);
    setResultUrl('');
    setResultSize(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const loadFile = useCallback(
    (f: File) => {
      if (!SUPPORTED_TYPES.includes(f.type)) {
        toast.error('只支持 JPG / PNG / WebP');
        return;
      }
      if (f.size > MAX_FILE_SIZE) {
        toast.error('图片不能超过 5MB');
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
        setOriginalSize({ w: el.naturalWidth, h: el.naturalHeight });
        setResultUrl('');
        setResultSize(null);
      };
      el.onerror = () => {
        toast.error('图片读取失败，请换一张试试');
        URL.revokeObjectURL(src);
      };
      el.src = src;
    },
    [],
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const f = e.dataTransfer.files?.[0];
    if (f) loadFile(f);
  };

  // 抠图：图片直接发给新接口，不走 /api/upload
  const handleRemoveBg = async () => {
    if (!file) {
      toast.error('请先上传一张图片');
      return;
    }
    setIsProcessing(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROCESS_TIMEOUT_MS);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('scene', scene);
      if (note.trim()) formData.append('note', note.trim());
      const response = await fetch('/api/image-remove-bg', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timer);
      const result = await response.json();
      if (!result.success) throw new Error(result.error || '抠图失败，请重试');
      const url = result.data.imageUrl as string;
      setResultUrl(url);
      const img = new window.Image();
      img.onload = () => setResultSize({ w: img.naturalWidth, h: img.naturalHeight });
      img.src = url;
      toast.success('抠图完成');
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof DOMException && err.name === 'AbortError') {
        toast.error('处理超时（150 秒没回音），请重试');
      } else {
        toast.error(err instanceof Error ? err.message : '抠图失败，请重试');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = (href: string, filename: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.click();
    if (href.startsWith('blob:')) {
      setTimeout(() => URL.revokeObjectURL(href), 3000);
    }
  };

  const baseName = file ? file.name.replace(/\.[^.]+$/, '') : 'koutu';

  const downloadPng = () => {
    if (!resultUrl) return;
    triggerDownload(resultUrl, `${baseName}-koutu.png`);
    toast.success('已导出 PNG（透明底）');
  };

  // JPG 导出在浏览器里用 canvas 合成：1:1 方图，主体居中，四周留白 10%，底色用选中的背景色
  const downloadJpg = async () => {
    if (!resultUrl) return;
    setIsDownloading(true);
    try {
      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('图片读取失败'));
        img.src = resultUrl;
      });
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const side = Math.max(w, h);
      const canvas = document.createElement('canvas');
      canvas.width = side;
      canvas.height = side;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas unavailable');
      ctx.fillStyle = bgColor ?? '#ffffff';
      ctx.fillRect(0, 0, side, side);
      const dw = w * 0.8;
      const dh = h * 0.8;
      ctx.drawImage(img, (side - dw) / 2, (side - dh) / 2, dw, dh);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92),
      );
      if (!blob) throw new Error('导出失败');
      triggerDownload(URL.createObjectURL(blob), `${baseName}-koutu.jpg`);
      toast.success('已导出 JPG（1:1，四周留白 10%）');
    } catch {
      toast.error('导出失败，请重试');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadPrimary = () => {
    if (format === 'jpg') {
      void downloadJpg();
    } else {
      downloadPng();
    }
  };

  const handleDownloadJpg = () => {
    setFormat('jpg');
    void downloadJpg();
  };

  const handleReset = () => {
    clearImage();
    setScene('complex');
    setNote('');
    setBg('transparent');
    setFormat('png');
    setSliderPos(50);
  };

  const clearResult = () => {
    setResultUrl('');
    setResultSize(null);
  };

  // 前后对比滑块
  const updatePosFromClientX = (clientX: number) => {
    const el = cmpRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(2, Math.min(98, pct)));
  };

  const cmpAspect =
    format === 'jpg' ? '1 / 1' : originalSize ? `${originalSize.w} / ${originalSize.h}` : '16 / 9';

  const resultLayerStyle: CSSProperties = previewBgColor
    ? { background: previewBgColor, clipPath: `inset(0 0 0 ${sliderPos}%)` }
    : { ...CHECKER_STYLE, clipPath: `inset(0 0 0 ${sliderPos}%)` };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Eraser} title="AI 抠图" />

      <main className="container mx-auto px-[5%] py-6">
        {/* 定制横幅（和其他 AI 工具页同一条） */}
        <Card className="mb-6 bg-gradient-to-r from-blue-600 to-blue-700 text-white border-0">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Wand2 className="h-6 w-6" />
                  <h3 className="text-xl font-bold">此AI小工具支持定制！</h3>
                </div>
                <p className="text-blue-100 mt-1 text-sm">联系商务一键DIY您想要的功能</p>
              </div>
              <Button variant="secondary" size="sm" className="bg-white text-blue-600 hover:bg-blue-50">
                联系商务
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[35fr_65fr]">
          {/* 左列 35%：上传和操作 */}
          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Upload className="h-4 w-4 shrink-0" />
                  图片上传 <span className="text-destructive">*</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDrop={handleDrop}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                    isDraggingFile ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
                  }`}
                >
                  {originalSrc ? (
                    <div className="space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={originalSrc} alt="已上传图片" className="mx-auto max-h-44 rounded-md object-contain" />
                      <p className="truncate text-xs text-muted-foreground">{file?.name} · 点击重新选择</p>
                    </div>
                  ) : (
                    <>
                      <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm font-medium">点击或拖拽上传</p>
                      <p className="mt-1 text-xs text-muted-foreground">支持 JPG、PNG、WEBP 等格式 · 单张最大 5MB</p>
                    </>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={SUPPORTED_TYPES.join(',')}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      loadFile(f);
                      e.target.value = '';
                    }
                  }}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  抠图场景
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {scenes.map((s) => {
                    const active = scene === s.id;
                    return (
                      <Button
                        key={s.id}
                        variant={active ? 'default' : 'outline'}
                        size="sm"
                        className="h-auto min-w-0 flex-col items-start gap-0 px-2 py-1.5"
                        onClick={() => setScene(s.id)}
                      >
                        <span className="w-full truncate text-left text-xs font-medium">{s.name}</span>
                        <span className="w-full truncate text-left text-[10px] leading-tight opacity-70">
                          {s.description}
                        </span>
                      </Button>
                    );
                  })}
                </div>
                <div className="rounded-md bg-muted p-2.5 text-xs leading-relaxed text-muted-foreground">
                  当前提示词：{currentScene?.prompt ?? '—'}
                </div>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  提示词在后台改：后台 → AI 抠图设置，每个场景的提示词都能改，改完立即生效，不用重新上线。
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="remove-bg-note" className="text-xs">备注（可选）</Label>
                  <Textarea
                    id="remove-bg-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="比如：只要左边那个人、不要右边的包、边缘再干净一点"
                    rows={3}
                    className="text-xs"
                  />
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    写客户的具体要求，会跟场景提示词一起发给 AI；不写就按场景默认抠。
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Palette className="h-4 w-4 shrink-0" />
                  背景选择
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {BG_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      title={opt.label}
                      aria-label={`${opt.label}背景`}
                      onClick={() => setBg(opt.value)}
                      className={`h-9 w-9 rounded-lg border-2 ${
                        bg === opt.value ? 'border-primary ring-2 ring-primary/30' : 'border-transparent'
                      }`}
                      style={
                        opt.color
                          ? {
                              background: opt.color,
                              ...(opt.color === '#ffffff' ? { borderColor: '#e5e7eb' } : {}),
                            }
                          : CHECKER_STYLE
                      }
                    />
                  ))}
                  <label
                    className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 text-base font-bold text-white"
                    title="自定义颜色"
                  >
                    +
                    <input
                      type="color"
                      value={customBg}
                      onChange={(e) => {
                        setCustomBg(e.target.value);
                        setBg('custom');
                      }}
                      className="absolute inset-0 cursor-pointer opacity-0"
                      aria-label="自定义背景颜色"
                    />
                  </label>
                </div>
                <p className="text-xs text-muted-foreground">默认透明，导出 PNG 底色透明，可直接放进设计里用。</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <SlidersHorizontal className="h-4 w-4 shrink-0" />
                  导出设置 <span className="text-xs font-normal text-muted-foreground">（可选）</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <Label className="text-xs">导出格式</Label>
                  <div className="flex gap-2">
                    <Button
                      variant={format === 'png' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setFormat('png')}
                    >
                      PNG（透明）
                    </Button>
                    <Button
                      variant={format === 'jpg' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setFormat('jpg')}
                    >
                      JPG（带背景）
                    </Button>
                  </div>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    JPG 默认出 1:1 方图，四周留白 10%；PNG 按原图比例导出，背景透明。
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 gap-1" onClick={handleRemoveBg} disabled={!file || isProcessing}>
                    {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {isProcessing ? 'AI 处理中…' : '立即抠图'}
                  </Button>
                  <Button variant="outline" onClick={handleReset} disabled={!file && !resultUrl} title="重置">
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <p className="text-center text-xs text-muted-foreground">使用 AI 功能表示您已了解版权免责声明</p>
          </div>

          {/* 右列 65%：画面生成效果 */}
          <div className="min-w-0">
            <Card className="h-full">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  抠图结果
                  {isProcessing && <span className="text-xs font-normal text-muted-foreground">AI 处理中…</span>}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {file && originalSize && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="max-w-[40%] truncate text-[11px]">
                      {file.name}
                    </Badge>
                    <Badge variant="outline" className="shrink-0 text-[11px]">
                      {currentScene?.name ?? ''}
                    </Badge>
                    <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                      {originalSize.w} × {originalSize.h}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto h-7 shrink-0 gap-1 px-2 text-[11px]"
                      onClick={clearImage}
                      title="清除图片"
                    >
                      <X className="h-3 w-3" />
                      清除图片
                    </Button>
                  </div>
                )}

                {!originalSrc ? (
                  <div
                    className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-lg bg-muted/30 p-8 text-center"
                  >
                    <div className="rounded-full bg-primary/10 p-4">
                      <ImageIcon className="h-7 w-7 text-primary" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">先在左侧上传一张图片</p>
                      <p className="text-xs text-muted-foreground">选个场景，点「立即抠图」，结果会显示在这里</p>
                    </div>
                  </div>
                ) : (
                  <div
                    ref={cmpRef}
                    className={`relative w-full touch-none select-none overflow-hidden rounded-lg ${
                      format === 'jpg' ? 'mx-auto max-w-[460px]' : ''
                    }`}
                    style={{ aspectRatio: cmpAspect }}
                    onPointerDown={(e) => {
                      if (!resultUrl) return;
                      draggingRef.current = true;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updatePosFromClientX(e.clientX);
                    }}
                    onPointerMove={(e) => {
                      if (draggingRef.current) updatePosFromClientX(e.clientX);
                    }}
                    onPointerUp={() => {
                      draggingRef.current = false;
                    }}
                    onPointerLeave={() => {
                      draggingRef.current = false;
                    }}
                  >
                    {/* 原图 */}
                    <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={originalSrc}
                        alt="原图"
                        draggable={false}
                        className="max-h-full max-w-full object-contain"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
                        原图
                      </span>
                    </div>
                    {/* 结果 */}
                    {resultUrl && (
                      <div className="absolute inset-0 flex items-center justify-center" style={resultLayerStyle}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resultUrl}
                          alt="抠图结果"
                          draggable={false}
                          className="object-contain"
                          style={
                            format === 'jpg'
                              ? { maxWidth: '80%', maxHeight: '80%' }
                              : { maxWidth: '100%', maxHeight: '100%' }
                          }
                        />
                        <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
                          结果
                        </span>
                      </div>
                    )}
                    {/* 对比滑块 */}
                    {resultUrl && (
                      <div
                        className="absolute bottom-0 top-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.2)]"
                        style={{ left: `${sliderPos}%` }}
                      >
                        <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-sm text-muted-foreground shadow">
                          ‹ ›
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {originalSrc && !resultUrl && (
                  <p className="text-center text-[11px] leading-snug text-muted-foreground">
                    已上传，选个场景，点「立即抠图」开始处理
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={handleDownloadPrimary}
                    disabled={!resultUrl || isDownloading}
                    className="gap-1"
                  >
                    <Download className="h-4 w-4" />
                    {format === 'jpg' ? '下载 JPG（带背景）' : '下载 PNG（透明）'}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleDownloadJpg}
                    disabled={!resultUrl || isDownloading}
                    className="gap-1"
                  >
                    <Download className="h-4 w-4" />
                    下载 JPG（带背景）
                  </Button>
                  <Button variant="outline" onClick={clearResult} disabled={!resultUrl}>
                    重新抠一张
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {format === 'jpg'
                    ? '当前导出：JPG（带背景）· 1:1 方图，四周留白 10%'
                    : '当前导出：PNG（透明）'}
                  {resultSize ? ` · 结果图 ${resultSize.w} × ${resultSize.h}` : ''}
                </p>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  拖动中间的线可以左右对比原图和结果。JPG 导出时主体居中，四周留白 10%。
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* 说明：整宽放下面 */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Star className="h-4 w-4 text-amber-500" />
              使用指南
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <Star className="h-4 w-4 text-amber-500" />
                  新版本特点
                </h4>
                <div className="space-y-3">
                  {[
                    { title: '一键去背景', desc: '上传图片自动抠，不用手动涂抹，10 秒左右出图' },
                    { title: '按场景抠', desc: '肖像、产品、宠物等 6 种场景，提示词各不相同，抠得更准' },
                    { title: '边缘精细处理', desc: '发丝、毛发边缘更干净，不留白边' },
                    { title: '透明 PNG 导出', desc: '底色透明，直接放进海报、详情页里用' },
                  ].map((f) => (
                    <div key={f.title} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                      <div>
                        <p className="text-sm font-medium">{f.title}</p>
                        <p className="text-xs leading-relaxed text-muted-foreground">{f.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <Wand2 className="h-4 w-4 text-blue-500" />
                  基本操作
                </h4>
                <div className="space-y-2.5">
                  {[
                    '上传图片（建议主体清晰、背景简单）',
                    '选个场景，点“立即抠图”，等 AI 处理',
                    '下载透明底图，或换个背景再导出',
                  ].map((step, i) => (
                    <div key={i} className="flex gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border bg-muted text-[11px]">
                        {i + 1}
                      </span>
                      <p className="text-sm leading-relaxed">{step}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <Star className="h-4 w-4 text-purple-500" />
                  使用技巧
                </h4>
                <div className="space-y-2.5">
                  {[
                    { b: '抠证件照：', t: '选证件照场景，直接换白底或蓝底' },
                    { b: '抠商品图：', t: '选产品场景，透明底放进海报直接用' },
                    { b: '边缘有残留：', t: '换个场景再抠一次，或换张背景简单点的图' },
                  ].map((tip) => (
                    <div key={tip.b} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <p className="text-sm leading-relaxed">
                        <span className="font-medium">{tip.b}</span>
                        {tip.t}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <AlertCircle className="h-4 w-4 text-orange-500" />
                  注意事项
                </h4>
                <div className="space-y-2.5">
                  <p className="rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
                    AI 抠图不是 100%：背景太杂、主体和背景颜色太接近时，边缘可能有残留，需要手动修一下。效果会不断进步，目前主打性价比，适用性还是不错的。
                  </p>
                  <p className="rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
                    上传的图片仅用于本次抠图处理；生成图请确认版权后再商用。
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Star className="h-4 w-4 text-pink-500" />
                效果示例
              </h4>
              <div className="grid grid-cols-3 gap-3">
                {['示例图 1 · 人像', '示例图 2 · 商品', '示例图 3 · 宠物'].map((label, i) => (
                  <div key={label}>
                    <div className="flex aspect-[4/3] items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
                      {label}
                    </div>
                    <p className="mt-2 text-center text-xs text-muted-foreground">示例图{i + 1}</p>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
