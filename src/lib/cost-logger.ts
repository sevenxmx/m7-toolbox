import fs from 'fs';
import path from 'path';

export interface CostLogEntry {
  id: string;
  timestamp: string;
  tool: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  inputCost: number;
  outputCost: number;
  totalCost: number;
  currency: string;
  duration: number;
  success: boolean;
  error?: string;
  metadata?: {
    aspectRatio?: string;
    imageCount?: number;
    imageSizes?: { width: number; height: number }[];
  };
}

// 费用日志文件路径
const COST_LOG_FILE = path.join(process.cwd(), 'data', 'ai-cost-logs.json');

// 默认计费标准（官转gemini分组 - $0.450/次）
const DEFAULT_COST_PER_CALL = 0.45;
const TOKEN_PRICE_INPUT = 0; // 输入token价格已包含在基础费中
const TOKEN_PRICE_OUTPUT = 0; // 输出token价格已包含在基础费中

interface CostLogsData {
  logs: CostLogEntry[];
  summary: {
    totalCount: number;
    totalCost: number;
    lastUpdated: string | null;
  };
}

/**
 * 加载费用日志数据
 */
function loadCostLogs(): CostLogsData {
  try {
    if (fs.existsSync(COST_LOG_FILE)) {
      const data = fs.readFileSync(COST_LOG_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Failed to load cost logs:', error);
  }
  return { logs: [], summary: { totalCount: 0, totalCost: 0, lastUpdated: null } };
}

/**
 * 保存费用日志数据
 */
function saveCostLogs(data: CostLogsData): void {
  try {
    const dir = path.dirname(COST_LOG_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(COST_LOG_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Failed to save cost logs:', error);
  }
}

/**
 * 生成唯一ID
 */
function generateId(): string {
  return `cost_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * 估算图片的token数量（基于尺寸估算）
 * Gemini的图片token计算：每64x64像素 = 1 token
 */
export function estimateImageTokens(width: number, height: number): number {
  const tiles = Math.ceil(width / 64) * Math.ceil(height / 64);
  return tiles * 170; // 每个tile约170 tokens
}

/**
 * 记录一次AI调用费用
 */
export function recordCostLog(params: {
  tool: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  duration: number;
  success: boolean;
  error?: string;
  metadata?: CostLogEntry['metadata'];
}): void {
  const data = loadCostLogs();

  // 计算费用（简化计算：基础调用费 + token调整）
  // 官转gemini分组：$0.450/次，图片token已包含
  let totalCost = DEFAULT_COST_PER_CALL;

  // 如果输出token特别多（生成高分辨率图片），可能需要额外费用
  if (params.outputTokens > 100000) {
    totalCost += (params.outputTokens - 100000) * 0.0001;
  }

  const entry: CostLogEntry = {
    id: generateId(),
    timestamp: new Date().toISOString(),
    tool: params.tool,
    model: params.model,
    inputTokens: params.inputTokens,
    outputTokens: params.outputTokens,
    inputCost: TOKEN_PRICE_INPUT,
    outputCost: TOKEN_PRICE_OUTPUT,
    totalCost: parseFloat(totalCost.toFixed(4)),
    currency: 'USD',
    duration: params.duration,
    success: params.success,
    error: params.error,
    metadata: params.metadata,
  };

  // 添加到日志
  data.logs.unshift(entry); // 新增的在前面

  // 限制日志数量（最多保留1000条）
  if (data.logs.length > 1000) {
    data.logs = data.logs.slice(0, 1000);
  }

  // 更新汇总
  data.summary.totalCount += 1;
  data.summary.totalCost = parseFloat((data.summary.totalCost + totalCost).toFixed(4));
  data.summary.lastUpdated = entry.timestamp;

  saveCostLogs(data);

  console.log(`[CostLog] Recorded: ${params.tool} - $${totalCost.toFixed(4)} (Total: $${data.summary.totalCost.toFixed(4)})`);
}

/**
 * 获取费用日志列表
 */
export function getCostLogs(params?: {
  tool?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): CostLogEntry[] {
  const data = loadCostLogs();
  let logs = data.logs;

  // 按工具过滤
  if (params?.tool) {
    logs = logs.filter(log => log.tool === params.tool);
  }

  // 按日期范围过滤
  if (params?.startDate) {
    const start = new Date(params.startDate);
    logs = logs.filter(log => new Date(log.timestamp) >= start);
  }
  if (params?.endDate) {
    const end = new Date(params.endDate);
    logs = logs.filter(log => new Date(log.timestamp) <= end);
  }

  // 限制数量
  if (params?.limit) {
    logs = logs.slice(0, params.limit);
  }

  return logs;
}

/**
 * 获取费用汇总
 */
export function getCostSummary(): CostLogsData['summary'] {
  const data = loadCostLogs();
  return data.summary;
}

/**
 * 获取按工具分组的费用统计
 */
export function getCostStatsByTool(): { tool: string; count: number; totalCost: number }[] {
  const data = loadCostLogs();

  const stats: Record<string, { count: number; totalCost: number }> = {};

  for (const log of data.logs) {
    if (!stats[log.tool]) {
      stats[log.tool] = { count: 0, totalCost: 0 };
    }
    stats[log.tool].count += 1;
    stats[log.tool].totalCost += log.totalCost;
  }

  return Object.entries(stats).map(([tool, info]) => ({
    tool,
    count: info.count,
    totalCost: parseFloat(info.totalCost.toFixed(4)),
  }));
}

/**
 * 清除所有费用日志（谨慎使用）
 */
export function clearCostLogs(): void {
  saveCostLogs({ logs: [], summary: { totalCount: 0, totalCost: 0, lastUpdated: null } });
}
