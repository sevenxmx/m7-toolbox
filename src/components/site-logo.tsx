'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Grid3X3 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LogoConfig {
  type: 'text' | 'image';
  text: string;
  image: string;
  iconBackground: string;
}

interface SiteConfig {
  siteName: string;
  logo: LogoConfig;
}

interface SiteLogoProps {
  className?: string;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

// 默认配置
const DEFAULT_CONFIG: SiteConfig = {
  siteName: 'Me七妙妙屋',
  logo: {
    type: 'text',
    text: 'Me七妙妙屋',
    image: '',
    iconBackground: 'from-purple-500 to-pink-500',
  },
};

// 优化移动端尺寸
const sizeClasses = {
  sm: { icon: 'h-7 w-7', text: 'text-sm', innerIcon: 'h-3.5 w-3.5' },
  md: { icon: 'h-9 w-9', text: 'text-base', innerIcon: 'h-4.5 w-4.5' },
  lg: { icon: 'h-10 w-10', text: 'text-lg', innerIcon: 'h-5 w-5' },
};

// 全局配置缓存
let cachedConfig: SiteConfig | null = null;
let configLoaded = false;

// 基础Logo组件
function LogoComponent({ className, showText = true, size = 'md', config }: SiteLogoProps & { config: SiteConfig }) {
  const sizes = sizeClasses[size];

  // 图片Logo
  if (config.logo.type === 'image' && config.logo.image) {
    return (
      <Link href="/" className={cn('flex items-center gap-2', className)}>
        <img 
          src={config.logo.image} 
          alt={config.siteName} 
          className={cn(sizes.icon, 'object-contain rounded-xl')}
        />
        {showText && (
          <span className={cn('font-bold text-foreground', sizes.text)}>
            {config.siteName}
          </span>
        )}
      </Link>
    );
  }

  // 文字Logo
  return (
    <Link href="/" className={cn('flex items-center gap-2', className)}>
      <div className={cn(
        'flex items-center justify-center rounded-xl bg-gradient-to-br',
        sizes.icon,
        config.logo.iconBackground || 'from-purple-500 to-pink-500'
      )}>
        <Grid3X3 className={cn('text-white', sizes.innerIcon)} />
      </div>
      {showText && (
        <span className={cn('font-bold text-foreground', sizes.text)}>
          {config.logo.text || config.siteName}
        </span>
      )}
    </Link>
  );
}

// 导出的Logo组件
export function SiteLogo(props: SiteLogoProps) {
  const [config, setConfig] = useState<SiteConfig | null>(cachedConfig);
  const [loading, setLoading] = useState(!configLoaded);

  useEffect(() => {
    // 如果已经有缓存配置，直接使用
    if (cachedConfig) {
      setConfig(cachedConfig);
      setLoading(false);
      return;
    }

    // 加载配置
    fetch('/api/admin/site-config')
      .then(res => res.json())
      .then(result => {
        if (result.success && result.data) {
          cachedConfig = result.data;
          setConfig(result.data);
        }
        configLoaded = true;
        setLoading(false);
      })
      .catch(() => {
        configLoaded = true;
        setLoading(false);
      });
  }, []);

  // 加载中显示占位符，避免闪烁
  if (loading || !config) {
    const sizes = sizeClasses[props.size || 'md'];
    return (
      <div className={cn('flex items-center gap-2', props.className)}>
        <div className={cn(sizes.icon, 'rounded-xl bg-muted animate-pulse')} />
        {props.showText !== false && (
          <div className={cn(sizes.text, 'h-4 w-24 bg-muted rounded animate-pulse')} />
        )}
      </div>
    );
  }

  return <LogoComponent {...props} config={config} />;
}
