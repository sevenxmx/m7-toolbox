import { NextRequest, NextResponse } from 'next/server';
import { getCostLogs, getCostSummary, getCostStatsByTool, clearCostLogs } from '@/lib/cost-logger';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const tool = searchParams.get('tool') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 100;
    const stats = searchParams.get('stats') === 'true';

    if (stats) {
      // 返回按工具分组的统计
      const statsData = getCostStatsByTool();
      const summary = getCostSummary();
      return NextResponse.json({
        success: true,
        stats: statsData,
        summary,
      });
    }

    // 返回日志列表
    const logs = getCostLogs({
      tool,
      startDate,
      endDate,
      limit,
    });

    const summary = getCostSummary();

    return NextResponse.json({
      success: true,
      logs,
      summary,
      total: logs.length,
    });
  } catch (error) {
    console.error('Failed to get cost logs:', error);
    return NextResponse.json(
      { success: false, error: '获取费用日志失败' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    clearCostLogs();
    return NextResponse.json({
      success: true,
      message: '费用日志已清除',
    });
  } catch (error) {
    console.error('Failed to clear cost logs:', error);
    return NextResponse.json(
      { success: false, error: '清除费用日志失败' },
      { status: 500 }
    );
  }
}
