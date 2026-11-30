'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ToolHeader } from '@/components/tool-header';
import {
  Video,
  Download,
  Link2,
  Loader2,
  AlertCircle,
  CheckCircle,
  Music,
  Image as ImageIcon,
  Info,
} from 'lucide-react';

// 支持的平台
const PLATFORMS = [
  { name: '抖音', domain: 'douyin.com', color: 'bg-black', shortLink: 'v.douyin.com' },
  { name: 'B站', domain: 'bilibili.com', color: 'bg-pink-500', shortLink: 'b23.tv' },
  { name: 'TikTok', domain: 'tiktok.com', color: 'bg-black', shortLink: 'vm.tiktok.com' },
  { name: '快手', domain: 'kuaishou.com', color: 'bg-orange-500', shortLink: 'v.kuaishou.com' },
  { name: '小红书', domain: 'xiaohongshu.com', color: 'bg-red-500', shortLink: 'xhslink.com' },
  { name: '微博', domain: 'weibo.com', color: 'bg-red-600', shortLink: 't.cn' },
];

// 解析结果类型
interface ParseResult {
  success: boolean;
  platform?: string;
  title?: string;
  author?: string;
  cover?: string;
  videoUrl?: string;
  audioUrl?: string;
  quality?: string;
  musicUrl?: string;
  duration?: string;
  likeCount?: string;
  shareCount?: string;
  viewCount?: string;
  description?: string;
  error?: string;
}

export default function VideoParserPage() {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});

  // 清理文件名中的特殊字符
  const sanitizeFilename = (title: string | undefined): string => {
    if (!title) return Date.now().toString();
    // 移除或替换文件名中的非法字符
    return title
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '') // 移除非法字符
      .replace(/\s+/g, '_') // 空格替换为下划线
      .replace(/[^\w\u4e00-\u9fa5_-]/g, '') // 只保留字母数字下划线中文
      .substring(0, 50); // 限制长度
  };

  // 从分享文本中提取URL
  const extractUrl = (text: string): string | null => {
    // 匹配 http:// 或 https:// 开头的URL
    const urlRegex = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi;
    const matches = text.match(urlRegex);
    
    if (matches && matches.length > 0) {
      // 清理URL末尾的特殊字符
      let url = matches[0];
      // 移除末尾可能的中文字符和标点
      url = url.replace(/[^\x00-\x7F]+.*$/g, '');
      // 移除末尾的标点符号
      url = url.replace(/[!,.?;:'"）】》」』}]+$/g, '');
      return url;
    }
    
    return null;
  };

  // 检测平台
  const detectPlatform = (inputUrl: string): string | null => {
    for (const platform of PLATFORMS) {
      if (inputUrl.includes(platform.domain) || inputUrl.includes(platform.shortLink)) {
        return platform.name;
      }
    }
    return null;
  };

  // 检查链接格式是否正确
  const isValidShareLink = (inputUrl: string): boolean => {
    // 抖音分享链接格式
    if (inputUrl.includes('v.douyin.com') || 
        inputUrl.includes('vm.douyin.com') ||
        /douyin\.com\/video\/\d+/.test(inputUrl)) {
      return true;
    }
    // TikTok分享链接格式
    if (inputUrl.includes('vm.tiktok.com') || 
        inputUrl.includes('vt.tiktok.com') ||
        /tiktok\.com\/video\/\d+/.test(inputUrl)) {
      return true;
    }
    // 快手分享链接格式
    if (inputUrl.includes('v.kuaishou.com') ||
        /kuaishou\.com\/short-video\//.test(inputUrl)) {
      return true;
    }
    // B站链接格式
    if (inputUrl.includes('bilibili.com') ||
        inputUrl.includes('b23.tv') ||
        /BV[\w]+/i.test(inputUrl) ||
        /av\d+/i.test(inputUrl)) {
      return true;
    }
    return false;
  };

  // 解析视频
  const handleParse = async () => {
    if (!url.trim()) {
      setResult({ success: false, error: '请输入视频链接' });
      return;
    }

    setIsLoading(true);
    setResult(null);

    // 从分享文本中提取URL
    const extractedUrl = extractUrl(url.trim());
    const finalUrl = extractedUrl || url.trim();
    
    // 验证是否为有效链接
    if (!detectPlatform(finalUrl)) {
      setIsLoading(false);
      setResult({ success: false, error: '未识别的视频链接，请检查是否为支持的平台' });
      return;
    }

    try {
      const response = await fetch('/api/video-parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: finalUrl }),
      });

      const data = await response.json();
      setResult(data);
    } catch {
      setResult({ success: false, error: '解析失败，请稍后重试' });
    } finally {
      setIsLoading(false);
    }
  };

  // 下载文件 - 通过后端代理下载，显示进度
  const handleDownload = async (downloadUrl: string, filename: string, key: string) => {
    setDownloadProgress(prev => ({ ...prev, [key]: 0 }));
    
    try {
      // 使用后端代理下载，传递平台参数
      const platform = result?.platform || '抖音';
      const proxyUrl = `/api/video-download?url=${encodeURIComponent(downloadUrl)}&filename=${encodeURIComponent(filename)}&platform=${encodeURIComponent(platform)}`;
      
      console.log(`[开始下载] URL: ${downloadUrl.substring(0, 100)}...`);
      
      const response = await fetch(proxyUrl);
      
      if (!response.ok) {
        const contentType = response.headers.get('Content-Type') || '';
        
        // 如果返回JSON错误信息
        if (contentType.includes('application/json')) {
          const errorData = await response.json();
          throw new Error(errorData.error || `下载失败: ${response.status}`);
        }
        
        throw new Error(`下载失败: ${response.status} ${response.statusText}`);
      }
      
      // 获取文件总大小
      const contentLength = response.headers.get('Content-Length');
      const totalSize = contentLength ? parseInt(contentLength, 10) : 0;
      
      console.log(`[下载响应] Content-Type: ${response.headers.get('Content-Type')}, Content-Length: ${totalSize}`);
      
      // 使用 ReadableStream 读取并显示进度
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('无法读取响应');
      }
      
      const chunks: Uint8Array[] = [];
      let receivedSize = 0;
      
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) break;
        
        chunks.push(value);
        receivedSize += value.length;
        
        // 更新进度
        if (totalSize > 0) {
          const progress = Math.round((receivedSize / totalSize) * 100);
          setDownloadProgress(prev => ({ ...prev, [key]: progress }));
        }
      }
      
      // 合并所有 chunks
      const blob = new Blob(chunks as BlobPart[]);
      console.log(`[下载完成] Blob size: ${blob.size} bytes`);
      
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      
      // 下载完成，清除进度
      setDownloadProgress(prev => {
        const newProgress = { ...prev };
        delete newProgress[key];
        return newProgress;
      });
      
    } catch (error) {
      console.error('[下载错误]', error);
      setDownloadProgress(prev => {
        const newProgress = { ...prev };
        delete newProgress[key];
        return newProgress;
      });
      
      const errorMessage = error instanceof Error ? error.message : '下载失败，请重试';
      alert(`${errorMessage}\n\n提示：如果抖音视频下载失败，可能是由于视频已被删除或平台防盗链升级，请稍后重试或尝试其他视频。`);
    }
  };

  // 粘贴链接
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
    } catch {
      alert('无法访问剪贴板');
    }
  };

  // 清空
  const handleClear = () => {
    setUrl('');
    setResult(null);
  };

  const extractedUrlFromInput = url ? extractUrl(url) : null;
  const detectedPlatform = detectPlatform(extractedUrlFromInput || url);
  const isValidLink = url ? (extractedUrlFromInput ? true : isValidShareLink(url)) : true;

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Video} title="视频解析下载" />

      <main className="container px-4 py-8">
        <div className="mx-auto max-w-2xl space-y-6">
          {/* 说明卡片 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">支持平台</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((platform) => (
                  <Badge key={platform.name} variant="secondary">
                    {platform.name}
                  </Badge>
                ))}
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                直接粘贴分享文本或链接，自动提取并解析无水印视频
              </p>
            </CardContent>
          </Card>

          {/* 重要提示 */}
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              <strong>请使用分享链接，不要直接复制浏览器地址栏链接！</strong>
              <br />
              正确操作：打开视频 → 点击「分享」按钮 → 选择「复制链接」
            </AlertDescription>
          </Alert>

          {/* 输入区域 */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="url">分享链接</Label>
                <div className="flex gap-2">
                  <Input
                    id="url"
                    placeholder="粘贴分享文本或链接..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="flex-1"
                  />
                  <Button variant="outline" onClick={handlePaste}>
                    粘贴
                  </Button>
                </div>
                {detectedPlatform && (
                  <p className="text-sm text-muted-foreground">
                    检测到平台：<span className="font-medium">{detectedPlatform}</span>
                  </p>
                )}
                {url && !isValidLink && detectedPlatform === '抖音' && (
                  <p className="text-sm text-amber-500">
                    提示：当前链接可能不是分享链接，建议点击视频「分享」按钮复制链接
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  onClick={handleParse}
                  disabled={isLoading || !url.trim()}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      解析中...
                    </>
                  ) : (
                    <>
                      <Link2 className="mr-2 h-4 w-4" />
                      解析视频
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={handleClear}>
                  清空
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 解析结果 */}
          {result && (
            <Card className={result.success ? 'border-green-500' : 'border-red-500'}>
              <CardContent className="pt-6">
                {result.success ? (
                  <div className="space-y-4">
                    {/* 状态 */}
                    <div className="flex items-center gap-2 text-green-500">
                      <CheckCircle className="h-5 w-5" />
                      <span className="font-medium">解析成功</span>
                      {result.platform && (
                        <Badge variant="secondary">{result.platform}</Badge>
                      )}
                    </div>

                    {/* 视频封面 */}
                    {result.cover && (
                      <div className="relative aspect-video rounded-lg overflow-hidden bg-muted">
                        <img
                          src={result.cover}
                          alt="视频封面"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          crossOrigin="anonymous"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <Video className="h-16 w-16 text-white/80" />
                        </div>
                      </div>
                    )}

                    {/* 视频信息 */}
                    <div className="space-y-2">
                      {result.title && (
                        <p className="font-medium">{result.title}</p>
                      )}
                      {result.author && (
                        <p className="text-sm text-muted-foreground">
                          作者：{result.author}
                        </p>
                      )}
                      <div className="flex gap-4 text-sm text-muted-foreground">
                        {result.duration && <span>时长：{result.duration}</span>}
                        {result.quality && <span>清晰度：{result.quality}</span>}
                        {result.viewCount && <span>播放：{result.viewCount}</span>}
                        {result.likeCount && <span>点赞：{result.likeCount}</span>}
                        {result.shareCount && <span>分享：{result.shareCount}</span>}
                      </div>
                      {result.description && (
                        <p className="text-sm text-muted-foreground line-clamp-3">
                          简介：{result.description}
                        </p>
                      )}
                      {result.audioUrl && (
                        <p className="text-xs text-amber-600">
                          注：视频和音频分离，需分别下载后合并播放
                        </p>
                      )}
                    </div>

                    {/* 下载按钮 */}
                    <div className="flex flex-wrap gap-2">
                      {result.videoUrl && (
                        <Button
                          onClick={() => {
                            const safeTitle = sanitizeFilename(result.title);
                            const ext = result.audioUrl ? 'm4s' : 'mp4';
                            handleDownload(result.videoUrl!, `video_${safeTitle}.${ext}`, 'video');
                          }}
                          disabled={downloadProgress['video'] !== undefined}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          {downloadProgress['video'] !== undefined 
                            ? `下载中 ${downloadProgress['video']}%` 
                            : result.audioUrl 
                              ? `下载视频 (${result.quality || '高清'})` 
                              : '下载视频'}
                        </Button>
                      )}
                      {result.audioUrl && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            const safeTitle = sanitizeFilename(result.title);
                            handleDownload(result.audioUrl!, `audio_${safeTitle}.m4a`, 'audio');
                          }}
                          disabled={downloadProgress['audio'] !== undefined}
                        >
                          <Music className="mr-2 h-4 w-4" />
                          {downloadProgress['audio'] !== undefined 
                            ? `下载中 ${downloadProgress['audio']}%` 
                            : '下载音频'}
                        </Button>
                      )}
                      {result.musicUrl && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            const safeTitle = sanitizeFilename(result.title);
                            handleDownload(result.musicUrl!, `music_${safeTitle}.mp3`, 'music');
                          }}
                          disabled={downloadProgress['music'] !== undefined}
                        >
                          <Music className="mr-2 h-4 w-4" />
                          {downloadProgress['music'] !== undefined 
                            ? `下载中 ${downloadProgress['music']}%` 
                            : '下载音乐'}
                        </Button>
                      )}
                      {result.cover && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            const safeTitle = sanitizeFilename(result.title);
                            handleDownload(result.cover!, `cover_${safeTitle}.jpg`, 'cover');
                          }}
                          disabled={downloadProgress['cover'] !== undefined}
                        >
                          <ImageIcon className="mr-2 h-4 w-4" />
                          {downloadProgress['cover'] !== undefined 
                            ? `下载中 ${downloadProgress['cover']}%` 
                            : '下载封面'}
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-red-500">
                    <AlertCircle className="h-5 w-5 mt-0.5" />
                    <div>
                      <p className="font-medium">{result.error || '解析失败'}</p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        请确认：1) 使用分享链接而非地址栏链接 2) 视频未被删除 3) 视频为公开可见
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* 使用说明 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">如何获取正确的分享链接</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-4">
              <div>
                <p className="font-medium text-foreground mb-2">B站：</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>打开B站视频页面</li>
                  <li>复制浏览器地址栏链接或分享链接</li>
                  <li>支持 BV号、AV号、b23.tv 短链接</li>
                  <li>粘贴到上方输入框</li>
                </ol>
                <p className="text-xs text-muted-foreground mt-2">
                  注：B站视频最高支持720P清晰度下载
                </p>
              </div>
              <div>
                <p className="font-medium text-foreground mb-2">抖音/TikTok：</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>打开App，找到想要下载的视频</li>
                  <li>点击右侧「分享」按钮（箭头图标）</li>
                  <li>在分享菜单中点击「复制链接」</li>
                  <li>粘贴到上方输入框</li>
                </ol>
              </div>
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-xs">
                  <strong>正确链接示例：</strong><br />
                  B站：https://www.bilibili.com/video/BVxxxxx 或 https://b23.tv/xxxxx<br />
                  抖音：https://v.douyin.com/xxxxx/<br />
                  TikTok：https://vm.tiktok.com/xxxxx/
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
