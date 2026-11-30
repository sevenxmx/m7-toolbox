'use client';

import { Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

interface ToolCardProps {
  tool: Tool;
  onClick?: (tool: Tool) => void;
  layout?: 'vertical' | 'horizontal';
}

export function ToolCard({ tool, onClick, layout = 'horizontal' }: ToolCardProps) {
  const Icon = tool.icon;

  // 水平布局（列表样式）- 大屏使用
  if (layout === 'horizontal') {
    const cardContent = (
      <div
        className={cn(
          'group flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 rounded-lg cursor-pointer',
          'bg-card border border-border/40',
          'transition-all duration-200',
          'hover:border-primary/30 hover:shadow-sm hover:bg-muted/30',
          'active:scale-[0.98] sm:active:scale-100',
          'touch-manipulation',
          'h-[60px] sm:h-[68px]'
        )}
      >
        <div
          className={cn(
            'flex items-center justify-center rounded-lg p-2 sm:p-2.5 shrink-0',
            'transition-transform duration-200 group-hover:scale-105',
            tool.color
          )}
        >
          <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
            {tool.name}
          </h3>
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
            {tool.description}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>
    );

    if (tool.href && !tool.href.startsWith('http')) {
      return (
        <Link href={tool.href} className="block h-full">
          {cardContent}
        </Link>
      );
    }

    const handleClick = () => {
      if (onClick) {
        onClick(tool);
      } else if (tool.href) {
        window.open(tool.href, '_blank');
      }
    };

    return <div onClick={handleClick} className="h-full">{cardContent}</div>;
  }

  // 垂直紧凑布局（网格样式）- 小屏使用
  const cardContent = (
    <div
      className={cn(
        'group flex flex-col items-center justify-center rounded-lg cursor-pointer',
        'bg-card border border-border/40',
        'transition-all duration-200',
        'hover:border-primary/30 hover:shadow-sm hover:bg-muted/30',
        'active:scale-[0.97] sm:active:scale-100',
        'touch-manipulation',
        'py-2 px-1 sm:p-3 sm:rounded-xl sm:h-[88px]'
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-lg p-1.5 sm:p-2.5 sm:rounded-xl sm:mb-1.5',
          'transition-transform duration-200 group-hover:scale-110',
          tool.color
        )}
      >
        <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
      </div>
      <h3 className="text-[11px] sm:text-sm font-medium text-foreground text-center group-hover:text-primary transition-colors line-clamp-1 mt-1 sm:mt-0">
        {tool.name}
      </h3>
      <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1 text-center hidden sm:block">
        {tool.description}
      </p>
    </div>
  );

  if (tool.href && !tool.href.startsWith('http')) {
    return (
      <Link href={tool.href} className="block h-full">
        {cardContent}
      </Link>
    );
  }

  const handleClick = () => {
    if (onClick) {
      onClick(tool);
    } else if (tool.href) {
      window.open(tool.href, '_blank');
    }
  };

  return <div onClick={handleClick} className="h-full">{cardContent}</div>;
}
