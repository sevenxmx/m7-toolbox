'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Settings, FileText, Sparkles, Layout, MessageCircle, Home, Image, Search, Globe, DollarSign } from 'lucide-react';

interface AdminNavProps {
  current: 'tools' | 'articles' | 'inspirations' | 'pages' | 'customer-service' | 'banners' | 'seo' | 'site-config' | 'ai-cost-logs';
}

export function AdminNav({ current }: AdminNavProps) {
  const navItems = [
    { key: 'tools', label: '工具', href: '/admin/tools', icon: Settings },
    { key: 'ai-cost-logs', label: 'AI费用', href: '/admin/ai-cost-logs', icon: DollarSign },
    { key: 'banners', label: 'Banner', href: '/admin/banners', icon: Image },
    { key: 'site-config', label: '网站设置', href: '/admin/site-config', icon: Globe },
    { key: 'articles', label: '文章', href: '/admin/articles', icon: FileText },
    { key: 'inspirations', label: '灵感', href: '/admin/inspirations', icon: Sparkles },
    { key: 'pages', label: '单页', href: '/admin/pages', icon: Layout },
    { key: 'seo', label: 'SEO', href: '/admin/seo', icon: Search },
    { key: 'customer-service', label: '小助手', href: '/admin/customer-service', icon: MessageCircle },
  ] as const;

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="container flex h-16 items-center px-4 justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            <h1 className="text-xl font-bold">后台管理</h1>
          </div>
          <nav className="flex items-center gap-1 ml-4 flex-wrap">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = current === item.key;
              return (
                <Link key={item.key} href={item.href}>
                  <Button variant={isActive ? 'default' : 'ghost'} size="sm">
                    <Icon className="mr-2 h-4 w-4" />
                    {item.label}
                  </Button>
                </Link>
              );
            })}
          </nav>
        </div>
        <Link href="/">
          <Button variant="ghost" size="sm">
            <Home className="mr-2 h-4 w-4" />
            返回首页
          </Button>
        </Link>
      </div>
    </header>
  );
}
