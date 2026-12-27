import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { flattenNavigation, getNavigationByRole } from '@/config/navigation';
import { ROLE_HOME_ROUTES, type UserRole } from '@/config/permissions';
import { useAppStore } from '@/store/useAppStore';
import { GlobalSearch } from './GlobalSearch';
import { AcademicYearSelector, NotificationMenu, UserMenu } from './HeaderWidgets';

function resolvePageMeta(role: UserRole, pathname: string): { title: string; subtitle: string } {
  const navItems = flattenNavigation(getNavigationByRole(role));
  const match =
    navItems.find((item) => item.path === pathname) ??
    navItems.find((item) => item.path !== ROLE_HOME_ROUTES[role] && pathname.startsWith(item.path));

  if (match) {
    if (pathname.endsWith('/dashboard')) {
      return { title: 'Overview', subtitle: 'Welcome back' };
    }
    return { title: match.label, subtitle: match.description ?? 'Workspace' };
  }

  if (pathname.endsWith('/profile')) {
    return { title: 'My Profile', subtitle: 'Account details' };
  }
  if (pathname.endsWith('/settings')) {
    return { title: 'Settings', subtitle: 'Preferences and configuration' };
  }

  return { title: 'Overview', subtitle: 'Workspace' };
}

export function AppHeader({ role }: { role: UserRole }) {
  const location = useLocation();
  const setMobileOpen = useAppStore((s) => s.setMobileSidebarOpen);
  const { title, subtitle } = resolvePageMeta(role, location.pathname);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface-header px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] font-semibold text-text-primary">{title}</span>
          <span className="hidden text-text-muted sm:inline" aria-hidden="true">
            /
          </span>
          <span className="hidden truncate text-[13px] text-text-muted sm:inline">{subtitle}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <GlobalSearch role={role} />
        <AcademicYearSelector />
        <NotificationMenu role={role} />
        <div className="mx-1 hidden h-6 w-px bg-divider sm:block" aria-hidden="true" />
        <UserMenu role={role} />
      </div>
    </header>
  );
}
