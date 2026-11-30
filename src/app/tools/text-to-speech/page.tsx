'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ToolHeader } from '@/components/tool-header';
import {
  Volume2,
  Download,
  Loader2,
  Play,
  Square,
  Trash2,
  Mic,
  Headphones,
} from 'lucide-react';

interface Voice {
  name: string;
  shortName: string;
  gender: 'Male' | 'Female';
  locale: string;
  language: string;
}

// 试听文本
const PREVIEW_TEXTS: Record<string, string> = {
  'zh-CN': '你好，这是语音试听，很高兴为您服务。',
  'zh-HK': '你好，這是語音試聽，很高興為您服務。',
  'zh-TW': '你好，這是語音試聽，很高興為您服務。',
  'en-US': 'Hello, this is a voice preview. Nice to meet you.',
  'en-GB': 'Hello, this is a voice preview. Nice to meet you.',
};

export default function TextToSpeechPage() {
  // 状态管理
  const [text, setText] = useState<string>('');
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('zh-CN-XiaoxiaoNeural');
  const [rate, setRate] = useState<number>(0); // -50% to +100%
  const [pitch, setPitch] = useState<number>(0); // -50Hz to +50Hz
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);
  const previewAudioUrlRef = useRef<string | null>(null);

  // 获取语音列表
  useEffect(() => {
    fetch('/api/tts')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setVoices(data.data);
        }
      })
      .catch(err => console.error('获取语音列表失败:', err));
  }, []);

  // 按语言分组语音
  const groupedVoices = voices.reduce((acc, voice) => {
    const lang = voice.language;
    if (!acc[lang]) {
      acc[lang] = [];
    }
    acc[lang].push(voice);
    return acc;
  }, {} as Record<string, Voice[]>);

  // 格式化语速
  const formatRate = (value: number): string => {
    if (value === 0) return '+0%';
    return value > 0 ? `+${value}%` : `${value}%`;
  };

  // 格式化音调
  const formatPitch = (value: number): string => {
    if (value === 0) return '+0Hz';
    return value > 0 ? `+${value}Hz` : `${value}Hz`;
  };

  // 生成语音
  const generateSpeech = useCallback(async () => {
    if (!text.trim()) {
      alert('请输入要转换的文本');
      return;
    }

    setIsGenerating(true);
    setAudioUrl(null);

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: selectedVoice,
          rate: formatRate(rate),
          pitch: formatPitch(pitch),
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || '生成失败');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
    } catch (error) {
      console.error('生成语音失败:', error);
      alert(error instanceof Error ? error.message : '生成失败');
    } finally {
      setIsGenerating(false);
    }
  }, [text, selectedVoice, rate, pitch]);

  // 播放/停止
  const togglePlay = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  // 下载音频
  const downloadAudio = () => {
    if (!audioUrl) return;

    const link = document.createElement('a');
    link.href = audioUrl;
    link.download = `tts-${Date.now()}.mp3`;
    link.click();
  };

  // 清空
  const clearAll = () => {
    setText('');
    setAudioUrl(null);
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  // 音频播放结束
  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  // 试听语音
  const previewVoice = useCallback(async (voiceShortName: string) => {
    // 如果正在播放，停止播放
    if (isPreviewPlaying && previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      setIsPreviewPlaying(false);
      return;
    }

    // 如果正在加载，不重复请求
    if (isPreviewLoading) return;

    setIsPreviewLoading(true);

    try {
      // 获取试听文本
      const locale = voiceShortName.split('-').slice(0, 2).join('-');
      const previewText = PREVIEW_TEXTS[locale] || PREVIEW_TEXTS['zh-CN'];

      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: previewText,
          voice: voiceShortName,
          rate: '+0%',
          pitch: '+0Hz',
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || '生成失败');
      }

      const blob = await response.blob();
      
      // 清理之前的音频URL
      if (previewAudioUrlRef.current) {
        URL.revokeObjectURL(previewAudioUrlRef.current);
      }
      
      const url = URL.createObjectURL(blob);
      previewAudioUrlRef.current = url;

      // 播放音频
      if (previewAudioRef.current) {
        previewAudioRef.current.src = url;
        previewAudioRef.current.play();
        setIsPreviewPlaying(true);
      }
    } catch (error) {
      console.error('试听失败:', error);
      alert(error instanceof Error ? error.message : '试听失败');
    } finally {
      setIsPreviewLoading(false);
    }
  }, [isPreviewLoading, isPreviewPlaying]);

  // 试听音频播放结束
  const handlePreviewEnded = () => {
    setIsPreviewPlaying(false);
  };

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      if (previewAudioUrlRef.current) {
        URL.revokeObjectURL(previewAudioUrlRef.current);
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <ToolHeader icon={Volume2} title="文本转语音" />

      <main className="container px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 左侧：设置面板 */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mic className="h-5 w-5" />
                  语音设置
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* 语音选择 */}
                <div className="space-y-2">
                  <Label>选择语音</Label>
                  <div className="flex gap-2">
                    <Select value={selectedVoice} onValueChange={setSelectedVoice}>
                      <SelectTrigger className="flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-64">
                        {Object.entries(groupedVoices).map(([lang, voiceList]) => (
                          <div key={lang}>
                            <div className="px-2 py-1.5 text-sm font-semibold text-muted-foreground bg-muted/50 sticky top-0">
                              {lang}
                            </div>
                            {voiceList.map((voice) => (
                              <SelectItem key={voice.shortName} value={voice.shortName}>
                                <div className="flex items-center gap-2">
                                  <span>{voice.name.replace('Microsoft ', '').replace(' Online (Natural)', '')}</span>
                                  <Badge variant="outline" className="text-xs">
                                    {voice.gender === 'Male' ? '男' : '女'}
                                  </Badge>
                                </div>
                              </SelectItem>
                            ))}
                          </div>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => previewVoice(selectedVoice)}
                      disabled={isPreviewLoading}
                      title="试听当前语音"
                    >
                      {isPreviewLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isPreviewPlaying ? (
                        <Square className="h-4 w-4" />
                      ) : (
                        <Headphones className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  {/* 隐藏的试听音频元素 */}
                  <audio
                    ref={previewAudioRef}
                    onEnded={handlePreviewEnded}
                    className="hidden"
                  />
                </div>

                {/* 语速调节 */}
                <div className="space-y-2">
                  <Label>语速 ({formatRate(rate)})</Label>
                  <Slider
                    value={[rate]}
                    onValueChange={(v) => setRate(v[0])}
                    min={-50}
                    max={100}
                    step={5}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>慢 -50%</span>
                    <span>正常</span>
                    <span>快 +100%</span>
                  </div>
                </div>

                {/* 音调调节 */}
                <div className="space-y-2">
                  <Label>音调 ({formatPitch(pitch)})</Label>
                  <Slider
                    value={[pitch]}
                    onValueChange={(v) => setPitch(v[0])}
                    min={-50}
                    max={50}
                    step={5}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>低 -50Hz</span>
                    <span>正常</span>
                    <span>高 +50Hz</span>
                  </div>
                </div>

                {/* 操作按钮 */}
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    onClick={generateSpeech}
                    disabled={!text.trim() || isGenerating}
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        生成中...
                      </>
                    ) : (
                      <>
                        <Volume2 className="mr-2 h-4 w-4" />
                        生成语音
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={clearAll}
                    disabled={isGenerating}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {/* 使用说明 */}
                <div className="pt-4 border-t">
                  <h4 className="text-sm font-medium mb-2">使用说明</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>1. 输入要转换的文本（最多5000字符）</li>
                    <li>2. 选择喜欢的语音</li>
                    <li>3. 调节语速和音调（可选）</li>
                    <li>4. 点击生成语音</li>
                    <li>5. 试听满意后下载MP3文件</li>
                  </ul>
                </div>

                {/* 免费提示 */}
                <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                  <p className="text-xs text-green-600 dark:text-green-400">
                    🎉 完全免费，使用微软Edge神经网络语音，音质优秀
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 右侧：文本输入和播放 */}
          <div className="lg:col-span-2 space-y-6">
            {/* 文本输入 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center justify-between">
                  <span>输入文本</span>
                  <span className="text-sm text-muted-foreground font-normal">
                    {text.length} / 5000 字符
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="请输入要转换为语音的文本..."
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, 5000))}
                  className="min-h-[200px] resize-none"
                />
              </CardContent>
            </Card>

            {/* 音频播放器 */}
            {audioUrl && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <Button
                      size="lg"
                      variant="default"
                      onClick={togglePlay}
                      className="w-16 h-16 rounded-full"
                    >
                      {isPlaying ? (
                        <Square className="h-6 w-6" />
                      ) : (
                        <Play className="h-6 w-6 ml-1" />
                      )}
                    </Button>
                    <div className="flex-1">
                      <p className="font-medium mb-1">音频预览</p>
                      <audio
                        ref={audioRef}
                        src={audioUrl}
                        onEnded={handleAudioEnded}
                        className="w-full"
                        controls
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={downloadAudio}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      下载MP3
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 无音频提示 */}
            {!audioUrl && (
              <Card className="border-dashed">
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center py-12">
                    <Volume2 className="h-16 w-16 text-muted-foreground/50 mb-4" />
                    <p className="text-lg font-medium mb-2">文本转语音工具</p>
                    <p className="text-sm text-muted-foreground text-center max-w-sm">
                      输入文本，选择语音，一键生成高质量MP3音频文件
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 快速示例 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">快速示例</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2">
                  {[
                    '你好，欢迎使用文本转语音工具！',
                    '今天天气真不错，适合出去走走。',
                    'The quick brown fox jumps over the lazy dog.',
                  ].map((example, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      className="justify-start h-auto py-2 px-3"
                      onClick={() => setText(example)}
                    >
                      <span className="text-left text-sm">{example}</span>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
