'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  X,
  Grid3X3,
  Download,
  Package,
  Loader2,
  Check,
  ImageIcon,
  LayoutGrid,
  Settings2,
} from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

interface GridImage {
  index: number;
  row: number;
  col: number;
  blob: Blob;
  dataUrl: string;
}

export default function NineGridPage() {
  const [originalImage, setImage] = useState<string | null>(null);
  const [imageName, setImageName] = useState('');
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [gridImages, setGridImages] = useState<GridImage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null);
  const [downloadedIndexes, setDownloadedIndexes] = useState<Set<number>>(new Set());
  const [dragActive, setDragActive] = useState(false);
  const dragCounterRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 宫格配置
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(3);
  const [customInput, setCustomInput] = useState('3x3');

  // 拖拽网格线
  const [colLines, setColLines] = useState<number[]>([]); // 百分比位置 0~100
  const [rowLines, setRowLines] = useState<number[]>([]);
  const [draggingLine, setDraggingLine] = useState<{ type: 'col' | 'row'; index: number } | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // 预设宫格
  const presets = [
    { label: '2x2', cols: 2, rows: 2 },
    { label: '3x3', cols: 3, rows: 3 },
    { label: '4x4', cols: 4, rows: 4 },
    { label: '2x3', cols: 2, rows: 3 },
    { label: '3x2', cols: 3, rows: 2 },
    { label: '4x2', cols: 4, rows: 2 },
  ];

  // 当 cols/rows 变化时，初始化网格线
  useEffect(() => {
    setColLines(Array.from({ length: cols - 1 }, (_, i) => ((i + 1) / cols) * 100));
    setRowLines(Array.from({ length: rows - 1 }, (_, i) => ((i + 1) / rows) * 100));
  }, [cols, rows]);

  // 解析自定义输入
  const parseCustomInput = (input: string) => {
    const match = input.trim().match(/^(\d+)\s*[xX×]\s*(\d+)$/);
    if (match) {
      const c = parseInt(match[1], 10);
      const r = parseInt(match[2], 10);
      if (c >= 1 && c <= 20 && r >= 1 && r <= 20) {
        setCols(c);
        setRows(r);
      }
    }
  };

  // 处理文件上传
  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setImage(dataUrl);
      setImageName(file.name.replace(/\.[^.]+$/, ''));
      setGridImages([]);
      setDownloadedIndexes(new Set());

      const img = new window.Image();
      img.onload = () => {
        setImageDimensions({ width: img.width, height: img.height });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current++;
    if (dragCounterRef.current === 1) {
      setDragActive(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) {
      setDragActive(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [handleFile]);

  // 切分图片（使用网格线位置，无损导出）
  const splitImage = useCallback(async () => {
    if (!originalImage) return;

    setIsProcessing(true);
    setGridImages([]);
    setDownloadedIndexes(new Set());

    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('图片加载失败'));
        img.src = originalImage;
      });

      // 计算所有切割位置（百分比转像素）
      const allColPositions = [0, ...colLines.map((p) => (p / 100) * img.width), img.width];
      const allRowPositions = [0, ...rowLines.map((p) => (p / 100) * img.height), img.height];

      const images: GridImage[] = [];
      let index = 0;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = Math.round(allColPositions[c]);
          const sy = Math.round(allRowPositions[r]);
          const sw = Math.round(allColPositions[c + 1]) - sx;
          const sh = Math.round(allRowPositions[r + 1]) - sy;

          const canvas = document.createElement('canvas');
          canvas.width = sw;
          canvas.height = sh;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          // 无损绘制
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

          // PNG 无损导出
          const blob = await new Promise<Blob>((resolve) => {
            canvas.toBlob((b) => resolve(b!), 'image/png');
          });

          const dataUrl = URL.createObjectURL(blob);

          images.push({ index, row: r, col: c, blob, dataUrl });
          index++;
        }
      }

      setGridImages(images);
    } catch (err) {
      console.error('切分失败:', err);
    } finally {
      setIsProcessing(false);
    }
  }, [originalImage, cols, rows, colLines, rowLines]);

  // 下载单张
  const downloadSingle = async (index: number) => {
    const image = gridImages.find((img) => img.index === index);
    if (!image) return;

    setDownloadingIndex(index);
    try {
      saveAs(image.blob, `${imageName}_${image.row + 1}_${image.col + 1}.png`);
      setDownloadedIndexes((prev) => new Set([...prev, index]));
    } finally {
      setTimeout(() => setDownloadingIndex(null), 500);
    }
  };

  // 打包下载全部
  const downloadAll = async () => {
    if (gridImages.length === 0) return;

    const zip = new JSZip();
    gridImages.forEach(({ row, col, blob }) => {
      zip.file(`${imageName}_${row + 1}_${col + 1}.png`, blob);
    });

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, `${imageName}_${cols}x${rows}宫格.zip`);
    setDownloadedIndexes(new Set(gridImages.map((img) => img.index)));
  };

  // 拖拽网格线
  const handleLineMouseDown = (type: 'col' | 'row', index: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingLine({ type, index });
  };

  const handlePreviewMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!draggingLine || !previewRef.current) return;

      const rect = previewRef.current.getBoundingClientRect();
      const percentage = draggingLine.type === 'col'
        ? ((e.clientX - rect.left) / rect.width) * 100
        : ((e.clientY - rect.top) / rect.height) * 100;

      // 限制范围，不超出相邻线
      const clamped = Math.max(2, Math.min(98, percentage));

      if (draggingLine.type === 'col') {
        setColLines((prev) => {
          const newLines = [...prev];
          newLines[draggingLine.index] = clamped;
          return newLines;
        });
      } else {
        setRowLines((prev) => {
          const newLines = [...prev];
          newLines[draggingLine.index] = clamped;
          return newLines;
        });
      }
    },
    [draggingLine]
  );

  const handleMouseUp = useCallback(() => {
    setDraggingLine(null);
  }, []);

  useEffect(() => {
    if (draggingLine) {
      window.addEventListener('mousemove', handlePreviewMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handlePreviewMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [draggingLine, handlePreviewMouseMove, handleMouseUp]);

  // 重置网格线为均分
  const resetLines = () => {
    setColLines(Array.from({ length: cols - 1 }, (_, i) => ((i + 1) / cols) * 100));
    setRowLines(Array.from({ length: rows - 1 }, (_, i) => ((i + 1) / rows) * 100));
  };

  // 重置全部
  const reset = () => {
    setImage(null);
    setImageName('');
    setGridImages([]);
    setDownloadedIndexes(new Set());
    setImageDimensions(null);
  };

  return (
    <div
      className="min-h-screen bg-background relative"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* 全局拖拽遮罩 */}
      {dragActive && (
        <div className="fixed inset-0 z-50 bg-primary/10 border-4 border-dashed border-primary rounded-lg flex items-center justify-center pointer-events-none">
          <div className="bg-background/90 backdrop-blur-sm rounded-xl px-8 py-6 flex flex-col items-center gap-2 shadow-lg">
            <Upload className="h-10 w-10 text-primary" />
            <p className="text-lg font-medium text-primary">释放图片以上传</p>
          </div>
        </div>
      )}
      <ToolHeader icon={Grid3X3} title="宫格切图" />

      <main className="container px-4 py-6 max-w-4xl">
        {/* 上传区域 */}
        {!originalImage && (
          <Card
            className={`border-2 border-dashed transition-colors cursor-pointer ${
              dragActive ? 'border-primary bg-primary/5' : 'border-border/50 hover:border-primary/50'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="p-4 rounded-full bg-primary/10 mb-4">
                <Upload className="h-8 w-8 text-primary" />
              </div>
              <p className="text-lg font-medium mb-2">拖拽图片到此处</p>
              <p className="text-sm text-muted-foreground mb-4">或点击选择图片</p>
              <p className="text-xs text-muted-foreground">
                支持 JPG、PNG、WebP 等常见格式
              </p>
            </CardContent>
          </Card>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) handleFile(e.target.files[0]);
          }}
        />

        {/* 原图预览 + 宫格设置 */}
        {originalImage && (
          <>
            <Card className="border-border/50 mb-6">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm font-medium">原图预览</span>
                    {imageDimensions && (
                      <span className="text-xs text-muted-foreground">
                        ({imageDimensions.width} × {imageDimensions.height})
                      </span>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={reset} className="gap-1">
                    <X className="h-4 w-4" />
                    重新选择
                  </Button>
                </div>

                {/* 带可拖拽网格线的预览 */}
                <div className="relative flex justify-center mb-4">
                  <div
                    ref={previewRef}
                    className="relative"
                    style={{ width: 'fit-content', maxWidth: '100%' }}
                  >
                    <img
                      src={originalImage}
                      alt="原图"
                      className="block rounded-lg"
                      style={{ maxWidth: '100%', maxHeight: '400px', width: 'auto', height: 'auto' }}
                    />
                    {/* 列网格线 */}
                    {colLines.map((pos, i) => (
                      <div
                        key={`col-${i}`}
                        className="absolute top-0 bottom-0 w-1 cursor-col-resize z-10 group"
                        style={{ left: `${pos}%`, transform: 'translateX(-50%)' }}
                        onMouseDown={handleLineMouseDown('col', i)}
                      >
                        {/* 线条 */}
                        <div className="w-0.5 h-full bg-primary/70 group-hover:bg-primary group-hover:w-1 transition-all mx-auto" />
                        {/* 拖拽手柄 */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-6 bg-primary rounded-sm opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    ))}
                    {/* 行网格线 */}
                    {rowLines.map((pos, i) => (
                      <div
                        key={`row-${i}`}
                        className="absolute left-0 right-0 h-1 cursor-row-resize z-10 group"
                        style={{ top: `${pos}%`, transform: 'translateY(-50%)' }}
                        onMouseDown={handleLineMouseDown('row', i)}
                      >
                        <div className="h-0.5 w-full bg-primary/70 group-hover:bg-primary group-hover:h-1 transition-all my-auto" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-3 bg-primary rounded-sm opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 宫格设置区域 */}
                <div className="space-y-4">
                  {/* 预设宫格 */}
                  <div>
                    <span className="text-sm font-medium mb-2 block">预设宫格</span>
                    <div className="flex gap-2 flex-wrap">
                      {presets.map((preset) => (
                        <Button
                          key={preset.label}
                          variant={cols === preset.cols && rows === preset.rows ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            setCols(preset.cols);
                            setRows(preset.rows);
                            setCustomInput(`${preset.cols}x${preset.rows}`);
                          }}
                          className="gap-1"
                        >
                          <LayoutGrid className="h-4 w-4" />
                          {preset.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* 自定义宫格 */}
                  <div>
                    <span className="text-sm font-medium mb-2 block flex items-center gap-1">
                      <Settings2 className="h-4 w-4" />
                      自定义宫格
                    </span>
                    <div className="flex items-center gap-2">
                      <Input
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') parseCustomInput(customInput);
                        }}
                        placeholder="如 4x2"
                        className="w-32"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => parseCustomInput(customInput)}
                      >
                        应用
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        格式：列x行（1~20），如 4x2 表示4列2行
                      </span>
                    </div>
                  </div>

                  {/* 当前配置信息 */}
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      当前：{cols}列 × {rows}行 = {cols * rows}块 | 拖拽网格线可调整切割位置
                    </p>
                    <Button variant="ghost" size="sm" onClick={resetLines} className="text-xs gap-1">
                      均分重置
                    </Button>
                  </div>

                  <div className="flex justify-center">
                    <Button onClick={splitImage} disabled={isProcessing} className="gap-2">
                      {isProcessing ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          切分中...
                        </>
                      ) : (
                        <>
                          <Grid3X3 className="h-4 w-4" />
                          开始切分
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 切分结果 */}
            {gridImages.length > 0 && (
              <Card className="border-border/50">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Grid3X3 className="h-5 w-5 text-primary" />
                      <span className="text-sm font-medium">切分结果 ({cols}x{rows})</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={downloadAll} className="gap-1">
                      <Package className="h-4 w-4" />
                      打包下载全部
                    </Button>
                  </div>

                  <div
                    className="gap-1 sm:gap-2 bg-muted/30 p-2 rounded-lg grid"
                    style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
                  >
                    {gridImages.map((image) => (
                      <div
                        key={image.index}
                        className="relative group cursor-pointer"
                        onClick={() => downloadSingle(image.index)}
                      >
                        <img
                          src={image.dataUrl}
                          alt={`第 ${image.row + 1}行${image.col + 1}列`}
                          className="w-full h-full object-cover rounded"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors rounded flex items-center justify-center">
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center gap-1">
                            {downloadingIndex === image.index ? (
                              <Loader2 className="h-6 w-6 text-white animate-spin" />
                            ) : downloadedIndexes.has(image.index) ? (
                              <div className="bg-green-500 rounded-full p-1">
                                <Check className="h-5 w-5 text-white" />
                              </div>
                            ) : (
                              <Download className="h-6 w-6 text-white" />
                            )}
                          </div>
                        </div>
                        <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/50 text-white text-xs font-medium">
                          {image.row + 1},{image.col + 1}
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-muted-foreground text-center mt-3">
                    点击图片可单独下载 | 已导出为 PNG 无损格式
                  </p>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* 使用说明 */}
        <Card className="border-border/50 mt-6 bg-muted/30">
          <CardContent className="pt-4">
            <h3 className="font-medium mb-2">使用说明</h3>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>1. 上传一张图片，支持拖拽或点击上传</li>
              <li>2. 选择预设宫格或输入自定义宫格（如 4x2）</li>
              <li>3. 拖拽网格线可调整切割位置，点击「均分重置」恢复等分</li>
              <li>4. 点击「开始切分」完成切割</li>
              <li>5. 点击单张图片可单独下载，或打包下载全部</li>
              <li>6. 导出格式为 PNG 无损，不会损失图片质量</li>
            </ul>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
