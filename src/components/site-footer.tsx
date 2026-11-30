'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface SiteConfig {
  siteName: string;
  footer: {
    slogan: string;
  };
}

const DEFAULT_CONFIG: SiteConfig = {
  siteName: 'Me七妙妙屋',
  footer: {
    slogan: '让工作更高效，让创意更简单',
  },
};

export function SiteFooter() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    fetch('/api/admin/site-config')
      .then(res => res.json())
      .then(result => {
        if (result.success && result.data) {
          setConfig(result.data);
        }
      })
      .catch(() => {
        // 保持默认配置
      });
  }, []);

  return (
    <footer className="border-t border-border/40 py-3 sm:py-4 bg-muted/20 mt-auto">
      <div className="flex flex-col md:flex-row items-center justify-between gap-2 sm:gap-3 text-sm text-muted-foreground px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 text-center sm:text-left">
          <span className="font-medium text-foreground">{config.siteName}</span>
          <span className="hidden sm:inline">-</span>
          <span>{config.footer.slogan}</span>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          <Link href="/about" className="hover:text-foreground transition-colors touch-manipulation">关于我们</Link>
          <Link href="/customer-service" className="hover:text-foreground transition-colors touch-manipulation">联系小助手</Link>
        </div>
      </div>
    </footer>
  );
}
