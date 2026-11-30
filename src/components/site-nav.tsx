'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Settings, FileText, Info, Lightbulb, LucideIcon, MessageCircle, Menu, Home } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SiteLogo } from '@/components/site-logo';

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { label: '首页', href: '/', icon: Home },
  { label: '灵感', href: '/inspiration', icon: Lightbulb },
  { label: '动态', href: '/articles', icon: FileText },
  { label: '小助手', href: '/customer-service', icon: MessageCircle },
  { label: '关于', href: '/about', icon: Info },
];

interface SiteNavProps {
  showAdmin?: boolean;
}

export function SiteNav({ showAdmin = true }: SiteNavProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/95 backdrop-blur">
      <div className="flex h-14 items-center">
        {/* 左侧 Logo 区域 - 与分类栏宽度对齐 */}
        <div className="w-56 shrink-0 px-6 hidden lg:block">
          <SiteLogo />
        </div>

        {/* 移动端 Logo */}
        <div className="shrink-0 px-6 lg:hidden">
          <SiteLogo />
        </div>

        {/* 右侧导航区域 - 与 Banner 对齐 */}
        <div className="flex-1 flex items-center px-4">
          {/* 桌面端导航链接 */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              
              return (
                <Link key={item.href} href={item.href}>
                  <span
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                      active
                        ? 'text-primary bg-primary/10'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* 后台管理 */}
          <div className="flex items-center gap-2 ml-auto">
            {showAdmin && (
              <Link href="/admin/tools" className="hidden sm:flex">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Settings className="h-4 w-4" />
                  后台
                </Button>
              </Link>
            )}

            {/* 移动端汉堡菜单 */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden h-9 w-9">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72 p-0">
                <SheetTitle className="sr-only">导航菜单</SheetTitle>
                <SheetDescription className="sr-only">网站导航链接</SheetDescription>
                <div className="flex flex-col h-full">
                  {/* 移动端菜单头部 */}
                  <div className="flex items-center gap-2 p-4 border-b bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20">
                    <SiteLogo size="sm" />
                  </div>

                  {/* 移动端导航链接 */}
                  <nav className="flex flex-col p-2">
                    {NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={cn(
                            'flex items-center gap-3 px-4 py-3 rounded-lg transition-colors',
                            active 
                              ? 'bg-primary text-primary-foreground' 
                              : 'hover:bg-muted text-foreground'
                          )}
                        >
                          <Icon className="h-5 w-5" />
                          <span className="font-medium">{item.label}</span>
                        </Link>
                      );
                    })}
                  </nav>

                  {/* 移动端后台管理入口 */}
                  {showAdmin && (
                    <div className="mt-auto p-4 border-t">
                      <Link href="/admin/tools" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="outline" className="w-full gap-2">
                          <Settings className="h-4 w-4" />
                          后台管理
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
