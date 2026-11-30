'use client';

import { Button } from '@/components/ui/button';
import { ArrowLeft, LucideIcon } from 'lucide-react';
import Link from 'next/link';

interface ToolHeaderProps {
  icon: LucideIcon;
  title: string;
}

export function ToolHeader({ icon: Icon, title }: ToolHeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="container flex h-16 items-center px-4 justify-between">
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5" />
          <h1 className="text-xl font-bold">{title}</h1>
        </div>
        <Link href="/">
          <Button variant="ghost" size="sm" className="gap-1">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">返回首页</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}
