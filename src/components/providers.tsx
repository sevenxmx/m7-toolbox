'use client';

import dynamic from 'next/dynamic';
import { SearchProvider } from '@/contexts/search-context';

// 动态导入浮动小助手组件，避免SSR问题，确保不影响其他功能
const FloatingCustomerService = dynamic(
  () => import('@/components/floating-customer-service'),
  { ssr: false }
);

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SearchProvider>
      {children}
      <FloatingCustomerService />
    </SearchProvider>
  );
}
