import { useNavigate } from 'react-router-dom';
import { Bell, Calendar, LogOut, Settings, User } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ACADEMIC_YEAR_OPTIONS } from '@/constants';
import { BRANDING_CONFIG } from '@/config/branding';
import { ROLE_LABELS, type UserRole } from '@/config/permissions';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { getInitials } from '@/utils/formatters';

export function AcademicYearSelector() {
  const year = useAppStore((s) => s.selectedAcademicYear);
  const setYear = useAppStore((s) => s.setSelectedAcademicYear);

  return (
    <Select value={year} onValueChange={setYear}>
      <SelectTrigger
        aria-label="Select academic year"
        className="hidden h-9 w-[118px] gap-1.5 bg-white px-2.5 text-xs font-medium text-text-secondary md:flex"
      >
        <Calendar className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {ACADEMIC_YEAR_OPTIONS.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function NotificationMenu({ role }: { role: UserRole }) {
  const navigate = useNavigate();
  const targetPath =
    role === 'ADMIN'
      ? '/admin/communication'
      : role === 'TEACHER'
        ? '/teacher/notices'
        : '/student/notices';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Open notifications"
          className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-divider px-4 py-3">
          <h3 className="text-sm font-semibold text-text-primary">Notifications</h3>
          <span className="text-xs text-text-muted">0 unread</span>
        </div>
        <EmptyState
          compact
          icon={Bell}
          title="No notifications yet"
          description="Alerts for attendance, results, fees, and notices will appear here once connected."
          className="py-8"
        />
        <div className="border-t border-divider p-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-primary hover:text-primary"
            onClick={() => navigate(targetPath)}
          >
            View all notifications
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function UserMenu({ role }: { role: UserRole }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);

  const profilePath =
    role === 'ADMIN'
      ? '/admin/profile'
      : role === 'TEACHER'
        ? '/teacher/profile'
        : '/student/profile';
  const settingsPath =
    role === 'ADMIN'
      ? '/admin/settings'
      : role === 'TEACHER'
        ? '/teacher/settings'
        : '/student/settings';

  const displayName = user?.displayName ?? ROLE_LABELS[role];
  const roleLabel = ROLE_LABELS[role];

  const handleLogout = () => {
    clearSession();
    navigate('/login');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open profile menu"
          className="inline-flex items-center gap-2.5 rounded-control px-1.5 py-1 text-left transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="hidden text-right leading-tight lg:block">
            <p className="max-w-[140px] truncate text-[13px] font-semibold text-text-primary">
              {BRANDING_CONFIG.instituteName}
            </p>
            <p className="text-[11px] text-text-muted">{roleLabel}</p>
          </div>
          <Avatar className="h-8 w-8">
            <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-[13px] font-semibold text-text-primary">{displayName}</p>
          <p className="text-xs text-text-muted">
            {roleLabel}
            {user?.isDevelopmentPreview ? ' · Dev preview' : ''}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate(profilePath)}>
          <User className="h-4 w-4 text-text-muted" aria-hidden="true" />
          My Profile
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate(settingsPath)}>
          <Settings className="h-4 w-4 text-text-muted" aria-hidden="true" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
