import * as React from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { RoleGuard } from '@/components/common/AccessGuards';
import { RoleLayout } from '@/layouts/AppLayout';

const AdminDashboardPage = React.lazy(() =>
  import('@/features/dashboard/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdmissionsPage = React.lazy(() =>
  import('@/modules/admissions').then((m) => ({ default: m.AdmissionsPage })),
);
const StudentsPage = React.lazy(() =>
  import('@/modules/students').then((m) => ({ default: m.StudentsPage })),
);
const FeesPage = React.lazy(() =>
  import('@/modules/fees').then((m) => ({ default: m.FeesPage })),
);
const StaffPage = React.lazy(() =>
  import('@/modules/staff').then((m) => ({ default: m.StaffPage })),
);
const BatchesPage = React.lazy(() =>
  import('@/modules/batches').then((m) => ({ default: m.BatchesPage })),
);
const TimetablePage = React.lazy(() =>
  import('@/modules/timetable').then((m) => ({ default: m.TimetablePage })),
);
const AttendancePage = React.lazy(() =>
  import('@/modules/attendance').then((m) => ({ default: m.AttendancePage })),
);
const LearningPage = React.lazy(() =>
  import('@/modules/learning').then((m) => ({ default: m.LearningPage })),
);
const ExaminationsPage = React.lazy(() =>
  import('@/modules/examinations').then((m) => ({ default: m.ExaminationsPage })),
);
const PerformancePage = React.lazy(() =>
  import('@/modules/performance').then((m) => ({ default: m.PerformancePage })),
);
const CommunicationPage = React.lazy(() =>
  import('@/modules/communication').then((m) => ({ default: m.CommunicationPage })),
);
const ReportsPage = React.lazy(() =>
  import('@/modules/reports').then((m) => ({ default: m.ReportsPage })),
);
const SettingsPage = React.lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const ProfilePage = React.lazy(() =>
  import('@/features/settings/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

export const adminRoutes: RouteObject = {
  path: '/admin',
  element: (
    <RoleGuard allowedRoles={['ADMIN']}>
      <RoleLayout role="ADMIN" />
    </RoleGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/admin/dashboard" replace /> },
    { path: 'dashboard', element: <AdminDashboardPage /> },
    { path: 'admissions/*', element: <AdmissionsPage /> },
    { path: 'students/*', element: <StudentsPage /> },
    { path: 'staff/*', element: <StaffPage /> },
    { path: 'fees/*', element: <FeesPage /> },
    { path: 'batches/*', element: <BatchesPage /> },
    { path: 'timetable/*', element: <TimetablePage /> },
    { path: 'learning/*', element: <LearningPage /> },
    { path: 'examinations/*', element: <ExaminationsPage /> },
    { path: 'performance/*', element: <PerformancePage /> },
    { path: 'attendance/*', element: <AttendancePage /> },
    { path: 'communication/*', element: <CommunicationPage /> },
    { path: 'reports/*', element: <ReportsPage /> },
    { path: 'settings', element: <SettingsPage role="ADMIN" /> },
    { path: 'profile', element: <ProfilePage role="ADMIN" /> },
  ],
};
