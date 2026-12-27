import * as React from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { DevelopmentPreviewGuard } from '@/components/common/AccessGuards';
import { PageLoader } from '@/components/feedback/Loading';
import { LoginPage } from '@/features/authentication/LoginPage';
import { ForbiddenPage, NotFoundPage } from '@/features/errors/ErrorPages';
import { adminRoutes } from './admin.routes';
import { studentRoutes } from './student.routes';
import { teacherRoutes } from './teacher.routes';

const devRoutes: RouteObject[] = [];

if (import.meta.env.DEV) {
  const UiKitPage = React.lazy(() =>
    import('@/features/dev/UiKitPage').then((m) => ({ default: m.UiKitPage })),
  );
  devRoutes.push({
    path: '/dev/ui-kit',
    element: (
      <DevelopmentPreviewGuard>
        <React.Suspense fallback={<PageLoader />}>
          <UiKitPage />
        </React.Suspense>
      </DevelopmentPreviewGuard>
    ),
  });
}

export const routeObjects: RouteObject[] = [
  { path: '/', element: <Navigate to="/login" replace /> },
  { path: '/login', element: <LoginPage /> },
  adminRoutes,
  teacherRoutes,
  studentRoutes,
  ...devRoutes,
  { path: '/403', element: <ForbiddenPage /> },
  { path: '/404', element: <NotFoundPage /> },
  { path: '*', element: <NotFoundPage /> },
];

export const router = createBrowserRouter(routeObjects);
