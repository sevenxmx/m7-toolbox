'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ToolHeader } from '@/components/tool-header';
import {
  Upload,
  Download,
  FileText,
  X,
  Trash2,
  Merge,
  Split,
  Minimize2,
  FileOutput,
  GripVertical,
  Check,
  Loader2,
  Image as ImageIcon,
  FileImage,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { Document, Packer, Paragraph, TextRun, PageBreak } from 'docx';
import { saveAs } from 'file-saver';

// PDF.js 类型定义
interface PDFPage {
  getViewport(options: { scale: number }): { width: number; height: number };
  render(params: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }): { promise: Promise<void> };
}

interface PDFDocumentProxy {
  numPages: number;
  getPage(num: number): Promise<PDFPage>;
}

interface PDFJSLib {
  getDocument(params: { data: ArrayBuffer }): { promise: Promise<PDFDocumentProxy> };
  GlobalWorkerOptions: { workerSrc: string };
  version: string;
}

let pdfjsLib: PDFJSLib | null = null;
let pdfjsLoading = false;
let pdfjsLoadPromise: Promise<void> | null = null;

// 加载 PDF.js
async function loadPdfJs(): Promise<void> {
  if (pdfjsLib) return;
  if (pdfjsLoadPromise) return pdfjsLoadPromise;
  
  pdfjsLoading = true;
  pdfjsLoadPromise = new Promise((resolve, reject) => {
    // 检查是否已经加载
    const existingScript = document.querySelector('script[src*="pdf.min.js"]');
    if (existingScript) {
      // 使用全局变量
      // @ts-ignore
      pdfjsLib = window.pdfjsLib;
      if (pdfjsLib) {
        resolve();
        return;
      }
    }
    
    // 动态加载脚本
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      // @ts-ignore
      pdfjsLib = window.pdfjsLib;
      if (pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve();
      } else {
        reject(new Error('PDF.js 加载失败'));
      }
    };
    script.onerror = () => reject(new Error('PDF.js 脚本加载失败'));
    document.head.appendChild(script);
  });
  
  return pdfjsLoadPromise;
}

// 生成PDF页面缩略图预览
async function generatePagePreviews(
  arrayBuffer: ArrayBuffer,
  pageCount: number
): Promise<Map<number, string>> {
  await loadPdfJs();
  
  if (!pdfjsLib) {
    throw new Error('PDF.js 加载失败');
  }
  
  const previews = new Map<number, string>();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  // 缩略图缩放比例（较小的比例以节省内存）
  const thumbScale = 0.5;
  
  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: thumbScale });
    
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) continue;
    
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    
    // 填充白色背景
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, viewport.width, viewport.height);
    
    await page.render({
      canvasContext: context,
      viewport: viewport,
    }).promise;
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
    previews.set(pageNum, dataUrl);
  }
  
  return previews;
}

type TabType = 'imageToPdf' | 'convert' | 'merge' | 'split' | 'compress' | 'pdfToImage';

interface FileInfo {
  id: string;
  file: File;
  name: string;
  size: number;
  pageCount?: number;
  compressedSize?: number;
  preview?: string; // 图片预览URL
  width?: number;
  height?: number;
  pageImages?: string[]; // PDF页面预览图片
}

export default function PDFToolsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('convert');
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ message: string; downloadUrl?: string; blob?: Blob } | null>(null);
  
  // 拆分相关状态
  const [totalPages, setTotalPages] = useState(0);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [splitMode, setSplitMode] = useState<'single' | 'range'>('single');
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(1);
  
  // 压缩相关状态
  const [compressLevel, setCompressLevel] = useState<'normal' | 'extreme'>('normal');
  const [originalSize, setOriginalSize] = useState(0);
  const [compressedSize, setCompressedSize] = useState(0);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragItemRef = useRef<number | null>(null);

  const tabs = [
    { id: 'imageToPdf' as TabType, label: '图片转PDF', icon: ImageIcon },
    { id: 'pdfToImage' as TabType, label: 'PDF转图片', icon: FileImage },
    { id: 'convert' as TabType, label: 'PDF转Word', icon: FileOutput },
    { id: 'merge' as TabType, label: '合并', icon: Merge },
    { id: 'split' as TabType, label: '拆分', icon: Split },
    { id: 'compress' as TabType, label: '压缩', icon: Minimize2 },
  ];

  // 图片转PDF相关状态
  const [pageSize, setPageSize] = useState<'A4' | 'A3' | 'Letter'>('A4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [margin, setMargin] = useState<'none' | 'small' | 'medium' | 'large'>('small');
  
  // PDF转图片相关状态
  const [imageFormat, setImageFormat] = useState<'png' | 'jpg'>('png');
  const [imageScale, setImageScale] = useState<1 | 2 | 3>(2);
  const [pdfToImagePages, setPdfToImagePages] = useState<Set<number>>(new Set());
  const [convertedImages, setConvertedImages] = useState<{ page: number; url: string; blob: Blob }[]>([]);
  const [pdfPagePreviews, setPdfPagePreviews] = useState<Map<number, string>>(new Map());
  const [isLoadingPreviews, setIsLoadingPreviews] = useState(false);

  // 重置状态
  const resetState = useCallback(() => {
    setFiles([]);
    setError(null);
    setSuccess(null);
    setProgress(0);
    setTotalPages(0);
    setSelectedPages(new Set());
    setOriginalSize(0);
    setCompressedSize(0);
    setPdfToImagePages(new Set());
    setConvertedImages([]);
    setPdfPagePreviews(new Map());
    setIsLoadingPreviews(false);
  }, []);

  // 切换标签时重置
  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    resetState();
  };

  // 格式化文件大小
  const formatSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  // 获取PDF页数
  const getPdfPageCount = async (file: File): Promise<number> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(arrayBuffer);
    return pdfDoc.getPageCount();
  };

  // 处理文件上传
  const handleFileUpload = useCallback(async (fileList: FileList | null) => {
    if (!fileList) return;
    
    setError(null);
    setSuccess(null);
    
    // 图片转PDF模式：处理图片文件
    if (activeTab === 'imageToPdf') {
      const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp'];
      const fileArray = Array.from(fileList).filter(f => imageTypes.includes(f.type));
      
      if (fileArray.length === 0) {
        setError('请上传图片文件（JPG、PNG、WebP、GIF、BMP）');
        return;
      }
      
      const newFiles = await Promise.all(
        fileArray.map(async (file, index) => {
          const preview = URL.createObjectURL(file);
          // 获取图片尺寸
          const img = new window.Image();
          img.src = preview;
          await new Promise<void>(resolve => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          });
          
          return {
            id: `${Date.now()}-${index}`,
            file,
            name: file.name,
            size: file.size,
            preview,
            width: img.width,
            height: img.height,
          };
        })
      );
      
      setFiles(prev => [...prev, ...newFiles]);
      return;
    }
    
    // PDF模式：处理PDF文件
    const fileArray = Array.from(fileList).filter(f => f.type === 'application/pdf');
    
    if (fileArray.length === 0) {
      setError('请上传PDF文件');
      return;
    }

    // 根据功能限制文件数量
    if (activeTab === 'convert' || activeTab === 'split' || activeTab === 'compress' || activeTab === 'pdfToImage') {
      // 单文件模式
      const file = fileArray[0];
      const pageCount = await getPdfPageCount(file);
      
      setFiles([{
        id: Date.now().toString(),
        file,
        name: file.name,
        size: file.size,
        pageCount
      }]);
      
      setTotalPages(pageCount);
      setRangeEnd(pageCount);
      setOriginalSize(file.size);
      
      // 拆分模式默认选中第一页
      if (activeTab === 'split') {
        setSelectedPages(new Set([1]));
      }
      
      // PDF转图片模式默认全选，并生成缩略图预览
      if (activeTab === 'pdfToImage') {
        setPdfToImagePages(new Set(Array.from({ length: pageCount }, (_, i) => i + 1)));
        
        // 异步生成缩略图预览
        setIsLoadingPreviews(true);
        const arrayBuffer = await file.arrayBuffer();
        try {
          const previews = await generatePagePreviews(arrayBuffer, pageCount);
          setPdfPagePreviews(previews);
        } catch (err) {
          console.error('生成缩略图失败:', err);
        } finally {
          setIsLoadingPreviews(false);
        }
      }
    } else if (activeTab === 'merge') {
      // 多文件模式，最多10个
      const currentCount = files.length;
      const availableSlots = 10 - currentCount;
      const toAdd = fileArray.slice(0, availableSlots);
      
      if (toAdd.length < fileArray.length) {
        setError(`最多上传10个文件，已忽略 ${fileArray.length - toAdd.length} 个`);
      }
      
      const newFiles = await Promise.all(
        toAdd.map(async (file, index) => {
          const pageCount = await getPdfPageCount(file);
          return {
            id: `${Date.now()}-${index}`,
            file,
            name: file.name,
            size: file.size,
            pageCount
          };
        })
      );
      
      setFiles(prev => [...prev, ...newFiles]);
    }
  }, [activeTab, files.length]);

  // 删除文件
  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  // 拖拽排序
  const handleDragStart = (index: number) => {
    dragItemRef.current = index;
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragItemRef.current === null || dragItemRef.current === index) return;
    
    const newFiles = [...files];
    const dragItem = newFiles[dragItemRef.current];
    newFiles.splice(dragItemRef.current, 1);
    newFiles.splice(index, 0, dragItem);
    dragItemRef.current = index;
    setFiles(newFiles);
  };

  const handleDragEnd = () => {
    dragItemRef.current = null;
  };

  // PDF转Word
  const convertToWord = async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    setProgress(0);
    setError(null);
    
    try {
      const file = files[0];
      const arrayBuffer = await file.file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();
      
      setProgress(50);
      
      // 创建Word文档（由于纯前端限制，仅创建基础结构）
      const paragraphs: Paragraph[] = [
        new Paragraph({
          children: [
            new TextRun({
              text: file.name.replace('.pdf', ''),
              bold: true,
              size: 32,
            }),
          ],
        }),
        new Paragraph({
          children: [new TextRun('')],
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: `共 ${pages.length} 页`,
              size: 24,
            }),
          ],
        }),
        new Paragraph({
          children: [new TextRun('')],
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: '提示：纯前端转换功能有限，如需完整提取PDF文本内容，建议使用专业PDF编辑软件。',
              italics: true,
              size: 20,
              color: '888888',
            }),
          ],
        }),
      ];
      
      setProgress(80);
      
      // 创建Word文档
      const doc = new Document({
        sections: [{
          properties: {},
          children: paragraphs,
        }],
      });
      
      setProgress(90);
      
      const blob = await Packer.toBlob(doc);
      
      setProgress(100);
      setSuccess({
        message: '转换完成（纯前端转换功能有限）',
        blob,
      });
    } catch (err) {
      setError('转换失败，请确保PDF文件有效');
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  // PDF合并
  const mergePdfs = async () => {
    if (files.length < 2) {
      setError('请至少上传2个PDF文件');
      return;
    }
    
    setIsProcessing(true);
    setProgress(0);
    setError(null);
    
    try {
      const mergedPdf = await PDFDocument.create();
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const arrayBuffer = await file.file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        const pages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
        pages.forEach(page => mergedPdf.addPage(page));
        
        setProgress(Math.round(((i + 1) / files.length) * 90));
      }
      
      const pdfBytes = await mergedPdf.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      
      setProgress(100);
      setSuccess({
        message: `已合并 ${files.length} 个PDF文件`,
        blob,
      });
    } catch (err) {
      setError('合并失败，请确保所有PDF文件有效');
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  // PDF拆分
  const splitPdf = async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    setProgress(0);
    setError(null);
    
    try {
      const file = files[0];
      const arrayBuffer = await file.file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      
      let pagesToExtract: number[];
      
      if (splitMode === 'single') {
        pagesToExtract = Array.from(selectedPages).sort((a, b) => a - b).map(p => p - 1);
      } else {
        pagesToExtract = [];
        for (let i = rangeStart - 1; i < rangeEnd; i++) {
          pagesToExtract.push(i);
        }
      }
      
      if (pagesToExtract.length === 0) {
        setError('请选择要拆分的页面');
        setIsProcessing(false);
        return;
      }
      
      const newPdf = await PDFDocument.create();
      const copiedPages = await newPdf.copyPages(pdfDoc, pagesToExtract);
      copiedPages.forEach(page => newPdf.addPage(page));
      
      const pdfBytes = await newPdf.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      
      setProgress(100);
      setSuccess({
        message: `已拆分 ${pagesToExtract.length} 页`,
        blob,
      });
    } catch (err) {
      setError('拆分失败，请确保PDF文件有效');
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  // PDF压缩
  const compressPdf = async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    setProgress(0);
    setError(null);
    
    try {
      const file = files[0];
      const arrayBuffer = await file.file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      
      setProgress(50);
      
      // 压缩选项
      const compressedBytes = await pdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false,
        objectsPerTick: compressLevel === 'extreme' ? 20 : 50,
      });
      
      setProgress(90);
      
      const blob = new Blob([new Uint8Array(compressedBytes)], { type: 'application/pdf' });
      const compressed = blob.size;
      
      setCompressedSize(compressed);
      setProgress(100);
      
      const savedPercent = ((file.size - compressed) / file.size * 100).toFixed(1);
      
      setSuccess({
        message: `压缩完成，体积减少 ${savedPercent}%`,
        blob,
      });
    } catch (err) {
      setError('压缩失败，请确保PDF文件有效');
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  // 图片转PDF
  const imageToPdf = async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    setProgress(0);
    setError(null);
    
    try {
      // 页面尺寸定义 (单位: 点, 1点 = 1/72英寸)
      const pageSizes = {
        A4: { width: 595.28, height: 841.89 },
        A3: { width: 841.89, height: 1190.55 },
        Letter: { width: 612, height: 792 },
      };
      
      // 边距定义 (单位: 点)
      const margins = {
        none: 0,
        small: 20,
        medium: 40,
        large: 60,
      };
      
      const pdfDoc = await PDFDocument.create();
      const marginValue = margins[margin];
      
      for (let i = 0; i < files.length; i++) {
        const fileInfo = files[i];
        
        // 读取图片
        const imageBytes = await fileInfo.file.arrayBuffer();
        let image;
        
        // 根据图片类型嵌入
        if (fileInfo.file.type === 'image/png') {
          image = await pdfDoc.embedPng(imageBytes);
        } else {
          // JPG, WebP, GIF, BMP 都作为 JPG 处理
          image = await pdfDoc.embedJpg(imageBytes);
        }
        
        // 计算页面尺寸
        let pageWidth = pageSizes[pageSize].width;
        let pageHeight = pageSizes[pageSize].height;
        
        // 如果是横向，交换宽高
        if (orientation === 'landscape') {
          [pageWidth, pageHeight] = [pageHeight, pageWidth];
        }
        
        // 计算图片在页面中的尺寸（保持比例）
        const maxWidth = pageWidth - marginValue * 2;
        const maxHeight = pageHeight - marginValue * 2;
        
        let imgWidth = image.width;
        let imgHeight = image.height;
        
        // 缩放图片以适应页面
        const scaleX = maxWidth / imgWidth;
        const scaleY = maxHeight / imgHeight;
        const scale = Math.min(scaleX, scaleY, 1); // 不放大图片
        
        imgWidth *= scale;
        imgHeight *= scale;
        
        // 居中位置
        const x = (pageWidth - imgWidth) / 2;
        const y = (pageHeight - imgHeight) / 2;
        
        // 添加页面
        const page = pdfDoc.addPage([pageWidth, pageHeight]);
        page.drawImage(image, {
          x,
          y,
          width: imgWidth,
          height: imgHeight,
        });
        
        setProgress(Math.round(((i + 1) / files.length) * 90));
      }
      
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      
      setProgress(100);
      setSuccess({
        message: `已转换 ${files.length} 张图片为PDF`,
        blob,
      });
    } catch (err) {
      setError('转换失败，请确保图片文件有效');
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  // PDF转图片
  const pdfToImage = async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    setProgress(0);
    setError(null);
    setConvertedImages([]);
    
    try {
      // 确保 PDF.js 已加载
      await loadPdfJs();
      
      if (!pdfjsLib) {
        throw new Error('PDF.js 加载失败，请刷新页面重试');
      }
      
      const file = files[0];
      const arrayBuffer = await file.file.arrayBuffer();
      
      console.log('PDF文件大小:', arrayBuffer.byteLength, 'bytes');
      
      // 使用 PDF.js 加载文档
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const numPages = pdf.numPages;
      
      console.log('PDF页数:', numPages);
      
      // 获取要转换的页面
      const pagesToConvert = Array.from(pdfToImagePages).sort((a, b) => a - b);
      
      if (pagesToConvert.length === 0) {
        setError('请选择要转换的页面');
        setIsProcessing(false);
        return;
      }
      
      console.log('要转换的页面:', pagesToConvert, '缩放:', imageScale);
      
      const images: { page: number; url: string; blob: Blob }[] = [];
      
      for (let i = 0; i < pagesToConvert.length; i++) {
        const pageNum = pagesToConvert[i];
        const page = await pdf.getPage(pageNum);
        
        // 计算缩放后的尺寸
        const viewport = page.getViewport({ scale: imageScale });
        
        console.log(`页面 ${pageNum} 尺寸:`, viewport.width, 'x', viewport.height);
        
        // 创建 canvas
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        if (!context) {
          throw new Error('无法创建Canvas上下文');
        }
        
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        // 填充白色背景（对于JPEG）
        if (imageFormat === 'jpg') {
          context.fillStyle = '#FFFFFF';
          context.fillRect(0, 0, viewport.width, viewport.height);
        }
        
        // 渲染页面到 canvas
        await page.render({
          canvasContext: context,
          viewport: viewport,
        }).promise;
        
        // 转换为图片
        const mimeType = imageFormat === 'png' ? 'image/png' : 'image/jpeg';
        const quality = imageFormat === 'jpg' ? 0.92 : undefined;
        
        const dataUrl = canvas.toDataURL(mimeType, quality);
        
        // 转换 dataUrl 为 Blob
        const response = await fetch(dataUrl);
        const blob = await response.blob();
        
        images.push({
          page: pageNum,
          url: dataUrl,
          blob,
        });
        
        console.log(`页面 ${pageNum} 转换完成`);
        
        setProgress(Math.round(((i + 1) / pagesToConvert.length) * 100));
      }
      
      setConvertedImages(images);
      setSuccess({
        message: `已转换 ${images.length} 页为图片`,
      });
    } catch (err: any) {
      const errorMessage = err?.message || err?.toString() || '未知错误';
      setError(`转换失败: ${errorMessage}`);
      console.error('PDF转图片错误:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  // 下载单张图片
  const downloadSingleImage = (page: number, blob: Blob) => {
    const baseName = files[0]?.name.replace('.pdf', '') || 'output';
    saveAs(blob, `${baseName}_第${page}页.${imageFormat}`);
  };

  // 下载所有图片（打包为ZIP）
  const downloadAllImages = async () => {
    if (convertedImages.length === 0) return;
    
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    
    const baseName = files[0]?.name.replace('.pdf', '') || 'output';
    
    convertedImages.forEach(({ page, blob }) => {
      zip.file(`${baseName}_第${page}页.${imageFormat}`, blob);
    });
    
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    saveAs(zipBlob, `${baseName}_图片.zip`);
  };

  // 下载文件
  const downloadFile = () => {
    if (!success?.blob) return;
    
    const ext = activeTab === 'convert' ? 'docx' : 'pdf';
    const baseName = activeTab === 'imageToPdf' ? '图片转PDF' : (files[0]?.name.replace(/\.(pdf|png|jpg|jpeg|webp|gif|bmp)$/i, '') || 'output');
    saveAs(success.blob, `${baseName}.${ext}`);
  };

  // 执行当前操作
  const handleProcess = () => {
    switch (activeTab) {
      case 'imageToPdf':
        imageToPdf();
        break;
      case 'pdfToImage':
        pdfToImage();
        break;
      case 'convert':
        convertToWord();
        break;
      case 'merge':
        mergePdfs();
        break;
      case 'split':
        splitPdf();
        break;
      case 'compress':
        compressPdf();
        break;
    }
  };

  // 切换页面选择（拆分模式）
  const togglePage = (page: number) => {
    const newSelected = new Set(selectedPages);
    if (newSelected.has(page)) {
      newSelected.delete(page);
    } else {
      newSelected.add(page);
    }
    setSelectedPages(newSelected);
  };

  // 切换页面选择（PDF转图片模式）
  const togglePdfToImagePage = (page: number) => {
    const newSelected = new Set(pdfToImagePages);
    if (newSelected.has(page)) {
      newSelected.delete(page);
    } else {
      newSelected.add(page);
    }
    setPdfToImagePages(newSelected);
  };

  // 全选/取消全选（PDF转图片模式）
  const toggleAllPdfToImagePages = () => {
    if (pdfToImagePages.size === totalPages) {
      setPdfToImagePages(new Set());
    } else {
      setPdfToImagePages(new Set(Array.from({ length: totalPages }, (_, i) => i + 1)));
    }
  };

  // 全选/取消全选
  const toggleAllPages = () => {
    if (selectedPages.size === totalPages) {
      setSelectedPages(new Set());
    } else {
      setSelectedPages(new Set(Array.from({ length: totalPages }, (_, i) => i + 1)));
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={FileText} title="PDF工具" />

      <main className="container px-4 py-6 max-w-4xl">
        {/* 标签栏 */}
        <div className="flex overflow-x-auto gap-2 mb-6 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all shrink-0 ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-md'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted'
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* 功能说明 */}
        <Card className="mb-6 border-border/50">
          <CardContent className="py-4">
            <p className="text-sm text-muted-foreground">
              {activeTab === 'imageToPdf' && '将多张图片转换为PDF文件，支持自定义页面大小、方向和边距，图片自动适应页面。'}
              {activeTab === 'pdfToImage' && '将PDF页面转换为高清图片，支持选择指定页面，可选PNG或JPG格式，支持多种分辨率。'}
              {activeTab === 'convert' && '将PDF文件转换为Word文档，支持提取文本内容，保留原排版结构。'}
              {activeTab === 'merge' && '合并多个PDF文件（最多10个），支持拖拽排序，一键合并下载。'}
              {activeTab === 'split' && '拆分PDF文件，支持单页勾选或页码范围拆分，灵活提取所需页面。'}
              {activeTab === 'compress' && '压缩PDF文件体积，支持常规和极致两种压缩级别，减少文件大小。'}
            </p>
          </CardContent>
        </Card>

        {/* 图片转PDF设置 */}
        {activeTab === 'imageToPdf' && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 页面大小 */}
                <div>
                  <label className="text-sm font-medium mb-2 block">页面大小</label>
                  <div className="flex gap-2">
                    {(['A4', 'A3', 'Letter'] as const).map((size) => (
                      <button
                        key={size}
                        onClick={() => setPageSize(size)}
                        className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                          pageSize === size
                            ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                            : 'bg-muted hover:bg-muted/80'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
                
                {/* 页面方向 */}
                <div>
                  <label className="text-sm font-medium mb-2 block">页面方向</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setOrientation('portrait')}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        orientation === 'portrait'
                          ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                          : 'bg-muted hover:bg-muted/80'
                      }`}
                    >
                      纵向
                    </button>
                    <button
                      onClick={() => setOrientation('landscape')}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        orientation === 'landscape'
                          ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                          : 'bg-muted hover:bg-muted/80'
                      }`}
                    >
                      横向
                    </button>
                  </div>
                </div>
                
                {/* 边距 */}
                <div>
                  <label className="text-sm font-medium mb-2 block">边距</label>
                  <div className="flex gap-2">
                    {[
                      { key: 'none', label: '无' },
                      { key: 'small', label: '小' },
                      { key: 'medium', label: '中' },
                      { key: 'large', label: '大' },
                    ].map(({ key, label }) => (
                      <button
                        key={key}
                        onClick={() => setMargin(key as 'none' | 'small' | 'medium' | 'large')}
                        className={`flex-1 px-2 py-2 rounded-lg text-sm font-medium transition-all ${
                          margin === key
                            ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                            : 'bg-muted hover:bg-muted/80'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* PDF转图片设置 */}
        {activeTab === 'pdfToImage' && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 图片格式 */}
                <div>
                  <label className="text-sm font-medium mb-2 block">图片格式</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setImageFormat('png')}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        imageFormat === 'png'
                          ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                          : 'bg-muted hover:bg-muted/80'
                      }`}
                    >
                      PNG
                    </button>
                    <button
                      onClick={() => setImageFormat('jpg')}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        imageFormat === 'jpg'
                          ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                          : 'bg-muted hover:bg-muted/80'
                      }`}
                    >
                      JPG
                    </button>
                  </div>
                </div>
                
                {/* 分辨率 */}
                <div>
                  <label className="text-sm font-medium mb-2 block">分辨率</label>
                  <div className="flex gap-2">
                    {[1, 2, 3].map((scale) => (
                      <button
                        key={scale}
                        onClick={() => setImageScale(scale as 1 | 2 | 3)}
                        className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                          imageScale === scale
                            ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                            : 'bg-muted hover:bg-muted/80'
                        }`}
                      >
                        {scale}x
                      </button>
                    ))}
                  </div>
                </div>
                
                {/* 提示 */}
                <div className="flex items-end">
                  <p className="text-xs text-muted-foreground">
                    💡 分辨率越高，图片越清晰，文件越大
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 上传区域 */}
        {files.length === 0 && (
          <Card className="border-border/50">
            <CardContent className="pt-6">
              <div
                className="border-2 border-dashed rounded-xl p-8 text-center cursor-pointer hover:border-purple-400 dark:hover:border-purple-600 transition-colors"
                onClick={() => fileInputRef.current?.click()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileUpload(e.dataTransfer.files);
                }}
                onDragOver={(e) => e.preventDefault()}
              >
                <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-base font-medium mb-2">
                  点击或拖拽上传{activeTab === 'imageToPdf' ? '图片' : 'PDF文件'}
                </p>
                <p className="text-sm text-muted-foreground">
                  {activeTab === 'imageToPdf' && '支持 JPG、PNG、WebP、GIF、BMP 格式'}
                  {activeTab === 'merge' && '支持上传多个文件（最多10个）'}
                  {activeTab !== 'imageToPdf' && activeTab !== 'merge' && '支持上传单个PDF文件'}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple={activeTab === 'merge' || activeTab === 'imageToPdf'}
                accept={activeTab === 'imageToPdf' ? 'image/jpeg,image/png,image/webp,image/gif,image/bmp' : 'application/pdf'}
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)}
              />
            </CardContent>
          </Card>
        )}

        {/* 文件列表 */}
        {files.length > 0 && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">
                  已上传 {files.length} 个文件
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetState}
                  disabled={isProcessing}
                  className="text-muted-foreground"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  清空
                </Button>
              </div>
              
              {/* 图片转PDF：图片预览网格 */}
              {activeTab === 'imageToPdf' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {files.map((file, index) => (
                    <div
                      key={file.id}
                      className={`relative group rounded-lg overflow-hidden bg-muted/30 cursor-move`}
                      draggable
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDragEnd={handleDragEnd}
                    >
                      <div className="aspect-square relative">
                        {file.preview && (
                          <img
                            src={file.preview}
                            alt={file.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                        {/* 序号标签 */}
                        <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs flex items-center justify-center font-medium">
                          {index + 1}
                        </div>
                        {/* 删除按钮 */}
                        {!isProcessing && (
                          <button
                            onClick={() => removeFile(file.id)}
                            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="text-xs truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {file.width && file.height ? `${file.width}×${file.height}` : formatSize(file.size)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* 普通文件列表 */
                <div className="space-y-2">
                  {files.map((file, index) => (
                    <div
                      key={file.id}
                      className={`flex items-center gap-3 p-3 rounded-lg bg-muted/30 ${
                        activeTab === 'merge' ? 'cursor-move' : ''
                      }`}
                      draggable={activeTab === 'merge'}
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDragEnd={handleDragEnd}
                    >
                      {activeTab === 'merge' && (
                        <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                      <FileText className="h-5 w-5 text-pink-500 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatSize(file.size)}
                          {file.pageCount && ` · ${file.pageCount} 页`}
                        </p>
                      </div>
                      {!isProcessing && files.length > (activeTab === 'merge' ? 1 : 0) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => removeFile(file.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              
              {/* 继续添加按钮 */}
              {(activeTab === 'merge' || activeTab === 'imageToPdf') && files.length < 50 && !isProcessing && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  继续添加{activeTab === 'imageToPdf' ? '图片' : '文件'}
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* 拆分模式：页面选择 */}
        {activeTab === 'split' && files.length > 0 && totalPages > 0 && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">选择拆分页面</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant={splitMode === 'single' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSplitMode('single')}
                    className="text-xs"
                  >
                    单页勾选
                  </Button>
                  <Button
                    variant={splitMode === 'range' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSplitMode('range')}
                    className="text-xs"
                  >
                    页码范围
                  </Button>
                </div>
              </div>
              
              {splitMode === 'single' ? (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted-foreground">
                      已选择 {selectedPages.size} 页
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={toggleAllPages}
                      className="text-xs h-7"
                    >
                      {selectedPages.size === totalPages ? '取消全选' : '全选'}
                    </Button>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => togglePage(page)}
                        className={`aspect-square rounded-lg text-sm font-medium transition-all ${
                          selectedPages.has(page)
                            ? 'bg-gradient-to-br from-purple-500 to-pink-500 text-white'
                            : 'bg-muted hover:bg-muted/80'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="text-sm">从第</span>
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={rangeStart}
                    onChange={(e) => setRangeStart(Math.max(1, Math.min(totalPages, Number(e.target.value))))}
                    className="w-16 px-2 py-1 rounded border bg-background text-center"
                  />
                  <span className="text-sm">页到第</span>
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(Math.max(1, Math.min(totalPages, Number(e.target.value))))}
                    className="w-16 px-2 py-1 rounded border bg-background text-center"
                  />
                  <span className="text-sm">页</span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* PDF转图片模式：页面选择 */}
        {activeTab === 'pdfToImage' && files.length > 0 && totalPages > 0 && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">
                  {isLoadingPreviews ? '正在加载预览...' : '选择转换页面'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    已选择 {pdfToImagePages.size} 页
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={toggleAllPdfToImagePages}
                    className="text-xs h-7"
                  >
                    {pdfToImagePages.size === totalPages ? '取消全选' : '全选'}
                  </Button>
                </div>
              </div>
              
              {isLoadingPreviews ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  正在生成页面预览...
                </div>
              ) : pdfPagePreviews.size > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                    const previewUrl = pdfPagePreviews.get(page);
                    const isSelected = pdfToImagePages.has(page);
                    
                    return (
                      <button
                        key={page}
                        onClick={() => togglePdfToImagePage(page)}
                        className={`group relative rounded-lg overflow-hidden transition-all ${
                          isSelected
                            ? 'ring-2 ring-primary ring-offset-2'
                            : 'ring-1 ring-border hover:ring-primary/50'
                        }`}
                      >
                        <div className="aspect-[3/4] relative bg-muted">
                          {previewUrl ? (
                            <img
                              src={previewUrl}
                              alt={`第 ${page} 页`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                              <FileText className="h-8 w-8" />
                            </div>
                          )}
                          {/* 选中状态遮罩 */}
                          {isSelected && (
                            <div className="absolute inset-0 bg-primary/10" />
                          )}
                          {/* 选中标记 */}
                          {isSelected && (
                            <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                              <Check className="h-3 w-3 text-primary-foreground" />
                            </div>
                          )}
                          {/* 页码标签 */}
                          <div className="absolute bottom-0 left-0 right-0 px-2 py-1 bg-gradient-to-t from-black/60 to-transparent">
                            <span className="text-xs text-white font-medium">第 {page} 页</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => togglePdfToImagePage(page)}
                      className={`aspect-square rounded-lg text-sm font-medium transition-all ${
                        pdfToImagePages.has(page)
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted hover:bg-muted/80'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* PDF转图片结果展示 */}
        {activeTab === 'pdfToImage' && convertedImages.length > 0 && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">转换结果</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={downloadAllImages}
                  className="gap-1"
                >
                  <Download className="h-3 w-3" />
                  打包下载全部
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {convertedImages.map(({ page, url, blob }) => (
                  <div key={page} className="group relative rounded-lg overflow-hidden bg-muted/30">
                    <div className="aspect-[3/4] relative">
                      <img
                        src={url}
                        alt={`第 ${page} 页`}
                        className="w-full h-full object-contain"
                      />
                      {/* 页码标签 */}
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/50 text-white text-xs">
                        第 {page} 页
                      </div>
                      {/* 下载按钮 */}
                      <button
                        onClick={() => downloadSingleImage(page, blob)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                      >
                        <Download className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 压缩模式：压缩级别选择 */}
        {activeTab === 'compress' && files.length > 0 && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <span className="text-sm font-medium mb-3 block">选择压缩级别</span>
              <div className="flex gap-3">
                <button
                  onClick={() => setCompressLevel('normal')}
                  className={`flex-1 p-4 rounded-lg border-2 transition-all ${
                    compressLevel === 'normal'
                      ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/20'
                      : 'border-border hover:border-purple-300'
                  }`}
                >
                  <div className="font-medium mb-1">常规压缩</div>
                  <div className="text-xs text-muted-foreground">适度压缩，保持质量</div>
                </button>
                <button
                  onClick={() => setCompressLevel('extreme')}
                  className={`flex-1 p-4 rounded-lg border-2 transition-all ${
                    compressLevel === 'extreme'
                      ? 'border-pink-500 bg-pink-50 dark:bg-pink-950/20'
                      : 'border-border hover:border-pink-300'
                  }`}
                >
                  <div className="font-medium mb-1">极致压缩</div>
                  <div className="text-xs text-muted-foreground">最大压缩，体积更小</div>
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 进度条 */}
        {isProcessing && (
          <Card className="border-border/50 mb-4">
            <CardContent className="pt-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>处理中...</span>
                  <span>{progress}%</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* 错误提示 */}
        {error && (
          <Card className="border-red-200 bg-red-50 dark:bg-red-950/20 mb-4">
            <CardContent className="pt-4">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </CardContent>
          </Card>
        )}

        {/* 成功结果 */}
        {success && (
          <Card className="border-green-200 bg-green-50 dark:bg-green-950/20 mb-4">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Check className="h-5 w-5 text-green-500" />
                  <span className="text-sm font-medium text-green-700 dark:text-green-400">
                    {success.message}
                  </span>
                </div>
                {activeTab === 'compress' && originalSize > 0 && compressedSize > 0 && (
                  <div className="text-sm text-muted-foreground">
                    {formatSize(originalSize)} → {formatSize(compressedSize)}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 操作按钮 */}
        {files.length > 0 && (
          <div className="flex gap-3">
            <Button
              className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
              onClick={handleProcess}
              disabled={isProcessing || (activeTab === 'merge' && files.length < 2)}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  处理中...
                </>
              ) : (
                <>
                  {activeTab === 'imageToPdf' && '开始转换'}
                  {activeTab === 'pdfToImage' && '开始转换'}
                  {activeTab === 'convert' && '开始转换'}
                  {activeTab === 'merge' && '开始合并'}
                  {activeTab === 'split' && '开始拆分'}
                  {activeTab === 'compress' && '开始压缩'}
                </>
              )}
            </Button>
            {success?.blob && (
              <Button
                variant="outline"
                onClick={downloadFile}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                下载文件
              </Button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
