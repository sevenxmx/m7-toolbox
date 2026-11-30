import { NextRequest, NextResponse } from 'next/server';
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

// 写入配置
function writeConfig(config: object) {
  try {
    const dir = path.dirname(CONFIG_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('Write config error:', error);
    return false;
  }
}

// GET - 获取配置
export async function GET() {
  const config = readConfig();
  return NextResponse.json({ success: true, data: config });
}

// PUT - 更新配置
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const currentConfig = readConfig();
    
    // 合并配置
    const newConfig = {
      ...currentConfig,
      ...body,
      chatWindow: {
        ...currentConfig.chatWindow,
        ...(body.chatWindow || {}),
      },
    };
    
    // 验证必要字段
    if (typeof newConfig.enabled !== 'boolean') {
      return NextResponse.json({ error: 'enabled 必须是布尔值' }, { status: 400 });
    }
    
    if (newConfig.temperature < 0 || newConfig.temperature > 2) {
      return NextResponse.json({ error: 'temperature 必须在 0-2 之间' }, { status: 400 });
    }
    
    if (newConfig.maxHistoryLength < 1 || newConfig.maxHistoryLength > 50) {
      return NextResponse.json({ error: 'maxHistoryLength 必须在 1-50 之间' }, { status: 400 });
    }
    
    // 写入配置
    if (writeConfig(newConfig)) {
      return NextResponse.json({ success: true, data: newConfig });
    } else {
      return NextResponse.json({ error: '保存配置失败' }, { status: 500 });
    }
  } catch (error) {
    console.error('Update config error:', error);
    return NextResponse.json({ error: '更新配置失败' }, { status: 500 });
  }
}

// POST - 重置为默认配置
export async function POST() {
  if (writeConfig(DEFAULT_CONFIG)) {
    return NextResponse.json({ success: true, data: DEFAULT_CONFIG });
  } else {
    return NextResponse.json({ error: '重置配置失败' }, { status: 500 });
  }
}

// 导出默认配置供其他模块使用
export { DEFAULT_CONFIG };
