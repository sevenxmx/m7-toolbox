'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Settings, FileText, Info, Lightbulb, LucideIcon, MessageCircle, Menu, Home, Wrench } from 'lucide-react';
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

interface SidebarNavProps {
  showAdmin?: boolean;
}

export function SidebarNav({ showAdmin = true }: SidebarNavProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  // 桌面端侧边栏
  const DesktopSidebar = () => (
    <aside className="w-56 shrink-0 border-r border-border/40 bg-muted/10 hidden lg:flex flex-col h-screen sticky top-0">
      {/* Logo 区域 */}
      <div className="p-4 border-b border-border/40">
        <SiteLogo />
      </div>

      {/* 导航菜单 */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          
          return (
            <Link key={item.href} href={item.href}>
              <span
                className={cn(
                  'flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground font-medium'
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

      {/* 后台管理按钮 */}
      {showAdmin && (
        <div className="p-4 border-t border-border/40">
          <Link href="/admin/tools">
            <Button variant="outline" className="w-full gap-2">
              <Settings className="h-4 w-4" />
              后台管理
            </Button>
          </Link>
        </div>
      )}
    </aside>
  );

  // 移动端顶部导航
  const MobileNav = () => (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/95 backdrop-blur lg:hidden">
      <div className="flex h-14 items-center px-4 gap-2">
        {/* 移动端 Logo */}
        <div className="flex-1 min-w-0">
          <SiteLogo size="sm" />
        </div>

        {/* 右侧按钮区 */}
        <div className="flex items-center gap-1">
          {/* 后台入口 */}
          {showAdmin && (
            <Link href="/admin/tools" className="hidden sm:block">
              <Button variant="ghost" size="sm" className="gap-1.5 h-9 px-3">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">后台</span>
              </Button>
            </Link>
          )}
          
          {/* 移动端汉堡菜单 */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-10 w-10">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px] sm:w-[320px] p-0">
              <SheetTitle className="sr-only">导航菜单</SheetTitle>
              <SheetDescription className="sr-only">网站导航链接</SheetDescription>
              <div className="flex flex-col h-full">
                {/* 移动端菜单头部 */}
                <div className="flex items-center gap-3 p-4 border-b bg-muted/30">
                  <SiteLogo size="sm" />
                </div>

                {/* 移动端导航链接 */}
                <nav className="flex-1 overflow-y-auto p-2">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={cn(
                          'flex items-center gap-3 px-4 py-3.5 rounded-lg transition-colors mb-1',
                          active 
                            ? 'bg-primary text-primary-foreground font-medium' 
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
                  <div className="p-4 border-t">
                    <Link href="/admin/tools" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="outline" className="w-full gap-2 h-11">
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
    </header>
  );

  return (
    <>
      <DesktopSidebar />
      <MobileNav />
    </>
  );
}
