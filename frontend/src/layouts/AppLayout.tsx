import * as React from 'react';
import { Outlet } from 'react-router-dom';
import { OfflineBanner } from '@/components/feedback/Alerts';
import { PageLoader } from '@/components/feedback/Loading';
import type { UserRole } from '@/config/permissions';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/utils/cn';
import { AppHeader } from './AppHeader';
import { AppSidebar } from './AppSidebar';
import { MobileSidebar } from './MobileSidebar';
import { RouteErrorBoundary } from './RouteErrorBoundary';

export function AppLayout({ role }: { role: UserRole }) {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar role={role} />
      <MobileSidebar role={role} />

      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding-left] duration-200',
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-[240px]',
        )}
      >
        <OfflineBanner />
        <AppHeader role={role} />
        <main className="flex-1 p-4 sm:p-6">
          <RouteErrorBoundary>
            <React.Suspense fallback={<PageLoader />}>
              <Outlet />
            </React.Suspense>
          </RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
}

export function RoleLayout({ role }: { role: UserRole }) {
  return <AppLayout role={role} />;
}
