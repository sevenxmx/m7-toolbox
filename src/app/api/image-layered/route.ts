import { NextRequest, NextResponse } from 'next/server';

// 302.AI API 配置
const API_BASE_URL = 'https://api.302.ai';
const API_KEY = process.env.API_302_KEY || '';

// 任务状态类型
type TaskStatus = 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'UNKNOWN';

interface SubmitResponse {
  request_id: string;
  status: TaskStatus;
  queue_position: number;
  logs: string | null;
  metrics: Record<string, unknown>;
}

interface ResultResponse {
  status: TaskStatus;
  images?: string[];
  error?: string;
  message?: string;
}

// POST - 提交图片分层任务
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { image_url, prompt = '', num_layers = 4, enable_safety_checker = true, output_format = 'png' } = body;

    // 验证必填参数
    if (!image_url) {
      return NextResponse.json(
        { success: false, error: '请提供图片URL' },
        { status: 400 }
      );
    }

    // 验证分层数量
    if (num_layers < 2 || num_layers > 10) {
      return NextResponse.json(
        { success: false, error: '分层数量必须在2-10之间' },
        { status: 400 }
      );
    }

    // 检查API Key
    if (!API_KEY) {
      return NextResponse.json(
        { success: false, error: 'API Key未配置，请联系管理员' },
        { status: 500 }
      );
    }

    // 调用302.AI API提交任务
    const response = await fetch(`${API_BASE_URL}/302/submit/qwen-image-layered`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        image_url,
        prompt,
        num_layers,
        enable_safety_checker,
        output_format,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('302.AI API错误:', errorText);
      
      // 解析错误信息
      let errorMessage = `API请求失败: ${response.status}`;
      try {
        const errorData = JSON.parse(errorText);
        if (errorData.error?.message_cn) {
          errorMessage = errorData.error.message_cn;
        } else if (errorData.error?.message) {
          errorMessage = errorData.error.message;
        }
      } catch {
        // 解析失败使用默认消息
      }
      
      return NextResponse.json(
        { success: false, error: errorMessage },
        { status: response.status }
      );
    }

    const data: SubmitResponse = await response.json();

    return NextResponse.json({
      success: true,
      data: {
        request_id: data.request_id,
        status: data.status,
        queue_position: data.queue_position,
      },
    });
  } catch (error) {
    console.error('图片分层任务提交失败:', error);
    return NextResponse.json(
      { success: false, error: '任务提交失败，请稍后重试' },
      { status: 500 }
    );
  }
}

// GET - 查询任务结果
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestId = searchParams.get('request_id');

    if (!requestId) {
      return NextResponse.json(
        { success: false, error: '缺少 request_id 参数' },
        { status: 400 }
      );
    }

    // 检查API Key
    if (!API_KEY) {
      return NextResponse.json(
        { success: false, error: 'API Key未配置，请联系管理员' },
        { status: 500 }
      );
    }

    // 查询任务结果
    const response = await fetch(`${API_BASE_URL}/302/result/${requestId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('查询结果失败:', errorText);
      return NextResponse.json(
        { success: false, error: `查询失败: ${response.status}` },
        { status: response.status }
      );
    }

    const data: ResultResponse = await response.json();

    // 处理不同的状态
    if (data.status === 'COMPLETED') {
      return NextResponse.json({
        success: true,
        data: {
          status: 'COMPLETED',
          images: data.images || [],
        },
      });
    } else if (data.status === 'FAILED') {
      return NextResponse.json({
        success: false,
        error: data.error || data.message || '处理失败',
        data: { status: 'FAILED' },
      });
    } else {
      // IN_QUEUE 或 IN_PROGRESS
      return NextResponse.json({
        success: true,
        data: {
          status: data.status,
        },
      });
    }
  } catch (error) {
    console.error('查询任务结果失败:', error);
    return NextResponse.json(
      { success: false, error: '查询失败，请稍后重试' },
      { status: 500 }
    );
  }
}
