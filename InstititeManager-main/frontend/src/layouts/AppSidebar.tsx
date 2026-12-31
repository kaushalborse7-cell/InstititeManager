import * as React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, GraduationCap, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/Avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip';
import { BRANDING_CONFIG } from '@/config/branding';
import { getNavigationByRole, type NavGroupConfig, type NavItemConfig } from '@/config/navigation';
import { hasPermission, ROLE_HOME_ROUTES, ROLE_LABELS, type UserRole } from '@/config/permissions';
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

function splitPath(path: string): { pathname: string; tab: string | null } {
  const [pathname, search] = path.split('?');
  if (!search) return { pathname, tab: null };
  const params = new URLSearchParams(search);
  return { pathname, tab: params.get('tab') };
}

function isNavItemActive(
  item: NavItemConfig,
  currentPathname: string,
  currentSearch: string,
  homeRoute: string,
): boolean {
  const target = splitPath(item.path);
  const pathMatches =
    currentPathname === target.pathname ||
    (target.pathname !== homeRoute && currentPathname.startsWith(`${target.pathname}/`));

  if (!pathMatches) return false;
  if (!target.tab) return true;

  const currentTab = new URLSearchParams(currentSearch).get('tab') ?? 'daily';
  return currentTab === target.tab;
}

function isGroupActive(
  group: NavGroupConfig,
  currentPathname: string,
  currentSearch: string,
  homeRoute: string,
): boolean {
  return group.items.some((item) =>
    isNavItemActive(item, currentPathname, currentSearch, homeRoute),
  );
}

export function SidebarContent({
  role,
  collapsed,
  onNavigate,
  showCollapseToggle = false,
}: SidebarContentProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const toggleCollapsed = useAppStore((s) => s.toggleSidebarCollapsed);
  const expandedNavGroup = useAppStore((s) => s.expandedNavGroup);
  const setExpandedNavGroup = useAppStore((s) => s.setExpandedNavGroup);

  const homeRoute = ROLE_HOME_ROUTES[role];

  const groups = React.useMemo(() => {
    const raw = getNavigationByRole(role);
    return raw
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !item.permission || hasPermission(role, item.permission),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [role]);

  const activeGroupId = React.useMemo(
    () =>
      groups.find((group) =>
        isGroupActive(group, location.pathname, location.search, homeRoute),
      )?.id ?? null,
    [groups, location.pathname, location.search, homeRoute],
  );

  // Automatically expand the category containing the active route on route changes
  React.useEffect(() => {
    if (activeGroupId) {
      const group = groups.find((g) => g.id === activeGroupId);
      if (group && group.items.length > 1) {
        setExpandedNavGroup(activeGroupId);
      }
    }
  }, [activeGroupId, groups, setExpandedNavGroup]);

  const displayName = user?.displayName ?? ROLE_LABELS[role];
  const roleLabel = ROLE_LABELS[role];

  const handleLogout = () => {
    clearSession();
    onNavigate?.();
    navigate('/login');
  };

  const handleToggleGroup = (groupId: string) => {
    setExpandedNavGroup(expandedNavGroup === groupId ? null : groupId);
  };

  return (
    <div className="flex h-full flex-col bg-surface-sidebar ims-glass">
      {/* Brand Header */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border/80',
          collapsed ? 'justify-center px-2' : 'justify-between px-4',
        )}
      >
        <Link
          to={homeRoute}
          onClick={onNavigate}
          className={cn('flex min-w-0 items-center gap-2.5', collapsed && 'justify-center')}
        >
          {BRANDING_CONFIG.logoUrl ? (
            <img
              src={BRANDING_CONFIG.logoUrl}
              alt={BRANDING_CONFIG.instituteName}
              className="h-9 w-9 shrink-0 rounded-control object-contain"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary-light text-primary shadow-sm">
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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expand toggle when collapsed */}
      {showCollapseToggle && collapsed && (
        <div className="flex justify-center border-b border-divider/80 py-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Accordion Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 ims-scroll">
        <ul className="space-y-1">
          {groups.map((group) => {
            const isSingle = group.items.length === 1;
            const singleItem = group.items[0];
            const GroupIcon = group.icon ?? singleItem.icon;
            const groupHasActive = activeGroupId === group.id;

            // Direct link for single-item groups (e.g., Dashboard, Finance, Communication, Analytics, Settings)
            if (isSingle) {
              const active = isNavItemActive(
                singleItem,
                location.pathname,
                location.search,
                homeRoute,
              );
              const link = (
                <Link
                  to={singleItem.path}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-10 items-center gap-2.5 rounded-control px-3 text-[14px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    collapsed && 'justify-center px-0',
                    active
                      ? 'bg-primary-soft text-primary shadow-sm'
                      : 'text-text-secondary hover:bg-primary-soft/70 hover:text-primary',
                  )}
                >
                  <GroupIcon
                    className={cn(
                      'h-[18px] w-[18px] shrink-0 transition-colors',
                      active ? 'text-primary' : 'text-primary/75',
                    )}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{singleItem.label}</span>}
                </Link>
              );

              return (
                <li key={group.id}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{singleItem.label}</TooltipContent>
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              );
            }

            // Collapsed icon-only mode for multi-item groups navigates to the first item with tooltip
            if (collapsed) {
              const link = (
                <Link
                  to={singleItem.path}
                  onClick={onNavigate}
                  aria-label={group.label}
                  className={cn(
                    'flex h-10 items-center justify-center rounded-control transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    groupHasActive
                      ? 'bg-primary-soft text-primary shadow-sm'
                      : 'text-text-secondary hover:bg-primary-soft/70 hover:text-primary',
                  )}
                >
                  <GroupIcon
                    className={cn(
                      'h-[18px] w-[18px] shrink-0',
                      groupHasActive ? 'text-primary' : 'text-primary/75',
                    )}
                    aria-hidden="true"
                  />
                </Link>
              );

              return (
                <li key={group.id}>
                  <Tooltip>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right">{group.label}</TooltipContent>
                  </Tooltip>
                </li>
              );
            }

            // Expanded accordion category
            const isOpen = expandedNavGroup === group.id;
            const panelId = `nav-group-${group.id}`;

            return (
              <li key={group.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => handleToggleGroup(group.id)}
                  className={cn(
                    'flex h-10 w-full items-center justify-between gap-2 rounded-control px-3 text-[14px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    groupHasActive && !isOpen
                      ? 'bg-primary-soft text-primary'
                      : groupHasActive
                        ? 'text-primary'
                        : 'text-text-secondary hover:bg-primary-soft/70 hover:text-primary',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <GroupIcon
                      className={cn(
                        'h-[18px] w-[18px] shrink-0',
                        groupHasActive ? 'text-primary' : 'text-primary/75',
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{group.label}</span>
                  </span>
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 shrink-0 text-text-muted transition-transform duration-200',
                      isOpen && 'rotate-90 text-primary',
                    )}
                    aria-hidden="true"
                  />
                </button>

                <div id={panelId} data-open={isOpen} className="ims-accordion-panel">
                  <div className="ims-accordion-inner">
                    <ul className="ml-[21px] mt-1 space-y-0.5 border-l border-border pl-3 pb-1">
                      {group.items.map((item) => {
                        const ItemIcon = item.icon;
                        const active = isNavItemActive(
                          item,
                          location.pathname,
                          location.search,
                          homeRoute,
                        );
                        return (
                          <li key={item.id}>
                            <Link
                              to={item.path}
                              onClick={onNavigate}
                              tabIndex={isOpen ? 0 : -1}
                              aria-current={active ? 'page' : undefined}
                              className={cn(
                                'flex h-9 items-center gap-2 rounded-control px-2.5 text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                                active
                                  ? 'bg-primary-soft text-primary shadow-sm'
                                  : 'text-text-secondary hover:bg-primary-soft/60 hover:text-primary',
                              )}
                            >
                              <ItemIcon
                                className={cn(
                                  'h-[15px] w-[15px] shrink-0',
                                  active ? 'text-primary' : 'text-primary/65',
                                )}
                                aria-hidden="true"
                              />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom Profile Footer */}
      <div
        className={cn(
          'shrink-0 border-t border-border/80 p-3',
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
              <Avatar className="h-9 w-9 shrink-0 border border-border">
                <AvatarFallback className="bg-primary-light text-primary font-semibold">
                  {getInitials(displayName)}
                </AvatarFallback>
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
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
        'fixed inset-y-0 left-0 z-30 hidden border-r border-border/80 bg-surface-sidebar ims-glass shadow-card transition-[width] duration-200 lg:block',
        collapsed ? 'w-[72px]' : 'w-[244px]',
      )}
    >
      <SidebarContent role={role} collapsed={collapsed} showCollapseToggle />
    </aside>
  );
}
