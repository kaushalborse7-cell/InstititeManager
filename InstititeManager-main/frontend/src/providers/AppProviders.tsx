import * as React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { AppToaster } from '@/components/feedback/Toast';
import { queryClient } from '@/services/queryClient';

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        {children}
        <AppToaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
