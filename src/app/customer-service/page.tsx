'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { SidebarNav } from '@/components/sidebar-nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  MessageCircle, 
  Send, 
  Trash2, 
  Bot, 
  User, 
  Loader2,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatConfig {
  enabled: boolean;
  chatWindow: {
    title: string;
    subtitle: string;
  };
  welcomeMessage: string;
}

function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

function formatTime(date: Date) {
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export default function CustomerServicePage() {
  const [mounted, setMounted] = useState(false);
  const [config, setConfig] = useState<ChatConfig | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId] = useState(() => generateId());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (!mounted) return;

    const loadConfig = async () => {
      try {
        const response = await fetch('/api/customer-service/chat');
        const result = await response.json();
        if (result.success && result.data.enabled) {
          setConfig(result.data);
          if (result.data.welcomeMessage) {
            setMessages([
              {
                id: generateId(),
                role: 'assistant',
                content: result.data.welcomeMessage,
                timestamp: new Date(),
              },
            ]);
          }
        } else {
          setError('小助手服务暂未启用');
        }
      } catch {
        setError('加载配置失败');
      }
    };

    loadConfig();
  }, [mounted]);

  const sendMessage = useCallback(async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) return;

    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: trimmedInput,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const assistantId = generateId();
    setMessages(prev => [
      ...prev,
      { id: assistantId, role: 'assistant', content: '', timestamp: new Date() },
    ]);

    try {
      const response = await fetch('/api/customer-service/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmedInput, conversationId }),
      });

      if (!response.ok) {
        throw new Error('请求失败');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('无法读取响应');

      const decoder = new TextDecoder();
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                fullContent += parsed.content;
                setMessages(prev =>
                  prev.map(msg =>
                    msg.id === assistantId ? { ...msg, content: fullContent } : msg
                  )
                );
              }
              if (parsed.error) throw new Error(parsed.error);
            } catch {}
          }
        }
      }

      if (!fullContent) {
        setMessages(prev =>
          prev.map(msg =>
            msg.id === assistantId
              ? { ...msg, content: '抱歉，我暂时无法响应，请稍后重试。' }
              : msg
          )
        );
      }
    } catch {
      setMessages(prev =>
        prev.map(msg =>
          msg.id === assistantId
            ? { ...msg, content: '抱歉，服务暂时不可用，请稍后重试。' }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }, [input, isLoading, conversationId]);

  const clearConversation = useCallback(async () => {
    try {
      await fetch(`/api/customer-service/chat?conversationId=${conversationId}`, { method: 'DELETE' });
    } catch {}
    
    if (config?.welcomeMessage) {
      setMessages([
        { id: generateId(), role: 'assistant', content: '对话已清除。有什么新问题可以继续问我哦！😊', timestamp: new Date() },
      ]);
    }
  }, [conversationId, config?.welcomeMessage]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    },
    [sendMessage]
  );

  if (!mounted) return null;

  if (error) {
    return (
      <div className="min-h-screen bg-background flex">
        <SidebarNav />
        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 p-4 overflow-y-auto">
            <div className="max-w-4xl space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-foreground">智能小助手</h1>
                <p className="text-sm text-muted-foreground">AI 驱动，随时在线解答您的问题</p>
              </div>
              <Card className="border-red-500/50 bg-red-500/10">
                <CardContent className="pt-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-red-600">服务不可用</h3>
                      <p className="text-sm text-muted-foreground mt-1">{error}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* 左侧导航栏 */}
      <SidebarNav />

      {/* 右侧内容区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 overflow-y-auto">
          <div className="max-w-4xl space-y-4">
            {/* 标题 */}
            <div>
              <h1 className="text-2xl font-bold text-foreground">智能小助手</h1>
              <p className="text-sm text-muted-foreground">AI 驱动，随时在线解答您的问题</p>
            </div>

            {/* 聊天卡片 */}
            <Card className="border-border/50 overflow-hidden flex flex-col" style={{ height: 'calc(100vh - 240px)', minHeight: '400px' }}>
              <div className="bg-muted/30 px-4 py-3 border-b flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{config.chatWindow.title}</h3>
                    <p className="text-xs text-muted-foreground">{config.chatWindow.subtitle}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={clearConversation} className="text-muted-foreground hover:text-foreground">
                  <Trash2 className="h-4 w-4 mr-1" />
                  清除
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn('flex gap-3', message.role === 'user' ? 'justify-end' : 'justify-start')}
                  >
                    {message.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shrink-0">
                        <Bot className="h-4 w-4 text-white" />
                      </div>
                    )}
                    
                    <div
                      className={cn(
                        'max-w-[80%] rounded-2xl px-4 py-2.5 text-sm',
                        message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                      )}
                    >
                      <div className="whitespace-pre-wrap break-words">
                        {message.content || (
                          <span className="flex items-center gap-1">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            思考中...
                          </span>
                        )}
                      </div>
                      <div className={cn('text-xs mt-1', message.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                        {formatTime(message.timestamp)}
                      </div>
                    </div>

                    {message.role === 'user' && (
                      <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center shrink-0">
                        <User className="h-4 w-4 text-secondary-foreground" />
                      </div>
                    )}
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <div className="border-t p-4 shrink-0">
                <div className="flex gap-2">
                  <Input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="输入您的问题..."
                    disabled={isLoading}
                    className="flex-1"
                  />
                  <Button onClick={sendMessage} disabled={!input.trim() || isLoading} className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700">
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  <Sparkles className="h-3 w-3 inline mr-1" />
                  AI 小助手由大模型驱动，可能存在误差
                </p>
              </div>
            </Card>
          </div>
        </main>

        {/* 页脚 */}
        <footer className="border-t border-border/40 py-4 bg-muted/20">
          <div className="text-center text-sm text-muted-foreground px-6">
            <p>Me七妙妙屋 - 让工作更高效，让创意更简单</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
