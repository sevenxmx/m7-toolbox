import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';
import { promises as fs } from 'fs';
import path from 'path';

// SEO 配置类型
interface SEOConfig {
  site: {
    title: string;
    description: string;
    keywords: string;
    author: string;
    favicon: string;
  };
  openGraph: {
    type: string;
    siteName: string;
    locale: string;
    image: string;
  };
}

// 读取 SEO 配置
async function getSEOConfig(): Promise<SEOConfig> {
  try {
    const configPath = path.join(process.cwd(), 'data', 'seo.json');
    const data = await fs.readFile(configPath, 'utf-8');
    return JSON.parse(data);
  } catch {
    // 返回默认配置
    return {
      site: {
        title: 'Me七妙妙屋 - 免费在线工具箱',
        description: 'Me七妙妙屋提供PDF工具、图片处理、视频解析等多种免费在线工具，让工作更高效，让创意更简单。',
        keywords: '在线工具,PDF工具,图片压缩,视频解析,二维码生成,免费工具',
        author: 'Me七妙妙屋',
        favicon: '/favicon.ico',
      },
      openGraph: {
        type: 'website',
        siteName: 'Me七妙妙屋',
        locale: 'zh_CN',
        image: '/og-image.png',
      },
    };
  }
}

// 生成 metadata
export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSEOConfig();
  const baseUrl = process.env.COZE_PROJECT_DOMAIN_DEFAULT || 'http://localhost:5000';
  
  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: seo.site.title,
      template: `%s | ${seo.site.title.split(' - ')[0]}`,
    },
    description: seo.site.description,
    keywords: seo.site.keywords.split(',').map(k => k.trim()),
    authors: [{ name: seo.site.author }],
    icons: {
      icon: seo.site.favicon,
    },
    openGraph: {
      title: seo.site.title,
      description: seo.site.description,
      siteName: seo.openGraph.siteName,
      locale: seo.openGraph.locale,
      type: seo.openGraph.type as 'website',
      images: seo.openGraph.image ? [{ url: seo.openGraph.image }] : [],
    },
    robots: {
      index: true,
      follow: true,
    },
    generator: 'Next.js',
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="light" suppressHydrationWarning>
      <head suppressHydrationWarning>
        {/* 结构化数据 */}
        <script
          suppressHydrationWarning
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Me七妙妙屋',
              description: '免费在线工具箱',
              url: 'https://meiqi.com',
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: 'https://meiqi.com/search?q={search_term_string}',
                },
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <Providers>
          {children}
        </Providers>
      <Toaster />
      </body>
    </html>
  );
}
