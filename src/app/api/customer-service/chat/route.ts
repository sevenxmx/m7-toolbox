import { NextRequest, NextResponse } from 'next/server';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';
import fs from 'fs';
import path from 'path';

// 配置文件路径
const CONFIG_FILE = path.join(process.cwd(), 'data', 'customer-service-config.json');

// 默认配置
const DEFAULT_CONFIG = {
  enabled: true,
  provider: 'llm',
  model: 'doubao-seed-1-6-251015',
  chatWindow: {
    title: '智能小助手',
    subtitle: 'AI 驱动，随时在线',
  },
  systemPrompt: `你是 Me七妙妙屋 的智能小助手。你的职责是：

1. **工具咨询**：帮助用户了解网站提供的各种工具功能
   - PDF工具：图片转PDF、PDF转图片、PDF转换、合并、拆分、压缩
   - 查询工具：快捷键查询、常用电话查询、新媒体平台尺寸、广告设计尺寸、违禁词检测
   - 媒体工具：视频解析下载
   - 图像工具：图片压缩、二维码生成
   - 实用工具：颜色转换、JSON格式化、Base64编解码

2. **服务介绍**：介绍人工定制服务
   - 设计类需求：海报、名片、宣传图等
   - 生成类需求：AI生成内容的人工精修
   - 定制类需求：个性化定制服务
   - 特点：短周期、快交付、平价靠谱

3. **使用指导**：指导用户如何使用各项功能

4. **问题解答**：解答用户遇到的常见问题

**回答要求**：
- 友好、专业、简洁
- 如果不知道答案，诚实告知并建议联系人工客服
- 涉及复杂问题或特殊需求，建议使用人工定制服务
- 适当使用表情符号让对话更亲切`,
  welcomeMessage: '你好！👋 我是 Me七妙妙屋 的智能小助手，很高兴为您服务！\n\n我可以帮您：\n• 了解各种工具的使用方法\n• 介绍人工定制服务\n• 解答常见问题\n\n请问有什么可以帮您的吗？',
  temperature: 0.7,
  maxHistoryLength: 20,
};

// 读取配置
function readConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const content = fs.readFileSync(CONFIG_FILE, 'utf-8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(content) };
    }
  } catch (error) {
    console.error('Read config error:', error);
  }
  return DEFAULT_CONFIG;
}

export const runtime = 'nodejs';

// 对话历史存储（简单的内存存储，生产环境应使用数据库）
const conversationHistories = new Map<string, Array<{role: 'user' | 'assistant'; content: string}>>();

export async function POST(request: NextRequest) {
  try {
    // 读取配置
    const config = readConfig();

    // 检查是否启用
    if (!config.enabled) {
      return NextResponse.json({ error: '小助手服务已禁用' }, { status: 503 });
    }

    const { message, conversationId } = await request.json();

    if (!message) {
      return NextResponse.json({ error: '消息不能为空' }, { status: 400 });
    }

    // 获取或创建对话历史
    const history = conversationHistories.get(conversationId) || [];
    
    // 添加用户消息
    history.push({ role: 'user' as const, content: message });

    // 构建消息列表
    const messages: Array<{role: 'system' | 'user' | 'assistant'; content: string}> = [
      { role: 'system', content: config.systemPrompt },
      ...history.slice(-config.maxHistoryLength), // 使用配置的历史长度
    ];

    // 创建 LLM 客户端
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const llmConfig = new Config();
    const client = new LLMClient(llmConfig, customHeaders);

    // 使用流式输出
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let fullResponse = '';
        
        try {
          const llmStream = client.stream(messages, {
            model: config.model, // 使用配置的模型
            temperature: config.temperature, // 使用配置的温度
          });

          for await (const chunk of llmStream) {
            if (chunk.content) {
              const text = chunk.content.toString();
              fullResponse += text;
              
              // 发送 SSE 格式数据
              const data = JSON.stringify({ content: text });
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            }
          }

          // 保存助手回复到历史
          history.push({ role: 'assistant' as const, content: fullResponse });
          conversationHistories.set(conversationId, history);

          // 发送结束标记
          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        } catch (error) {
          console.error('Stream error:', error);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: '抱歉，小助手暂时无法响应，请稍后重试' })}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { error: '服务器错误，请稍后重试' },
      { status: 500 }
    );
  }
}

// 清除对话历史的接口
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get('conversationId');
    
    if (conversationId && conversationHistories.has(conversationId)) {
      conversationHistories.delete(conversationId);
    }
    
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: '清除失败' }, { status: 500 });
  }
}

// GET - 获取欢迎消息配置
export async function GET() {
  const config = readConfig();
  return NextResponse.json({
    success: true,
    data: {
      enabled: config.enabled,
      chatWindow: config.chatWindow,
      welcomeMessage: config.welcomeMessage,
    }
  });
}
