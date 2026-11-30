'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToolHeader } from '@/components/tool-header';
import { QrCode, Download, RefreshCw, Copy, Check } from 'lucide-react';
import QRCode from 'qrcode';
import { toast } from 'sonner';

// 容错级别选项
const ERROR_CORRECTION_LEVELS = [
  { value: 'L', label: 'L - 7%', description: '可恢复约7%的数据' },
  { value: 'M', label: 'M - 15%', description: '可恢复约15%的数据' },
  { value: 'Q', label: 'Q - 25%', description: '可恢复约25%的数据' },
  { value: 'H', label: 'H - 30%', description: '可恢复约30%的数据' },
];

// 预设颜色
const PRESET_COLORS = [
  { name: '经典黑', fg: '#000000', bg: '#ffffff' },
  { name: '深蓝', fg: '#1e3a5f', bg: '#ffffff' },
  { name: '玫红', fg: '#e11d48', bg: '#ffffff' },
  { name: '翠绿', fg: '#059669', bg: '#ffffff' },
  { name: '紫罗兰', fg: '#7c3aed', bg: '#ffffff' },
  { name: '橙色', fg: '#ea580c', bg: '#ffffff' },
  { name: '深色背景', fg: '#ffffff', bg: '#1f2937' },
  { name: '渐变蓝', fg: '#3b82f6', bg: '#eff6ff' },
];

export default function QRCodePage() {
  const [text, setText] = useState('https://example.com');
  const [size, setSize] = useState(300);
  const [errorLevel, setErrorLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [margin, setMargin] = useState(2);
  const [dataUrl, setDataUrl] = useState('');
  const [svgString, setSvgString] = useState('');
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // 生成二维码
  const generateQRCode = useCallback(async () => {
    if (!text.trim()) {
      setDataUrl('');
      setSvgString('');
      return;
    }

    setIsGenerating(true);
    try {
      // 生成 PNG Data URL
      const url = await QRCode.toDataURL(text.trim(), {
        width: size,
        margin: margin,
        color: {
          dark: fgColor,
          light: bgColor,
        },
        errorCorrectionLevel: errorLevel,
      });
      setDataUrl(url);

      // 生成 SVG
      const svg = await QRCode.toString(text.trim(), {
        type: 'svg',
        width: size,
        margin: margin,
        color: {
          dark: fgColor,
          light: bgColor,
        },
        errorCorrectionLevel: errorLevel,
      });
      setSvgString(svg);
    } catch (err) {
      console.error('生成二维码失败:', err);
      toast.error('生成二维码失败，请检查输入内容');
    } finally {
      setIsGenerating(false);
    }
  }, [text, size, margin, fgColor, bgColor, errorLevel]);

  // 实时生成
  useEffect(() => {
    const timer = setTimeout(generateQRCode, 300);
    return () => clearTimeout(timer);
  }, [generateQRCode]);

  // 下载 PNG
  const downloadPNG = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `qrcode-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
    toast.success('PNG 已下载');
  };

  // 下载 SVG
  const downloadSVG = () => {
    if (!svgString) return;
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `qrcode-${Date.now()}.svg`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('SVG 已下载');
  };

  // 复制到剪贴板
  const copyToClipboard = async () => {
    if (!dataUrl) return;
    try {
      // 将 Data URL 转换为 Blob
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopied(true);
      toast.success('已复制到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('复制失败');
    }
  };

  // 应用预设颜色
  const applyPreset = (fg: string, bg: string) => {
    setFgColor(fg);
    setBgColor(bg);
  };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={QrCode} title="二维码生成" />

      <main className="container px-4 py-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* 输入区域 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">输入内容</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="输入网址、文本或任意内容..."
                className="min-h-[100px] resize-none"
              />
              <p className="text-xs text-muted-foreground mt-2">
                支持网址、文本、电话、邮箱、WiFi 等任意内容
              </p>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-6">
            {/* 设置区域 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">二维码设置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* 尺寸设置 */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>尺寸</Label>
                    <span className="text-sm text-muted-foreground">{size} x {size} px</span>
                  </div>
                  <Slider
                    value={[size]}
                    onValueChange={([v]) => setSize(v)}
                    min={100}
                    max={800}
                    step={50}
                    className="w-full"
                  />
                </div>

                {/* 容错级别 */}
                <div className="space-y-2">
                  <Label>容错级别</Label>
                  <Select value={errorLevel} onValueChange={(v) => setErrorLevel(v as 'L' | 'M' | 'Q' | 'H')}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ERROR_CORRECTION_LEVELS.map((level) => (
                        <SelectItem key={level.value} value={level.value}>
                          <div>
                            <span className="font-medium">{level.label}</span>
                            <span className="text-xs text-muted-foreground ml-2">
                              {level.description}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* 边距设置 */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>边距</Label>
                    <span className="text-sm text-muted-foreground">{margin} 模块</span>
                  </div>
                  <Slider
                    value={[margin]}
                    onValueChange={([v]) => setMargin(v)}
                    min={0}
                    max={10}
                    step={1}
                    className="w-full"
                  />
                </div>

                {/* 颜色设置 */}
                <div className="space-y-3">
                  <Label>颜色设置</Label>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">前景色</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          value={fgColor}
                          onChange={(e) => setFgColor(e.target.value)}
                          className="w-12 h-10 p-1 cursor-pointer"
                        />
                        <Input
                          type="text"
                          value={fgColor}
                          onChange={(e) => setFgColor(e.target.value)}
                          className="flex-1"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">背景色</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          value={bgColor}
                          onChange={(e) => setBgColor(e.target.value)}
                          className="w-12 h-10 p-1 cursor-pointer"
                        />
                        <Input
                          type="text"
                          value={bgColor}
                          onChange={(e) => setBgColor(e.target.value)}
                          className="flex-1"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 预设颜色 */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">快速选择配色</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {PRESET_COLORS.map((preset) => (
                      <button
                        key={preset.name}
                        onClick={() => applyPreset(preset.fg, preset.bg)}
                        className="flex items-center gap-1.5 px-2 py-1.5 rounded-md border hover:bg-muted transition-colors text-xs"
                      >
                        <div
                          className="w-4 h-4 rounded border"
                          style={{ backgroundColor: preset.bg }}
                        >
                          <div
                            className="w-2 h-2 m-0.5 rounded-sm"
                            style={{ backgroundColor: preset.fg }}
                          />
                        </div>
                        <span className="truncate">{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 预览区域 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">预览</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-center bg-muted/50 rounded-lg p-6 min-h-[320px]">
                  {isGenerating ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <RefreshCw className="h-5 w-5 animate-spin" />
                      <span>生成中...</span>
                    </div>
                  ) : dataUrl ? (
                    <img
                      src={dataUrl}
                      alt="QR Code"
                      className="max-w-full max-h-[280px] rounded shadow-sm"
                    />
                  ) : (
                    <div className="text-muted-foreground text-center">
                      <QrCode className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>输入内容生成二维码</p>
                    </div>
                  )}
                </div>

                {/* 操作按钮 */}
                <div className="flex flex-wrap gap-2 justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyToClipboard}
                    disabled={!dataUrl}
                  >
                    {copied ? (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        已复制
                      </>
                    ) : (
                      <>
                        <Copy className="mr-2 h-4 w-4" />
                        复制图片
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadPNG}
                    disabled={!dataUrl}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    下载 PNG
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadSVG}
                    disabled={!svgString}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    下载 SVG
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 使用提示 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">使用提示</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-3 gap-4 text-sm text-muted-foreground">
                <div className="space-y-1">
                  <p className="font-medium text-foreground">容错级别说明</p>
                  <p>容错级别越高，二维码即使部分遮挡也能识别。建议添加 Logo 时选择 H 级别。</p>
                </div>
                <div className="space-y-1">
                  <p className="font-medium text-foreground">内容长度</p>
                  <p>二维码能编码的内容有限，内容越长二维码越复杂。建议控制内容在 500 字符以内。</p>
                </div>
                <div className="space-y-1">
                  <p className="font-medium text-foreground">颜色对比</p>
                  <p>建议前景色与背景色保持高对比度，确保二维码可被正常扫描识别。</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
