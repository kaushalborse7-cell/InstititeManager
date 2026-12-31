import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { APP_CONFIG } from '@/config/app';
import { hasPermission, ROLE_HOME_ROUTES, type PermissionKey, type UserRole } from '@/config/permissions';
import { useAuthStore } from '@/store/useAuthStore';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <>{children}</>;
}

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/403" state={{ home: ROLE_HOME_ROUTES[user.role] }} replace />;
  }
  return <>{children}</>;
}

export function PermissionGuard({
  permission,
  fallback = null,
  children,
}: {
  permission: PermissionKey;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const role = useAuthStore((s) => s.user?.role);
  if (!hasPermission(role, permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

export function DevelopmentPreviewGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!APP_CONFIG.isDev) {
    return <Navigate to="/404" replace />;
  }
  return <>{children}</>;
}
