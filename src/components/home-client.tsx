'use client';

import { ToolGrid } from '@/components/tool-grid';
import type { ToolConfig } from '@/lib/tools';
import { SidebarNav } from '@/components/sidebar-nav';
import { SiteFooter } from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Wrench, TrendingUp, Users, ChevronLeft, ChevronRight, ArrowRight, Zap, Shield, Clock, Star, Quote } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';

// Banner 数据类型
interface BannerConfig {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  gradient: string;
  image: string;
  link: string;
  visible: boolean;
  order: number;
}

// 工具数据类型（与 ToolConfig 保持一致）
interface ToolItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  href: string;
  visible: boolean;
  order: number;
}

// 统计数据
const STATS = [
  { label: '工具总数', value: 20, icon: Wrench, suffix: '+' },
  { label: '累计使用', value: 12580, icon: TrendingUp, suffix: '' },
  { label: '服务用户', value: 3500, icon: Users, suffix: '+' },
];

// 服务优势
const ADVANTAGES = [
  {
    icon: Zap,
    title: '快速高效',
    description: '秒级响应，即刻处理，节省您的宝贵时间',
    color: 'text-amber-500',
    bgColor: 'bg-amber-500/10',
  },
  {
    icon: Shield,
    title: '安全可靠',
    description: '数据传输加密，处理完自动删除，保护您的隐私安全',
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500/10',
  },
  {
    icon: Clock,
    title: '随时可用',
    description: '7×24小时在线服务，随时随地免费使用',
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
  },
  {
    icon: Star,
    title: '持续更新',
    description: '个人独立维护，持续优化升级，为您提供更好体验',
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
  },
];

// 用户评价
const TESTIMONIALS = [
  {
    id: 1,
    name: '设计师小王',
    avatar: '/avatars/wang.svg',
    role: 'UI设计师',
    content: '图片压缩和格式转换工具太好用，帮我节省了大量时间，强烈推荐！',
    rating: 5,
  },
  {
    id: 2,
    name: '运营小李',
    avatar: '/avatars/li.svg',
    role: '新媒体运营',
    content: '视频解析功能非常强大，一键下载无水印，工作效率提升不少。',
    rating: 5,
  },
  {
    id: 3,
    name: '学生小陈',
    avatar: '/avatars/chen.svg',
    role: '大学生',
    content: 'PDF工具太实用了，在线就能合并拆分，不用安装软件，非常方便！',
    rating: 5,
  },
  {
    id: 4,
    name: '程序员小张',
    avatar: '/avatars/zhang.svg',
    role: '前端开发',
    content: '二维码生成工具很方便，一键生成各种样式，日常开发必备神器！',
    rating: 5,
  },
];

// 数字动画组件
function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const duration = 1500;
    const steps = 40;
    const stepValue = value / steps;
    let current = 0;
    
    const timer = setInterval(() => {
      current += stepValue;
      if (current >= value) {
        setDisplayValue(value);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(current));
      }
    }, duration / steps);

    return () => clearInterval(timer);
  }, [value]);

  const formatNumber = (num: number) => {
    if (num >= 10000) {
      return (num / 10000).toFixed(1) + 'w';
    }
    return num.toLocaleString();
  };

  return (
    <span className="tabular-nums font-semibold">
      {formatNumber(displayValue)}{suffix}
    </span>
  );
}

// 轮播图组件
function BannerCarousel({ initialBanners }: { initialBanners?: BannerConfig[] }) {
  const [banners, setBanners] = useState<BannerConfig[]>(initialBanners || []);
  const [currentSlide, setCurrentSlide] = useState(0);

  // 仅在无初始数据时才 fetch
  useEffect(() => {
    if (initialBanners && initialBanners.length > 0) return;
    fetch('/api/admin/banners')
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          const visibleBanners = result.data
            .filter((b: BannerConfig) => b.visible)
            .sort((a: BannerConfig, b: BannerConfig) => a.order - b.order);
          setBanners(visibleBanners);
        }
      })
      .catch(() => {});
  }, [initialBanners]);

  const nextSlide = useCallback(() => {
    if (banners.length === 0) return;
    setCurrentSlide((prev) => (prev + 1) % banners.length);
  }, [banners.length]);

  const prevSlide = useCallback(() => {
    if (banners.length === 0) return;
    setCurrentSlide((prev) => (prev - 1 + banners.length) % banners.length);
  }, [banners.length]);

  // 自动轮播
  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(nextSlide, 4000);
    return () => clearInterval(timer);
  }, [nextSlide, banners.length]);

  if (banners.length === 0) {
    return (
      <div className="h-full rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 flex items-center justify-center min-h-[120px]">
        <span className="text-white text-sm">暂无 Banner</span>
      </div>
    );
  }

  return (
    <div className="relative h-full rounded-lg overflow-hidden min-h-[80px]">
      {/* 轮播内容 */}
      <div 
        className="flex h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${currentSlide * 100}%)` }}
      >
        {banners.map((banner) => {
          const hasImage = banner.image && banner.image.length > 0;
          const hasLink = banner.link && banner.link.length > 0;
          const isExternalLink = hasLink && (banner.link.startsWith('http://') || banner.link.startsWith('https://'));
          
          const bannerContent = hasImage ? (
            <div
              key={banner.id}
              className="w-full h-full shrink-0 relative"
            >
              <img 
                src={banner.image} 
                alt={banner.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/40 to-transparent flex items-center">
                <div className="text-white pl-4 sm:pl-8 md:pl-12 pr-4">
                  <h2 className="text-base sm:text-lg md:text-xl font-bold mb-1">{banner.title}</h2>
                  <p className="text-white/90 text-xs sm:text-sm mb-1 hidden sm:block">{banner.subtitle}</p>
                  <p className="text-white/70 text-xs mb-2 hidden md:block">{banner.description}</p>
                  {hasLink && (
                    <Button size="sm" variant="secondary" className="bg-white/20 hover:bg-white/30 text-white border-white/30 h-7 text-xs">
                      立即体验
                      <ArrowRight className="ml-1 h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div
              key={banner.id}
              className={`w-full h-full shrink-0 flex items-center bg-gradient-to-r ${banner.gradient}`}
            >
              <div className="text-white pl-4 sm:pl-8 md:pl-12 pr-4">
                <h2 className="text-base sm:text-lg md:text-xl font-bold mb-1">{banner.title}</h2>
                <p className="text-white/90 text-xs sm:text-sm mb-1 hidden sm:block">{banner.subtitle}</p>
                <p className="text-white/70 text-xs mb-2 hidden md:block">{banner.description}</p>
                {hasLink && (
                  <Button size="sm" variant="secondary" className="bg-white/20 hover:bg-white/30 text-white border-white/30 h-7 text-xs">
                    立即体验
                    <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          );
          
          // 如果有链接，包装成可点击的元素
          if (hasLink) {
            return (
              <a
                key={banner.id}
                href={banner.link}
                target={isExternalLink ? '_blank' : undefined}
                rel={isExternalLink ? 'noopener noreferrer' : undefined}
                className="w-full h-full shrink-0 block cursor-pointer"
              >
                {bannerContent}
              </a>
            );
          }
          
          return bannerContent;
        })}
      </div>

      {/* 导航按钮 - 只有多张时显示 */}
      {banners.length > 1 && (
        <>
          <button
            onClick={prevSlide}
            className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors touch-manipulation"
          >
            <ChevronLeft className="h-4 w-4 text-white" />
          </button>
          <button
            onClick={nextSlide}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors touch-manipulation"
          >
            <ChevronRight className="h-4 w-4 text-white" />
          </button>

          {/* 指示器 */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
            {banners.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className={`h-1.5 rounded-full transition-all touch-manipulation ${
                  index === currentSlide 
                    ? 'w-5 bg-white' 
                    : 'w-1.5 bg-white/50 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// 平台数据组件
function PlatformStats() {
  return (
    <div className="bg-card rounded-lg p-3 sm:p-4 flex flex-col border border-border/40 h-full">
      {/* 标题 */}
      <h3 className="text-xs sm:text-sm font-medium text-foreground mb-2 sm:mb-3 flex items-center gap-1">
        <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-primary" />
        平台数据
      </h3>
      
      {/* 统计数据 - 自适应填充 */}
      <div className="flex-1 grid grid-cols-3 gap-1 sm:gap-2 content-center py-1">
        {STATS.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="flex flex-col items-center justify-center">
              <div className="flex items-center justify-center rounded-lg bg-primary/10 mb-1 sm:mb-1.5 aspect-square w-1/2 max-w-[28px] sm:max-w-[36px] md:max-w-[44px]">
                <Icon className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 text-primary" />
              </div>
              <div className="text-sm sm:text-lg md:text-xl font-bold text-foreground">
                <AnimatedNumber value={stat.value} suffix={stat.suffix} />
              </div>
              <div className="text-[10px] sm:text-xs md:text-sm text-muted-foreground">{stat.label}</div>
            </div>
          );
        })}
      </div>

      {/* 快捷入口 */}
      <div className="pt-2 sm:pt-3 border-t border-border/40 mt-2 sm:mt-3">
        <p className="text-[10px] sm:text-xs text-muted-foreground mb-1.5 sm:mb-2">热门工具</p>
        <div className="flex flex-wrap gap-0.5 sm:gap-1">
          <a href="/tools/pdf-merge" className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors">PDF合并</a>
          <a href="/tools/qrcode" className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors">二维码</a>
          <a href="/tools/image-compress" className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors">图片压缩</a>
          <a href="/tools/video-parse" className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors">视频解析</a>
        </div>
      </div>
    </div>
  );
}

// 服务优势组件
function ServiceAdvantages() {
  return (
    <section className="py-6 sm:py-8 px-4 border-t border-border/40">
      <div className="mb-4 sm:mb-6">
        <h2 className="text-lg sm:text-xl font-bold text-foreground">服务优势</h2>
        <p className="text-sm text-muted-foreground mt-1">为什么选择我们</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {ADVANTAGES.map((adv) => {
          const Icon = adv.icon;
          return (
            <Card key={adv.title} className="border-border/40 shadow-none">
              <CardContent className="pt-3 sm:pt-4 pb-3 sm:pb-4">
                <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg ${adv.bgColor} flex items-center justify-center mb-2 sm:mb-3`}>
                  <Icon className={`h-4 w-4 sm:h-5 sm:w-5 ${adv.color}`} />
                </div>
                <h3 className="font-semibold text-foreground mb-1 text-sm sm:text-base">{adv.title}</h3>
                <p className="text-xs sm:text-sm text-muted-foreground">{adv.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

// 用户评价组件
function Testimonials() {
  return (
    <section className="py-6 sm:py-8 px-4 border-t border-border/40 bg-muted/10">
      <div className="mb-4 sm:mb-6">
        <h2 className="text-lg sm:text-xl font-bold text-foreground">用户评价</h2>
        <p className="text-sm text-muted-foreground mt-1">听听他们怎么说</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {TESTIMONIALS.map((testimonial) => (
          <Card key={testimonial.id} className="border-border/40 shadow-none">
            <CardContent className="pt-3 sm:pt-4">
              <Quote className="h-5 w-5 sm:h-6 sm:w-6 text-primary/30 mb-2" />
              <p className="text-xs sm:text-sm text-foreground mb-3 sm:mb-4 leading-relaxed">
                {testimonial.content}
              </p>
              <div className="flex items-center gap-2 sm:gap-2.5">
                <img 
                  src={testimonial.avatar} 
                  alt={testimonial.name}
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-foreground text-xs sm:text-sm truncate">{testimonial.name}</div>
                  <div className="text-[10px] sm:text-xs text-muted-foreground truncate">{testimonial.role}</div>
                </div>
              </div>
              <div className="flex mt-2">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star key={i} className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-amber-400 fill-amber-400" />
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

// 客户端首页组件 - 接收 SSR 注入的数据
export function HomeClient({ 
  initialBanners, 
  initialTools 
}: { 
  initialBanners?: BannerConfig[];
  initialTools?: ToolItem[];
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col lg:flex-row">
      {/* 左侧导航栏 - 桌面端 */}
      <SidebarNav />

      {/* 右侧内容区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 顶部：Banner + 平台数据 */}
        <section className="p-3 sm:p-4 border-b border-border/40">
          <div className="flex flex-col lg:flex-row gap-3 sm:gap-4 lg:gap-4 lg:items-stretch">
            {/* Banner 轮播 - 移动端全宽，PC端70% */}
            <div className="w-full lg:w-[70%]">
              <div className="aspect-[16/9] sm:aspect-[32/7] lg:aspect-auto lg:h-full w-full">
                <BannerCarousel initialBanners={initialBanners} />
              </div>
            </div>
            {/* 平台数据 - 移动端隐藏，PC端30% */}
            <div className="w-full lg:w-[30%] hidden lg:block">
              <div className="h-full">
                <PlatformStats />
              </div>
            </div>
          </div>
        </section>

        {/* 工具列表区域 */}
        <section className="p-3 sm:p-4 flex-1">
          <ToolGrid initialToolConfigs={initialTools} />
        </section>

        {/* 服务优势 */}
        <ServiceAdvantages />

        {/* 用户评价 */}
        <Testimonials />

        {/* 页脚 */}
        <SiteFooter />
      </div>
    </div>
  );
}


