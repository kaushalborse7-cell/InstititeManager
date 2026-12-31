import * as React from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { RoleGuard } from '@/components/common/AccessGuards';
import { RoleLayout } from '@/layouts/AppLayout';

const TeacherDashboardPage = React.lazy(() =>
  import('@/features/dashboard/TeacherDashboardPage').then((m) => ({
    default: m.TeacherDashboardPage,
  })),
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
const SettingsPage = React.lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const ProfilePage = React.lazy(() =>
  import('@/features/settings/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

export const teacherRoutes: RouteObject = {
  path: '/teacher',
  element: (
    <RoleGuard allowedRoles={['TEACHER']}>
      <RoleLayout role="TEACHER" />
    </RoleGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/teacher/dashboard" replace /> },
    { path: 'dashboard', element: <TeacherDashboardPage /> },
    { path: 'batches/*', element: <BatchesPage teacherView /> },
    { path: 'timetable/*', element: <TimetablePage title="My Timetable" /> },
    { path: 'attendance/*', element: <AttendancePage /> },
    {
      path: 'study-materials/*',
      element: <LearningPage title="Study Materials" defaultTabLabel="Study Materials" />,
    },
    {
      path: 'homework/*',
      element: <LearningPage title="Homework" defaultTabLabel="Homework" />,
    },
    { path: 'examinations/*', element: <ExaminationsPage /> },
    { path: 'marks-entry/*', element: <ExaminationsPage title="Marks Entry" /> },
    { path: 'performance/*', element: <PerformancePage title="Student Performance" /> },
    {
      path: 'doubts/*',
      element: <LearningPage title="Student Doubts" defaultTabLabel="Doubts" />,
    },
    { path: 'notices/*', element: <CommunicationPage title="Notices" /> },
    { path: 'parent-meetings/*', element: <CommunicationPage title="Parent Meetings" /> },
    { path: 'profile', element: <ProfilePage role="TEACHER" /> },
    { path: 'settings', element: <SettingsPage role="TEACHER" /> },
  ],
};
