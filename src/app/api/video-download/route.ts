import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const url = request.nextUrl.searchParams.get('url');
    const filename = request.nextUrl.searchParams.get('filename') || 'video.mp4';
    const platform = request.nextUrl.searchParams.get('platform') || '抖音';
    
    if (!url) {
      return NextResponse.json({ error: '缺少URL参数' }, { status: 400 });
    }
    
    // 根据平台设置不同的请求头
    const headers: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      'Accept': '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
    };
    
    // 根据平台设置Referer和Origin
    if (platform === 'B站' || url.includes('bilibili.com') || url.includes('bilivideo.com')) {
      headers['Referer'] = 'https://www.bilibili.com/';
      headers['Origin'] = 'https://www.bilibili.com';
      headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    } else if (platform === 'TikTok' || url.includes('tiktok.com') || url.includes('tikwm.com')) {
      headers['Referer'] = 'https://www.tiktok.com/';
      headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    } else if (platform === '抖音' || url.includes('douyin.com') || url.includes('aweme.snssdk.com') || url.includes('v16m-default')) {
      // 抖音需要移动端请求头和特定Referer
      headers['User-Agent'] = 'com.ss.android.ugc.aweme/280204 (Linux; U; Android 12; zh_CN; SM-G998B; Build/SP1A.210812.016; Cronet/TTNetVersion:b5b2d2e1 2022-06-28 QuicVersion:0144e336 2022-06-20)';
      headers['Referer'] = 'https://www.iesdouyin.com/';
      headers['Accept'] = 'application/json, text/plain, */*';
    } else {
      // 快手等其他平台
      headers['Referer'] = 'https://www.douyin.com/';
    }
    
    console.log(`[下载请求] 平台: ${platform}, URL: ${url.substring(0, 100)}...`);
    
    // 通过后端代理请求视频
    const response = await fetch(url, { headers });
    
    if (!response.ok) {
      console.error(`下载失败: ${response.status} ${response.statusText}`);
      return NextResponse.json({ error: `下载失败: ${response.status} - ${response.statusText}` }, { status: response.status });
    }
    
    // 获取内容长度和类型
    const contentLength = response.headers.get('Content-Length');
    const contentType = response.headers.get('Content-Type') || 'video/mp4';
    
    console.log(`[下载响应] Content-Type: ${contentType}, Content-Length: ${contentLength}`);
    
    // 使用流式传输，避免大文件内存问题
    return new NextResponse(response.body, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
        ...(contentLength ? { 'Content-Length': contentLength } : {}),
      },
    });
    
  } catch (error) {
    console.error('下载代理错误:', error);
    return NextResponse.json({ error: '下载失败，请稍后重试' }, { status: 500 });
  }
}
