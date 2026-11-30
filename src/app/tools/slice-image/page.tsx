'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  Download,
  X,
  Image as ImageIcon,
  Scissors,
  Plus,
  Trash2,
  Package,
  Move,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';

interface CutLine {
  id: string;
  position: number; // 像素位置
  percentage: number; // 百分比位置
}

interface SlicePreview {
  index: number;
  dataUrl: string;
  blob: Blob;
  height: number;
  startY: number;
}

export default function SliceImagePage() {
  const [image, setImage] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [cutLines, setCutLines] = useState<CutLine[]>([]);
  const [slices, setSlices] = useState<SlicePreview[]>([]);
  const [draggingLine, setDraggingLine] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [zoom, setZoom] = useState(100); // 缩放百分比
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const dragCounterRef = useRef(0);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // 处理文件上传
  const handleFileUpload = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('请上传图片文件');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setImage(dataUrl);
      setImageName(file.name.replace(/\.[^/.]+$/, ''));
      setCutLines([]);
      setSlices([]);
      setZoom(100);
      setSelectedLineId(null);

      // 获取图片尺寸
      const img = new window.Image();
      img.onload = () => {
        setImageDimensions({ width: img.width, height: img.height });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }, []);

  // 滚动到切割线位置
  const scrollToCutLine = useCallback((position: number) => {
    if (!containerRef.current || !imageDimensions) return;
    
    const container = containerRef.current;
    const displayY = position * (zoom / 100);
    const containerRect = container.getBoundingClientRect();
    
    // 计算切割线在视口中的位置
    const lineTop = displayY;
    const lineHeight = 50; // 切割线可见区域高度
    const viewportHeight = containerRect.height;
    
    // 如果切割线不在可视区域内，滚动到切割线位置
    if (lineTop < container.scrollTop || lineTop > container.scrollTop + viewportHeight - lineHeight) {
      // 滚动到让切割线居中显示
      const scrollTo = Math.max(0, lineTop - viewportHeight / 2);
      container.scrollTo({
        top: scrollTo,
        behavior: 'smooth'
      });
    }
  }, [zoom, imageDimensions]);

  // 添加切割线
  const addCutLine = useCallback(() => {
    if (!imageDimensions) return;
    
    let newPosition: number;
    
    if (cutLines.length === 0) {
      // 第一条切割线放在顶部附近（约200像素或图片高度的10%，取较小值）
      newPosition = Math.min(200, Math.floor(imageDimensions.height * 0.1));
    } else {
      // 后续切割线放在上一条线下方50px处
      const lastLine = cutLines[cutLines.length - 1];
      newPosition = lastLine.position + 50;
      // 如果超出图片范围，则不超过图片高度
      if (newPosition >= imageDimensions.height) {
        newPosition = imageDimensions.height - 50;
      }
    }

    const newLine: CutLine = {
      id: `line-${Date.now()}`,
      position: newPosition,
      percentage: (newPosition / imageDimensions.height) * 100,
    };
    
    const newLines = [...cutLines, newLine].sort((a, b) => a.position - b.position);
    setCutLines(newLines);
    setSelectedLineId(newLine.id);
    
    // 滚动到新添加的切割线位置
    setTimeout(() => {
      scrollToCutLine(newPosition);
    }, 100);
  }, [cutLines, imageDimensions]);

  // 删除切割线
  const removeCutLine = useCallback((id: string) => {
    setCutLines(prev => prev.filter(line => line.id !== id));
    if (selectedLineId === id) {
      setSelectedLineId(null);
    }
  }, [selectedLineId]);

  // 更新切割线位置
  const updateLinePosition = useCallback((id: string, newPosition: number) => {
    if (!imageDimensions) return;
    
    const clampedPosition = Math.max(0, Math.min(imageDimensions.height, newPosition));
    const percentage = (clampedPosition / imageDimensions.height) * 100;
    
    setCutLines(prev => {
      const newLines = prev.map(line =>
        line.id === id ? { ...line, position: clampedPosition, percentage } : line
      );
      return newLines.sort((a, b) => a.position - b.position);
    });
  }, [imageDimensions]);

  // 微调切割线位置（键盘操作）
  const adjustLinePosition = useCallback((id: string, delta: number) => {
    const line = cutLines.find(l => l.id === id);
    if (line) {
      updateLinePosition(id, line.position + delta);
    }
  }, [cutLines, updateLinePosition]);

  // 键盘事件处理
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedLineId) return;
      
      const step = e.shiftKey ? 10 : 1; // Shift 键按10像素步进
      
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        adjustLinePosition(selectedLineId, -step);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        adjustLinePosition(selectedLineId, step);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeCutLine(selectedLineId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedLineId, adjustLinePosition, removeCutLine]);

  // 清空所有切割线
  const clearCutLines = useCallback(() => {
    setCutLines([]);
    setSlices([]);
    setSelectedLineId(null);
  }, []);

  // 开始拖拽
  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent, lineId: string) => {
    e.preventDefault();
    setDraggingLine(lineId);
    setSelectedLineId(lineId);
  }, []);

  // 拖拽移动
  const handleDragMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!draggingLine || !imageContainerRef.current || !imageDimensions || !imageRef.current) return;

    const container = imageContainerRef.current;
    const img = imageRef.current;
    const rect = img.getBoundingClientRect();

    let clientY: number;
    if ('touches' in e) {
      clientY = e.touches[0].clientY;
    } else {
      clientY = e.clientY;
    }

    // 计算实际像素位置
    const relativeY = clientY - rect.top;
    const scale = imageDimensions.height / rect.height;
    const pixelPosition = Math.round(relativeY * scale);

    updateLinePosition(draggingLine, pixelPosition);
  }, [draggingLine, imageDimensions, updateLinePosition]);

  // 结束拖拽
  const handleDragEnd = useCallback(() => {
    setDraggingLine(null);
  }, []);

  // 监听拖拽事件
  useEffect(() => {
    if (draggingLine) {
      window.addEventListener('mousemove', handleDragMove);
      window.addEventListener('mouseup', handleDragEnd);
      window.addEventListener('touchmove', handleDragMove);
      window.addEventListener('touchend', handleDragEnd);
    }

    return () => {
      window.removeEventListener('mousemove', handleDragMove);
      window.removeEventListener('mouseup', handleDragEnd);
      window.removeEventListener('touchmove', handleDragMove);
      window.removeEventListener('touchend', handleDragEnd);
    };
  }, [draggingLine, handleDragMove, handleDragEnd]);

  // 缩放控制
  const handleZoomIn = () => setZoom(prev => Math.min(prev + 25, 300));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 25, 25));
  const handleZoomReset = () => setZoom(100);

  // 执行切割
  const executeSlice = useCallback(async () => {
    if (!image || !imageDimensions || cutLines.length === 0) return;

    setIsProcessing(true);

    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('图片加载失败'));
        img.src = image;
      });

      const { width, height } = imageDimensions;
      const lines = [0, ...cutLines.map(l => l.position), height]; // 添加首尾边界
      const newSlices: SlicePreview[] = [];

      for (let i = 0; i < lines.length - 1; i++) {
        const startY = Math.round(lines[i]);
        const endY = Math.round(lines[i + 1]);
        const sliceHeight = endY - startY;

        if (sliceHeight <= 0) continue;

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = sliceHeight;
        const ctx = canvas.getContext('2d');

        if (!ctx) continue;

        // 绘制切片
        ctx.drawImage(
          img,
          0, startY, width, sliceHeight, // 源区域
          0, 0, width, sliceHeight // 目标区域
        );

        const dataUrl = canvas.toDataURL('image/png');
        const blob = await (await fetch(dataUrl)).blob();

        newSlices.push({
          index: i + 1,
          dataUrl,
          blob,
          height: sliceHeight,
          startY,
        });
      }

      setSlices(newSlices);
    } catch (error) {
      console.error('切割失败:', error);
      alert('切割失败，请重试');
    } finally {
      setIsProcessing(false);
    }
  }, [image, imageDimensions, cutLines]);

  // 下载单个切片
  const downloadSingleSlice = (slice: SlicePreview) => {
    saveAs(slice.blob, `${imageName}_${slice.index}.png`);
  };

  // 打包下载所有切片
  const downloadAll = async () => {
    if (slices.length === 0) return;

    const zip = new JSZip();
    slices.forEach(({ index, blob }) => {
      zip.file(`${imageName}_${index}.png`, blob);
    });

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, `${imageName}_切片.zip`);
  };

  // 重置
  const reset = () => {
    setImage(null);
    setImageName('');
    setImageDimensions(null);
    setCutLines([]);
    setSlices([]);
    setZoom(100);
    setSelectedLineId(null);
  };

  // 全局拖拽上传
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
      handleFileUpload(e.dataTransfer.files[0]);
    }
  }, [handleFileUpload]);

  // 计算显示尺寸
  const displayHeight = imageDimensions ? Math.round(imageDimensions.height * (zoom / 100)) : 0;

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
      <ToolHeader icon={Scissors} title="详情页切图" />

      <main className="container px-4 py-6 max-w-7xl">
        {/* 上传区域 */}
        {!image && (
          <Card
            className="border-2 border-dashed cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="p-4 rounded-full bg-primary/10 mb-4">
                <Upload className="h-8 w-8 text-primary" />
              </div>
              <p className="text-lg font-medium mb-2">拖拽图片到此处</p>
              <p className="text-sm text-muted-foreground mb-4">或点击选择图片</p>
              <p className="text-xs text-muted-foreground">
                支持 JPG、PNG、WebP 等常见格式，建议上传高分辨率图片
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
            if (e.target.files?.[0]) {
              handleFileUpload(e.target.files[0]);
            }
          }}
        />

        {/* 图片编辑区域 */}
        {image && imageDimensions && (
          <>
            {/* 工具栏 - 固定在导航栏下方 */}
            <div className="sticky top-16 z-40 bg-background border-b py-3 -mx-4 px-4 mb-4">
              <div className="container max-w-7xl flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm font-medium">原图</span>
                    <Badge variant="outline" className="text-xs">
                      {imageDimensions.width} × {imageDimensions.height}
                    </Badge>
                  </div>
                  
                  {/* 缩放控制 */}
                  <div className="flex items-center gap-1 border rounded-lg p-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleZoomOut}>
                      <ZoomOut className="h-4 w-4" />
                    </Button>
                    <span className="text-sm w-12 text-center">{zoom}%</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleZoomIn}>
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleZoomReset}>
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={addCutLine} className="gap-1">
                    <Plus className="h-4 w-4" />
                    添加切割线
                  </Button>
                  <Button variant="outline" size="sm" onClick={clearCutLines} className="gap-1">
                    <Trash2 className="h-4 w-4" />
                    清空
                  </Button>
                  <Button variant="ghost" size="sm" onClick={reset}>
                    重新选择
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-4">
            {/* 左侧：图片和切割线 */}
            <div className="lg:col-span-3">
              <Card>
                <CardContent className="pt-4">
                  {/* 图片容器 - 居中展示，可滚动 */}
                  <div 
                    ref={containerRef}
                    className="relative border rounded-lg bg-muted/30 overflow-auto flex justify-center"
                    style={{ maxHeight: 'calc(100vh - 220px)' }}
                  >
                    <div
                      ref={imageContainerRef}
                      className="relative inline-block"
                      style={{ 
                        width: imageDimensions.width * (zoom / 100),
                        height: displayHeight,
                      }}
                    >
                      <img
                        ref={imageRef}
                        src={image}
                        alt="原图"
                        className="block"
                        style={{
                          width: imageDimensions.width * (zoom / 100),
                          height: displayHeight,
                        }}
                        draggable={false}
                      />

                      {/* 切割线 */}
                      {cutLines.map((line) => {
                        const displayY = line.position * (zoom / 100);
                        const isSelected = selectedLineId === line.id;
                        
                        return (
                          <div
                            key={line.id}
                            className={`absolute left-0 right-0 h-1 cursor-move group ${
                              isSelected ? 'bg-red-600 z-20' : 'bg-red-500 z-10'
                            }`}
                            style={{
                              top: displayY,
                              transform: 'translateY(-50%)',
                            }}
                            onMouseDown={(e) => handleDragStart(e, line.id)}
                            onTouchStart={(e) => handleDragStart(e, line.id)}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLineId(line.id);
                            }}
                          >
                            {/* 位置标签 */}
                            <div className={`absolute -top-7 left-2 px-2 py-0.5 rounded text-xs font-mono ${
                              isSelected ? 'bg-red-600 text-white' : 'bg-white text-red-600 border border-red-500'
                            }`}>
                              Y: {Math.round(line.position)}px
                            </div>
                            
                            {/* 删除按钮 */}
                            <button
                              className="absolute -top-2 -right-2 w-5 h-5 bg-white border border-red-500 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 z-30"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeCutLine(line.id);
                              }}
                            >
                              <X className="w-3 h-3 text-red-500" />
                            </button>
                            
                            {/* 拖拽手柄 */}
                            <div className={`absolute left-1/2 -translate-x-1/2 -top-1.5 w-10 h-4 rounded flex items-center justify-center ${
                              isSelected ? 'bg-red-600' : 'bg-red-500'
                            }`}>
                              <Move className="w-3 h-3 text-white" />
                            </div>
                            
                            {/* 左右延伸线 */}
                            <div className={`absolute top-1/2 left-0 right-0 h-px ${isSelected ? 'bg-red-600' : 'bg-red-500'}`} />
                          </div>
                        );
                      })}

                      {/* 切片区域标记 */}
                      {cutLines.length > 0 && (
                        <>
                          {[0, ...cutLines.map(l => l.position), imageDimensions.height].map((pos, idx, arr) => {
                            if (idx === arr.length - 1) return null;
                            const nextPos = arr[idx + 1];
                            const heightPixels = nextPos - pos;
                            const heightPercent = (heightPixels / imageDimensions.height) * 100;
                            
                            return (
                              <div
                                key={`area-${idx}`}
                                className="absolute left-0 right-0 bg-blue-500/10 border-y border-blue-500/30 border-dashed pointer-events-none"
                                style={{
                                  top: pos * (zoom / 100),
                                  height: heightPixels * (zoom / 100),
                                }}
                              >
                                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-xs text-blue-600 font-medium bg-white/90 px-2 py-0.5 rounded shadow-sm">
                                  #{idx + 1} ({heightPixels}px)
                                </span>
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </div>

                  {/* 操作提示 */}
                  <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Move className="h-4 w-4" />
                      拖拽调整位置
                    </span>
                    <span className="flex items-center gap-1">
                      <ChevronUp className="h-4 w-4" />
                      <ChevronDown className="h-4 w-4" />
                      方向键微调 (Shift+方向键10px)
                    </span>
                    <span className="flex items-center gap-1">
                      <Trash2 className="h-4 w-4" />
                      Delete键删除
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* 切片长度 */}
              {cutLines.length > 0 && imageDimensions && (
                <Card className="mt-4">
                  <CardHeader className="py-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">切片长度</CardTitle>
                      <Badge variant="secondary">{cutLines.length + 1} 个切片</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                      {/* 计算每张切片的长度 */}
                      {(() => {
                        const positions = [0, ...cutLines.map(l => l.position), imageDimensions.height];
                        const slices = [];
                        for (let i = 0; i < positions.length - 1; i++) {
                          const start = positions[i];
                          const end = positions[i + 1];
                          const height = Math.round(end - start);
                          slices.push(
                            <div
                              key={i}
                              className={`flex flex-col items-center gap-1 p-2 rounded-lg border transition-colors ${
                                selectedLineId === cutLines[i]?.id 
                                  ? 'border-red-500 bg-red-50 dark:bg-red-950' 
                                  : 'border-border'
                              }`}
                              onClick={() => cutLines[i] && setSelectedLineId(cutLines[i].id)}
                              style={{ cursor: cutLines[i] ? 'pointer' : 'default' }}
                            >
                              <span className="text-xs text-muted-foreground">#{i + 1}</span>
                              <span className="font-mono font-medium">{height}px</span>
                            </div>
                          );
                        }
                        return slices;
                      })()}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* 切割按钮 */}
              {cutLines.length > 0 && (
                <Card className="mt-4 border-primary">
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">准备切割</p>
                        <p className="text-sm text-muted-foreground">
                          图片将被切割为 <Badge variant="secondary">{cutLines.length + 1}</Badge> 个切片
                        </p>
                      </div>
                      <Button onClick={executeSlice} disabled={isProcessing} size="lg">
                        <Scissors className="mr-2 h-4 w-4" />
                        {isProcessing ? '切割中...' : '开始切割'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* 右侧：切片预览 */}
            <div className="lg:col-span-1">
              {slices.length > 0 ? (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Package className="h-5 w-5" />
                        切片预览
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <Button variant="default" size="sm" className="w-full mb-4" onClick={downloadAll}>
                      <Download className="mr-2 h-4 w-4" />
                      打包下载全部 ({slices.length}个)
                    </Button>
                    <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                      {slices.map((slice) => (
                        <div
                          key={slice.index}
                          className="relative group border rounded-lg overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                          onClick={() => downloadSingleSlice(slice)}
                        >
                          <img
                            src={slice.dataUrl}
                            alt={`切片 ${slice.index}`}
                            className="w-full h-auto"
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                            <Download className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-medium">
                            #{slice.index}
                          </div>
                          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-mono">
                            Y:{slice.startY}px H:{slice.height}px
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground text-center mt-3">
                      点击切片可单独下载
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <Card className="border-dashed">
                  <CardContent className="py-8">
                    <div className="text-center">
                      <Scissors className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
                      <p className="text-sm font-medium">添加切割线</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        添加切割线后点击"开始切割"
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* 使用说明 */}
              <Card className="mt-4">
                <CardContent className="pt-4">
                  <h4 className="text-sm font-medium mb-2">使用说明</h4>
                  <ul className="text-xs text-muted-foreground space-y-1.5">
                    <li>1. 上传需要切割的详情页图片</li>
                    <li>2. 点击"添加切割线"添加分割线</li>
                    <li>3. 拖拽切割线调整位置</li>
                    <li>4. 使用方向键精确微调</li>
                    <li>5. 可输入精确像素位置</li>
                    <li>6. 点击"开始切割"执行切割</li>
                    <li>7. 下载单个或打包下载全部</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
          </>
        )}
      </main>
    </div>
  );
}
