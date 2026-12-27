import { Link, NavLink, useNavigate } from 'react-router-dom';
import { GraduationCap, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/Avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip';
import { BRANDING_CONFIG } from '@/config/branding';
import { getNavigationByRole } from '@/config/navigation';
import { ROLE_HOME_ROUTES, ROLE_LABELS, type UserRole } from '@/config/permissions';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { cn } from '@/utils/cn';
import { getInitials } from '@/utils/formatters';

interface SidebarContentProps {
  role: UserRole;
  collapsed: boolean;
  onNavigate?: () => void;
  showCollapseToggle?: boolean;
}

export function SidebarContent({
  role,
  collapsed,
  onNavigate,
  showCollapseToggle = false,
}: SidebarContentProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const toggleCollapsed = useAppStore((s) => s.toggleSidebarCollapsed);

  const groups = getNavigationByRole(role);
  const displayName = user?.displayName ?? ROLE_LABELS[role];
  const roleLabel = ROLE_LABELS[role];

  const handleLogout = () => {
    clearSession();
    onNavigate?.();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col bg-surface-sidebar">
      {/* Top Brand Area */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border',
          collapsed ? 'justify-center px-2' : 'justify-between px-4',
        )}
      >
        <Link
          to={ROLE_HOME_ROUTES[role]}
          onClick={onNavigate}
          className={cn('flex min-w-0 items-center gap-2.5', collapsed && 'justify-center')}
        >
          {BRANDING_CONFIG.logoUrl ? (
            <img
              src={BRANDING_CONFIG.logoUrl}
              alt={BRANDING_CONFIG.instituteName}
              className="h-8 w-8 shrink-0 rounded-control object-contain"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary">
              <GraduationCap className="h-[19px] w-[19px]" aria-hidden="true" />
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[14px] font-semibold text-text-primary">
                {BRANDING_CONFIG.instituteName}
              </p>
              <p className="text-[11px] text-text-muted">{BRANDING_CONFIG.applicationVersion}</p>
            </div>
          )}
        </Link>

        {showCollapseToggle && !collapsed && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Collapse sidebar"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expand toggle when collapsed */}
      {showCollapseToggle && collapsed && (
        <div className="flex justify-center border-b border-divider py-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Scrollable Navigation */}
      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-3 py-4 ims-scroll"
      >
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.id}>
              {!collapsed ? (
                <p className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">
                  {group.label}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-divider" aria-hidden="true" />
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const link = (
                    <NavLink
                      to={item.path}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-control px-2.5 py-2 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'bg-primary-soft text-primary'
                            : 'text-text-secondary hover:bg-surface-subtle hover:text-text-primary',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={cn(
                              'h-[18px] w-[18px] shrink-0',
                              isActive ? 'text-primary' : 'text-text-muted',
                            )}
                            aria-hidden="true"
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  );

                  return (
                    <li key={item.id}>
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger asChild>{link}</TooltipTrigger>
                          <TooltipContent side="right">{item.label}</TooltipContent>
                        </Tooltip>
                      ) : (
                        link
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* Sticky Bottom Profile Area */}
      <div
        className={cn(
          'shrink-0 border-t border-border p-3',
          collapsed ? 'flex justify-center' : 'flex items-center justify-between gap-2',
        )}
      >
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="inline-flex h-9 w-9 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Logout ({displayName})</TooltipContent>
          </Tooltip>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[13px] font-semibold text-text-primary">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-text-muted">{roleLabel}</p>
              </div>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Logout"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">Logout</TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
    </div>
  );
}

export function AppSidebar({ role }: { role: UserRole }) {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        'fixed inset-y-0 left-0 z-30 hidden border-r border-border bg-surface-sidebar transition-[width] duration-200 lg:block',
        collapsed ? 'w-[72px]' : 'w-[240px]',
      )}
    >
      <SidebarContent role={role} collapsed={collapsed} showCollapseToggle />
    </aside>
  );
}
