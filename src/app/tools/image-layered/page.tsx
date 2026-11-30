'use client';

import { useState, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { ToolHeader } from '@/components/tool-header';
import {
  Layers,
  Upload,
  Link,
  Loader2,
  Download,
  RefreshCw,
  Check,
  AlertCircle,
  ImageIcon,
} from 'lucide-react';

type TaskStatus = 'idle' | 'submitting' | 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

interface LayeredImage {
  url: string;
  index: number;
}

export default function ImageLayeredPage() {
  // 状态管理
  const [imageUrl, setImageUrl] = useState<string>('');
  const [numLayers, setNumLayers] = useState<number>(4);
  const [status, setStatus] = useState<TaskStatus>('idle');
  const [requestId, setRequestId] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [layeredImages, setLayeredImages] = useState<LayeredImage[]>([]);
  const [queuePosition, setQueuePosition] = useState<number>(0);
  const [uploading, setUploading] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 清理轮询
  const clearPollInterval = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  // 轮询查询结果
  const pollResult = useCallback(async (id: string) => {
    try {
      const response = await fetch(`/api/image-layered?request_id=${id}`);
      const result = await response.json();

      if (result.success) {
        const { status: taskStatus, images } = result.data;

        if (taskStatus === 'COMPLETED' && images?.length > 0) {
          clearPollInterval();
          setStatus('COMPLETED');
          setLayeredImages(images.map((url: string, index: number) => ({ url, index })));
        } else if (taskStatus === 'FAILED') {
          clearPollInterval();
          setStatus('FAILED');
          setError(result.error || '处理失败');
        } else {
          setStatus(taskStatus);
        }
      } else {
        clearPollInterval();
        setStatus('FAILED');
        setError(result.error || '查询结果失败');
      }
    } catch (err) {
      console.error('轮询失败:', err);
      clearPollInterval();
      setStatus('FAILED');
      setError('网络错误，请重试');
    }
  }, [clearPollInterval]);

  // 提交任务
  const handleSubmit = async () => {
    if (!imageUrl) {
      setError('请输入图片URL');
      return;
    }

    setError('');
    setStatus('submitting');
    setLayeredImages([]);

    try {
      const response = await fetch('/api/image-layered', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: imageUrl,
          num_layers: numLayers,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setRequestId(result.data.request_id);
        setStatus(result.data.status);
        setQueuePosition(result.data.queue_position || 0);

        // 开始轮询
        pollIntervalRef.current = setInterval(() => {
          pollResult(result.data.request_id);
        }, 3000);
      } else {
        setStatus('FAILED');
        setError(result.error || '提交失败');
      }
    } catch (err) {
      console.error('提交失败:', err);
      setStatus('FAILED');
      setError('网络错误，请重试');
    }
  };

  // 处理文件上传
  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('请上传图片文件');
      return;
    }

    setUploading(true);
    setError('');

    try {
      // 创建临时URL用于预览
      const tempUrl = URL.createObjectURL(file);
      
      // 上传到服务器获取URL
      const formData = new FormData();
      formData.append('file', file);

      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (uploadResponse.ok) {
        const { url } = await uploadResponse.json();
        setImageUrl(url);
      } else {
        // 如果上传失败，使用临时URL提示用户
        setError('图片上传失败，请使用图片URL');
      }
      
      URL.revokeObjectURL(tempUrl);
    } catch (err) {
      console.error('上传失败:', err);
      setError('图片上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 下载单张图片
  const downloadImage = async (url: string, index: number) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `layer_${index + 1}.png`;
      link.click();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('下载失败:', err);
    }
  };

  // 重置
  const handleReset = () => {
    clearPollInterval();
    setStatus('idle');
    setRequestId('');
    setError('');
    setLayeredImages([]);
    setQueuePosition(0);
  };

  // 获取状态显示
  const getStatusDisplay = () => {
    switch (status) {
      case 'submitting':
        return { text: '提交中...', icon: Loader2, color: 'default' };
      case 'IN_QUEUE':
        return { text: `排队中 (${queuePosition}位)`, icon: Loader2, color: 'secondary' };
      case 'IN_PROGRESS':
        return { text: '处理中...', icon: Loader2, color: 'default' };
      case 'COMPLETED':
        return { text: '处理完成', icon: Check, color: 'success' };
      case 'FAILED':
        return { text: '处理失败', icon: AlertCircle, color: 'destructive' };
      default:
        return null;
    }
  };

  const statusDisplay = getStatusDisplay();

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Layers} title="图片分层" />

      <main className="container px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 左侧：设置面板 */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-5 w-5" />
                  分层设置
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* 图片URL输入 */}
                <div className="space-y-2">
                  <Label>图片URL</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="输入图片URL或上传图片"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      disabled={status !== 'idle' && status !== 'FAILED'}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={status !== 'idle' && status !== 'FAILED' || uploading}
                    >
                      {uploading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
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
                  <p className="text-xs text-muted-foreground">
                    支持JPG、PNG、WebP格式
                  </p>
                </div>

                {/* 分层数量 */}
                <div className="space-y-2">
                  <Label>分层数量 ({numLayers}层)</Label>
                  <Slider
                    value={[numLayers]}
                    onValueChange={(v) => setNumLayers(v[0])}
                    min={2}
                    max={10}
                    step={1}
                    disabled={status !== 'idle' && status !== 'FAILED'}
                  />
                  <p className="text-xs text-muted-foreground">
                    将图片分成2-10个独立图层
                  </p>
                </div>

                {/* 状态显示 */}
                {statusDisplay && (
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={statusDisplay.color as 'default' | 'secondary' | 'destructive'}
                      className="gap-1"
                    >
                      {statusDisplay.icon === Loader2 ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <statusDisplay.icon className="h-3 w-3" />
                      )}
                      {statusDisplay.text}
                    </Badge>
                  </div>
                )}

                {/* 错误显示 */}
                {error && (
                  <div className="text-sm text-destructive flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {error}
                  </div>
                )}

                {/* 操作按钮 */}
                <div className="flex gap-2">
                  {status === 'idle' || status === 'FAILED' ? (
                    <Button
                      className="flex-1"
                      onClick={handleSubmit}
                      disabled={!imageUrl || uploading}
                    >
                      <Layers className="mr-2 h-4 w-4" />
                      开始分层
                    </Button>
                  ) : (
                    <Button
                      className="flex-1"
                      variant="outline"
                      onClick={handleReset}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      重新开始
                    </Button>
                  )}
                </div>

                {/* 使用说明 */}
                <div className="pt-4 border-t">
                  <h4 className="text-sm font-medium mb-2">使用说明</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>1. 输入图片URL或上传图片</li>
                    <li>2. 设置分层数量（2-10层）</li>
                    <li>3. 点击开始分层，等待处理</li>
                    <li>4. 处理时间约60-100秒</li>
                    <li>5. 完成后可单独下载各图层</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 右侧：预览和结果 */}
          <div className="lg:col-span-2 space-y-6">
            {/* 原图预览 */}
            {imageUrl && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2 mb-4">
                    <ImageIcon className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm font-medium">原图预览</span>
                  </div>
                  <div className="flex justify-center">
                    <img
                      src={imageUrl}
                      alt="原图"
                      className="max-h-64 rounded-lg object-contain"
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 分层结果 */}
            {layeredImages.length > 0 && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Layers className="h-5 w-5 text-primary" />
                      <span className="text-sm font-medium">
                        分层结果 ({layeredImages.length}层)
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {layeredImages.map((image, index) => (
                      <div
                        key={index}
                        className="relative group cursor-pointer"
                        onClick={() => downloadImage(image.url, index)}
                      >
                        <div className="aspect-square rounded-lg overflow-hidden bg-muted">
                          <img
                            src={image.url}
                            alt={`图层 ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {/* 下载图标 */}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors rounded-lg flex items-center justify-center">
                          <Download className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        {/* 图层编号 */}
                        <div className="absolute top-2 left-2 px-2 py-1 rounded bg-black/50 text-white text-xs font-medium">
                          图层 {index + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground text-center mt-4">
                    点击图片可单独下载
                  </p>
                </CardContent>
              </Card>
            )}

            {/* 处理进度提示 */}
            {(status === 'IN_QUEUE' || status === 'IN_PROGRESS') && (
              <Card className="border-primary">
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center py-8">
                    <Loader2 className="h-12 w-12 text-primary animate-spin mb-4" />
                    <p className="text-lg font-medium mb-2">
                      {status === 'IN_QUEUE' ? '排队等待中...' : '正在处理中...'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      预计处理时间: 60-100秒，请耐心等待
                    </p>
                    {requestId && (
                      <p className="text-xs text-muted-foreground mt-2">
                        任务ID: {requestId}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 无结果提示 */}
            {!imageUrl && (
              <Card className="border-dashed">
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center py-12">
                    <Layers className="h-16 w-16 text-muted-foreground/50 mb-4" />
                    <p className="text-lg font-medium mb-2">图片分层工具</p>
                    <p className="text-sm text-muted-foreground text-center max-w-sm">
                      输入图片URL或上传图片，AI将自动将图片分成多个独立图层，
                      便于后期编辑和合成
                    </p>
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
