import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, FileQuestion, ShieldX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ROLE_HOME_ROUTES } from '@/config/permissions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');
  const user = useAuthStore((s) => s.user);
  const home = user ? ROLE_HOME_ROUTES[user.role] : '/login';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-card bg-info-soft text-info">
        <FileQuestion className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Error 404</p>
      <h1 className="mt-1 text-[22px] font-semibold text-text-primary">Page not found</h1>
      <p className="mt-1.5 max-w-md text-[13px] text-text-secondary">
        The page you requested does not exist or may have been moved.
      </p>
      <Button asChild className="mt-6">
        <Link to={home}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to {user ? 'Dashboard' : 'Sign in'}
        </Link>
      </Button>
    </div>
  );
}

export function ForbiddenPage() {
  useDocumentTitle('Access Denied');
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const state = location.state as { home?: string } | null;
  const home = state?.home ?? (user ? ROLE_HOME_ROUTES[user.role] : '/login');

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-card bg-danger-soft text-danger">
        <ShieldX className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Error 403</p>
      <h1 className="mt-1 text-[22px] font-semibold text-text-primary">Access denied</h1>
      <p className="mt-1.5 max-w-md text-[13px] text-text-secondary">
        You do not have permission to view this portal section with your current role.
      </p>
      <Button asChild className="mt-6">
        <Link to={home}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Return to your dashboard
        </Link>
      </Button>
    </div>
  );
}
