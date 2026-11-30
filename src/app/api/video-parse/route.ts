import { NextRequest, NextResponse } from 'next/server';
import { signABogus } from '@/lib/douyin-sign';

// 抖音签名依赖 Buffer，固定使用 Node.js 运行时
export const runtime = 'nodejs';

// 平台检测
function detectPlatform(url: string): string | null {
  if (url.includes('douyin.com')) return '抖音';
  if (url.includes('tiktok.com')) return 'TikTok';
  if (url.includes('kuaishou.com')) return '快手';
  if (url.includes('xiaohongshu.com') || url.includes('xhslink.com')) return '小红书';
  if (url.includes('weibo.com')) return '微博';
  if (url.includes('bilibili.com') || url.includes('b23.tv')) return 'B站';
  return null;
}

const DOUYIN_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

// 从抖音短链接获取视频ID
async function getDouyinVideoId(shortUrl: string): Promise<string | null> {
  try {
    const response = await fetch(shortUrl, {
      method: 'HEAD',
      redirect: 'manual',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
    });

    const location = response.headers.get('location');
    if (location) {
      const match = location.match(/(?:video|note)\/(\d+)/);
      if (match) return match[1];
    }

    // 部分短链不返回 302，回退为跟随跳转后从最终地址取 ID
    const followed = await fetch(shortUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
    });
    const finalMatch = followed.url.match(/(?:video|note)\/(\d+)/);
    return finalMatch ? finalMatch[1] : null;
  } catch (error) {
    console.error('获取抖音视频ID失败:', error);
    return null;
  }
}

// 从各种形式的抖音链接中解析出 aweme_id
async function resolveDouyinVideoId(url: string): Promise<string | null> {
  if (url.includes('v.douyin.com') || url.includes('vm.douyin.com')) {
    const fromShort = await getDouyinVideoId(url);
    if (fromShort) return fromShort;
  }

  const pathMatch = url.match(/(?:video|note)\/(\d+)/);
  if (pathMatch) return pathMatch[1];

  try {
    const modalId = new URL(url).searchParams.get('modal_id');
    if (modalId && /^\d+$/.test(modalId)) return modalId;
  } catch {
    // 忽略非法 URL，交给后续判空
  }

  return null;
}

// 随机 19 位 webid，用于填补浏览器指纹参数
function randomWebId(): string {
  let id = '';
  for (let i = 0; i < 19; i++) id += Math.floor(Math.random() * 10);
  return id;
}

function readCookie(cookie: string, name: string): string {
  const match = cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return match ? match[1].trim() : '';
}

// 组装 detail 接口查询串（签名必须与实际发出的串完全一致）
function buildDouyinQuery(awemeId: string, cookie: string): { query: string; uifid: string } {
  const uifid = readCookie(cookie, 'UIFID') || readCookie(cookie, 'UIFID_TEMP');
  const verifyFp = readCookie(cookie, 's_v_web_id');
  const msToken = readCookie(cookie, 'msToken');

  const params: Record<string, string> = {
    device_platform: 'webapp',
    aid: '6383',
    channel: 'channel_pc_web',
    aweme_id: awemeId,
    pc_client_type: '1',
    version_code: '190600',
    version_name: '19.6.0',
    cookie_enabled: 'true',
    browser_language: 'zh-CN',
    browser_platform: 'Win32',
    browser_name: 'Chrome',
    browser_version: '125.0.0.0',
    browser_online: 'true',
    engine_name: 'Blink',
    engine_version: '125.0.0.0',
    os_name: 'Windows',
    os_version: '10',
    cpu_core_num: '8',
    device_memory: '8',
    platform: 'PC',
    screen_width: '1920',
    screen_height: '1080',
    webid: randomWebId(),
    msToken,
    uifid,
    verifyFp,
    fp: verifyFp,
  };

  const query = Object.entries(params)
    .filter(([, value]) => value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return { query, uifid };
}

function firstUrl(node: unknown): string {
  const list = (node as Record<string, unknown> | undefined)?.url_list;
  return Array.isArray(list) && typeof list[0] === 'string' ? (list[0] as string) : '';
}

// 抖音视频解析
async function parseDouyin(url: string) {
  const cookie = (process.env.DOUYIN_COOKIE || '').trim();
  if (!cookie) {
    return {
      success: false,
      error:
        '抖音解析需要在服务器配置 DOUYIN_COOKIE 环境变量（抖音网页版登录后的 Cookie），当前未配置',
    };
  }

  try {
    const videoId = await resolveDouyinVideoId(url);
    if (!videoId) {
      return { success: false, error: '无法从链接识别抖音视频ID，请粘贴完整的抖音分享链接' };
    }

    const { query, uifid } = buildDouyinQuery(videoId, cookie);
    const aBogus = signABogus(query, DOUYIN_UA);
    const apiUrl = `https://www.douyin.com/aweme/v1/web/aweme/detail/?${query}&a_bogus=${encodeURIComponent(aBogus)}`;

    const headers: Record<string, string> = {
      'User-Agent': DOUYIN_UA,
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      Referer: `https://www.douyin.com/video/${videoId}`,
      Cookie: cookie,
      // Argus 风控前置校验，缺少该头会直接返回 403
      'x-tt-argus': '1',
    };
    if (uifid) headers.uifid = uifid;

    const response = await fetch(apiUrl, { headers, cache: 'no-store' });
    const text = await response.text();

    if (!response.ok) {
      return {
        success: false,
        error: `抖音接口返回 ${response.status}，Cookie 可能已失效，请更新 DOUYIN_COOKIE`,
      };
    }

    if (!text) {
      return {
        success: false,
        error:
          '抖音返回空数据：Cookie 已失效或不完整，请重新登录抖音网页版后更新 DOUYIN_COOKIE',
      };
    }

    let data: Record<string, unknown>;
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return { success: false, error: '抖音返回内容无法解析，请稍后重试' };
    }

    const detail = data.aweme_detail as Record<string, unknown> | undefined;
    if (!detail) {
      return { success: false, error: '抖音未返回视频信息，可能是私密、已删除或需要登录的视频' };
    }

    const video = detail.video as Record<string, unknown> | undefined;
    let videoUrl =
      firstUrl(video?.play_addr) || firstUrl(video?.play_addr_h264) || firstUrl(video?.download_addr);
    videoUrl = videoUrl.replace(/playwm/g, 'play');

    const author = detail.author as Record<string, unknown> | undefined;
    const statistics = detail.statistics as Record<string, unknown> | undefined;
    const music = detail.music as Record<string, unknown> | undefined;
    const rawDuration = video?.duration;
    const durationMs = typeof rawDuration === 'number' ? rawDuration : 0;

    if (!videoUrl) {
      return { success: false, error: '抖音未返回视频播放地址，该内容可能是图文或受版权限制' };
    }

    return {
      success: true,
      platform: '抖音',
      title: (detail.desc as string) || '',
      author: (author?.nickname as string) || '',
      cover: firstUrl(video?.cover),
      videoUrl,
      musicUrl: firstUrl(music?.play_url) || undefined,
      duration: durationMs ? `${Math.floor(durationMs / 1000)}秒` : undefined,
      likeCount: (statistics?.digg_count as number | undefined)?.toLocaleString(),
      shareCount: (statistics?.share_count as number | undefined)?.toLocaleString(),
    };
  } catch (error) {
    console.error('抖音解析错误:', error);
    return { success: false, error: '抖音解析异常，请稍后重试' };
  }
}

// TikTok视频解析
async function parseTiktok(url: string) {
  try {
    const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`;

    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const data = await response.json();

    if (data.code === 0 && data.data) {
      const video = data.data;
      return {
        success: true,
        platform: 'TikTok',
        title: video.title || '',
        author: video.author?.nickname || '',
        cover: video.cover,
        videoUrl: video.play || video.hdplay,
        musicUrl: video.music,
        duration: video.duration ? `${video.duration}秒` : undefined,
      };
    }

    return null;
  } catch (error) {
    console.error('TikTok解析错误:', error);
    return null;
  }
}

// B站请求头（Referer/Origin 缺失容易触发风控）
const BILI_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
  Origin: 'https://www.bilibili.com',
};

function qualityLabel(quality: number): string {
  const map: Record<number, string> = {
    120: '4K',
    116: '1080P60',
    112: '1080P+',
    80: '1080P',
    74: '720P60',
    64: '720P',
    32: '480P',
    16: '360P',
  };
  return map[quality] || (quality ? `${quality}` : '未知');
}

// 取匿名 buvid3/buvid4，降低 B站 -352/-412 风控概率
async function getBilibiliCookie(): Promise<string> {
  try {
    const response = await fetch('https://api.bilibili.com/x/frontend/finger/spi', {
      headers: BILI_HEADERS,
      cache: 'no-store',
    });
    const data = (await response.json()) as {
      data?: { b_3?: string; b_4?: string };
    };
    const parts: string[] = [];
    if (data?.data?.b_3) parts.push(`buvid3=${data.data.b_3}`);
    if (data?.data?.b_4) parts.push(`buvid4=${data.data.b_4}`);
    return parts.join('; ');
  } catch {
    return '';
  }
}

// B站视频解析
async function parseBilibili(url: string) {
  try {
    // 提取BV号或AV号
    let bvid = '';
    let aid = '';

    // 匹配BV号
    const bvMatch = url.match(/BV[\w]+/i);
    if (bvMatch) {
      bvid = bvMatch[0];
    }

    // 匹配AV号
    const avMatch = url.match(/av(\d+)/i);
    if (avMatch) {
      aid = avMatch[1];
    }

    // 处理短链接 b23.tv：先跟随跳转取最终地址，取不到再抓 HTML 里的 BV 号
    if (url.includes('b23.tv') && !bvid && !aid) {
      try {
        const response = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          headers: BILI_HEADERS,
        });
        const finalUrl = response.url || '';
        bvid = finalUrl.match(/BV[0-9A-Za-z]+/)?.[0] || '';
        aid = finalUrl.match(/av(\d+)/i)?.[1] || '';
        if (!bvid && !aid) {
          const html = await response.text();
          bvid = html.match(/BV[0-9A-Za-z]{10}/)?.[0] || '';
        }
      } catch (e) {
        console.error('B站短链接解析失败:', e);
      }
    }

    if (!bvid && !aid) {
      return { success: false, error: '无法从链接识别B站视频ID（BV号），请粘贴完整视频链接' };
    }

    // 带上匿名 buvid，降低 -352/-412 风控概率
    const cookie = await getBilibiliCookie();
    const headers: Record<string, string> = cookie
      ? { ...BILI_HEADERS, Cookie: cookie }
      : { ...BILI_HEADERS };

    // 获取视频信息
    const infoUrl = bvid
      ? `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`
      : `https://api.bilibili.com/x/web-interface/view?aid=${aid}`;

    const infoResponse = await fetch(infoUrl, { headers, cache: 'no-store' });

    const infoData = await infoResponse.json();

    if (infoData.code !== 0 || !infoData.data) {
      const code = infoData.code as number;
      const message =
        code === -412 || code === -352
          ? `B站风控拦截（${code}），当前服务器网络环境被限制，请稍后重试或更换部署节点`
          : `B站接口返回错误（${code}）：${infoData.message || '未知错误'}`;
      return { success: false, error: message };
    }

    const videoData = infoData.data;
    const cid = videoData.cid;
    const title = videoData.title;
    const author = videoData.owner?.name;
    const cover = videoData.pic;
    const duration = videoData.duration;
    const desc = videoData.desc;
    const videoBvid = bvid || videoData.bvid;

    let videoUrl = '';
    let audioUrl = '';
    let qualityDesc = '';

    // 先试传统格式（视频音频合一的 durl）
    const legacyResponse = await fetch(
      `https://api.bilibili.com/x/player/playurl?bvid=${videoBvid}&cid=${cid}&qn=64&fnver=0&fnval=0&fourk=0`,
      { headers, cache: 'no-store' },
    );

    const legacyData = await legacyResponse.json();

    if (legacyData.code === 0 && legacyData.data?.durl?.[0]?.url) {
      videoUrl = legacyData.data.durl[0].url;
      qualityDesc = qualityLabel(legacyData.data.quality as number);
    } else {
      // 回退 DASH：取清晰度最高的一路（原逻辑取 video[0]，拿到的是最低清晰度）
      const dashResponse = await fetch(
        `https://api.bilibili.com/x/player/playurl?bvid=${videoBvid}&cid=${cid}&qn=80&fnver=0&fnval=4048&fourk=1`,
        { headers, cache: 'no-store' },
      );

      const dashData = await dashResponse.json();
      const streams = dashData.data?.dash?.video as
        | Array<Record<string, unknown>>
        | undefined;
      const audios = dashData.data?.dash?.audio as
        | Array<Record<string, unknown>>
        | undefined;

      if (dashData.code === 0 && streams && streams.length > 0) {
        const best = [...streams].sort(
          (a, b) => Number(b.height || 0) - Number(a.height || 0),
        )[0];
        videoUrl = (best.baseUrl as string) || (best.base_url as string) || '';
        qualityDesc = `${best.height}P`;
      }
      if (audios && audios.length > 0) {
        audioUrl = (audios[0].baseUrl as string) || (audios[0].base_url as string) || '';
      }
    }

    if (!videoUrl) {
      return {
        success: false,
        error: '未获取到B站播放地址，可能是充电专属、番剧或地区限制视频',
      };
    }

    // 统计数据
    const stat = videoData.stat;

    return {
      success: true,
      platform: 'B站',
      title: title || '',
      author: author || '',
      cover: cover ? cover.replace('http://', 'https://') : undefined,
      videoUrl: videoUrl,
      audioUrl: audioUrl,
      quality: qualityDesc,
      duration: duration ? `${Math.floor(duration / 60)}分${duration % 60}秒` : undefined,
      likeCount: stat.like?.toLocaleString(),
      shareCount: stat.share?.toLocaleString(),
      viewCount: stat.view?.toLocaleString(),
      description: desc?.substring(0, 200),
      bvid: bvid || videoData.bvid,
      cid: cid,
    };

  } catch (error) {
    console.error('B站解析错误:', error);
    return { success: false, error: 'B站解析异常，请稍后重试' };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const url = body.url;

    if (!url) {
      return NextResponse.json({
        success: false,
        error: '请提供视频链接',
      });
    }

    const platform = detectPlatform(url);

    if (!platform) {
      return NextResponse.json({
        success: false,
        error: '不支持的平台，目前支持：抖音、TikTok、B站',
      });
    }

    let result = null;

    switch (platform) {
      case '抖音':
        result = await parseDouyin(url);
        break;
      case 'TikTok':
        result = await parseTiktok(url);
        break;
      case 'B站':
        result = await parseBilibili(url);
        break;
      case '快手':
      case '小红书':
      case '微博':
        result = {
          success: false,
          error: `${platform}解析功能暂时不可用`,
        };
        break;
    }

    if (!result) {
      return NextResponse.json({
        success: false,
        error: '解析失败，请确认链接正确且视频公开可见',
      });
    }

    return NextResponse.json(result);

  } catch (error) {
    console.error('解析错误:', error);
    return NextResponse.json({
      success: false,
      error: '服务器错误，请稍后重试',
    });
  }
}
