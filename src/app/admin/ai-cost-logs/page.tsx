'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { AdminNav } from '@/components/admin-nav';
import { toast } from 'sonner';
import {
  RefreshCw,
  Trash2,
  Download,
  DollarSign,
  Clock,
  CheckCircle,
  XCircle,
  MoreVertical,
  BarChart3,
  List,
} from 'lucide-react';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface CostLog {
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

interface CostSummary {
  totalCount: number;
  totalCost: number;
  lastUpdated: string | null;
}

interface CostStats {
  tool: string;
  count: number;
  totalCost: number;
}

export default function AdminAICostLogsPage() {
  const [logs, setLogs] = useState<CostLog[]>([]);
  const [summary, setSummary] = useState<CostSummary | null>(null);
  const [stats, setStats] = useState<CostStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'stats'>('list');
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<CostLog | null>(null);

  // 加载费用日志
  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/ai-cost-logs');
      const result = await response.json();
      if (result.success) {
        setLogs(result.logs);
        setSummary(result.summary);
      } else {
        toast.error('加载费用日志失败');
      }
    } catch {
      toast.error('加载费用日志失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 加载统计数据
  const loadStats = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/ai-cost-logs?stats=true');
      const result = await response.json();
      if (result.success) {
        setStats(result.stats);
        setSummary(result.summary);
      }
    } catch {
      toast.error('加载统计数据失败');
    }
  }, []);

  useEffect(() => {
    if (viewMode === 'list') {
      loadLogs();
    } else {
      loadStats();
    }
  }, [viewMode, loadLogs, loadStats]);

  // 清除日志
  const handleClearLogs = async () => {
    try {
      const response = await fetch('/api/admin/ai-cost-logs', {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        toast.success('费用日志已清除');
        setClearDialogOpen(false);
        loadLogs();
      } else {
        toast.error('清除费用日志失败');
      }
    } catch {
      toast.error('清除费用日志失败');
    }
  };

  // 导出日志
  const handleExportLogs = () => {
    const csvContent = [
      ['ID', '时间', '工具', '模型', '输入Token', '输出Token', '费用', '耗时', '状态'].join(','),
      ...logs.map(log => [
        log.id,
        log.timestamp,
        log.tool,
        log.model,
        log.inputTokens,
        log.outputTokens,
        `$${log.totalCost.toFixed(4)}`,
        `${log.duration}ms`,
        log.success ? '成功' : '失败',
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-cost-logs-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('费用日志已导出');
  };

  // 格式化时间
  const formatTime = (timestamp: string) => {
    return format(new Date(timestamp), 'yyyy-MM-dd HH:mm:ss', { locale: zhCN });
  };

  // 获取工具显示名称
  const getToolName = (tool: string) => {
    const names: Record<string, string> = {
      'outfit-change': 'AI模特换装',
      'image-layer': '图片抠图',
      'text-to-image': '文生图',
    };
    return names[tool] || tool;
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminNav current="ai-cost-logs" />
      <main className="container px-4 py-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* 标题区 */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">AI费用日志</h1>
              <p className="text-muted-foreground mt-1">追踪AI工具的使用情况和费用消耗</p>
            </div>
            <div className="flex gap-2">
              {/* 视图切换 */}
              <div className="flex rounded-md border bg-background">
                <Button
                  variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('list')}
                  className="rounded-r-none"
                >
                  <List className="w-4 h-4 mr-1" />
                  列表
                </Button>
                <Button
                  variant={viewMode === 'stats' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('stats')}
                  className="rounded-l-none"
                >
                  <BarChart3 className="w-4 h-4 mr-1" />
                  统计
                </Button>
              </div>
              <Button variant="outline" size="sm" onClick={loadLogs} disabled={loading}>
                <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
                刷新
              </Button>
              <Button variant="outline" size="sm" onClick={handleExportLogs} disabled={logs.length === 0}>
                <Download className="w-4 h-4 mr-1" />
                导出
              </Button>
              <Button variant="destructive" size="sm" onClick={() => setClearDialogOpen(true)} disabled={logs.length === 0}>
                <Trash2 className="w-4 h-4 mr-1" />
                清除
              </Button>
            </div>
          </div>

          {/* 汇总卡片 */}
          <div className="grid gap-4 md:grid-cols-3 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">总调用次数</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{summary?.totalCount || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {summary?.lastUpdated ? `最后更新: ${formatTime(summary.lastUpdated)}` : '暂无数据'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">总费用</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${(summary?.totalCost || 0).toFixed(4)}</div>
                <p className="text-xs text-muted-foreground">
                  约 ¥{((summary?.totalCost || 0) * 7.2).toFixed(2)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">平均调用费用</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ${summary?.totalCount ? (summary.totalCost / summary.totalCount).toFixed(4) : '0.0000'}
                </div>
                <p className="text-xs text-muted-foreground">每次调用平均成本</p>
              </CardContent>
            </Card>
          </div>

          {/* 内容区 */}
          {loading ? (
            <Card>
              <CardContent className="flex items-center justify-center h-64">
                <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : viewMode === 'list' ? (
            <Card>
              <CardContent className="p-0">
                {logs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                    <BarChart3 className="w-12 h-12 mb-4" />
                    <p>暂无费用日志</p>
                    <p className="text-sm">使用AI工具后会产生费用记录</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[180px]">时间</TableHead>
                        <TableHead>工具</TableHead>
                        <TableHead>模型</TableHead>
                        <TableHead className="text-right">输入Token</TableHead>
                        <TableHead className="text-right">输出Token</TableHead>
                        <TableHead className="text-right">费用</TableHead>
                        <TableHead className="text-right">耗时</TableHead>
                        <TableHead className="text-center">状态</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="font-mono text-xs">
                            {formatTime(log.timestamp)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{getToolName(log.tool)}</Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs">{log.model}</TableCell>
                          <TableCell className="text-right font-mono">
                            {log.inputTokens.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {log.outputTokens.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium">
                            ${log.totalCost.toFixed(4)}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {log.duration}ms
                          </TableCell>
                          <TableCell className="text-center">
                            {log.success ? (
                              <CheckCircle className="w-4 h-4 text-green-500 mx-auto" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-500 mx-auto" />
                            )}
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setSelectedLog(log)}>
                                  详情
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>按工具统计</CardTitle>
              </CardHeader>
              <CardContent>
                {stats.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                    <BarChart3 className="w-12 h-12 mb-4" />
                    <p>暂无统计数据</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>工具</TableHead>
                        <TableHead className="text-right">调用次数</TableHead>
                        <TableHead className="text-right">总费用</TableHead>
                        <TableHead className="text-right">平均费用</TableHead>
                        <TableHead className="text-right">占比</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stats.map((stat) => (
                        <TableRow key={stat.tool}>
                          <TableCell>
                            <Badge variant="outline">{getToolName(stat.tool)}</Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {stat.count}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium">
                            ${stat.totalCost.toFixed(4)}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            ${(stat.totalCost / stat.count).toFixed(4)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant="secondary">
                              {summary?.totalCost ? ((stat.totalCost / summary.totalCost) * 100).toFixed(1) : 0}%
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* 详情弹窗 */}
      <AlertDialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>费用日志详情</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 pt-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">ID</p>
                    <p className="font-mono">{selectedLog?.id}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">时间</p>
                    <p>{selectedLog && formatTime(selectedLog.timestamp)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">工具</p>
                    <p>{selectedLog && getToolName(selectedLog.tool)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">模型</p>
                    <p className="font-mono">{selectedLog?.model}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">输入Token</p>
                    <p className="font-mono">{selectedLog?.inputTokens.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">输出Token</p>
                    <p className="font-mono">{selectedLog?.outputTokens.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">费用</p>
                    <p className="font-mono font-bold">${selectedLog?.totalCost.toFixed(4)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">耗时</p>
                    <p className="font-mono">{selectedLog?.duration}ms</p>
                  </div>
                </div>
                {selectedLog?.metadata && (
                  <div>
                    <p className="text-muted-foreground mb-2">元数据</p>
                    <pre className="bg-muted p-2 rounded text-xs overflow-auto">
                      {JSON.stringify(selectedLog.metadata, null, 2)}
                    </pre>
                  </div>
                )}
                {selectedLog?.error && (
                  <div>
                    <p className="text-muted-foreground mb-1">错误信息</p>
                    <p className="text-red-500 text-sm">{selectedLog.error}</p>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>关闭</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 清除确认弹窗 */}
      <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认清除费用日志</AlertDialogTitle>
            <AlertDialogDescription>
              此操作不可恢复，清除后所有费用记录将被永久删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearLogs} className="bg-destructive text-destructive-foreground">
              确认清除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
