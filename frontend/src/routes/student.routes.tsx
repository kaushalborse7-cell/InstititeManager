import * as React from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { RoleGuard } from '@/components/common/AccessGuards';
import { RoleLayout } from '@/layouts/AppLayout';

const StudentDashboardPage = React.lazy(() =>
  import('@/features/dashboard/StudentDashboardPage').then((m) => ({
    default: m.StudentDashboardPage,
  })),
);
const TimetablePage = React.lazy(() =>
  import('@/modules/timetable').then((m) => ({ default: m.TimetablePage })),
);
const LearningPage = React.lazy(() =>
  import('@/modules/learning').then((m) => ({ default: m.LearningPage })),
);
const ExaminationsPage = React.lazy(() =>
  import('@/modules/examinations').then((m) => ({ default: m.ExaminationsPage })),
);
const AttendancePage = React.lazy(() =>
  import('@/modules/attendance').then((m) => ({ default: m.AttendancePage })),
);
const PerformancePage = React.lazy(() =>
  import('@/modules/performance').then((m) => ({ default: m.PerformancePage })),
);
const CommunicationPage = React.lazy(() =>
  import('@/modules/communication').then((m) => ({ default: m.CommunicationPage })),
);
const FeesPage = React.lazy(() =>
  import('@/modules/fees').then((m) => ({ default: m.FeesPage })),
);
const SettingsPage = React.lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const ProfilePage = React.lazy(() =>
  import('@/features/settings/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

export const studentRoutes: RouteObject = {
  path: '/student',
  element: (
    <RoleGuard allowedRoles={['STUDENT']}>
      <RoleLayout role="STUDENT" />
    </RoleGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/student/dashboard" replace /> },
    { path: 'dashboard', element: <StudentDashboardPage /> },
    { path: 'timetable/*', element: <TimetablePage title="My Timetable" /> },
    {
      path: 'study-materials/*',
      element: <LearningPage title="Study Materials" defaultTabLabel="Study Materials" />,
    },
    {
      path: 'homework/*',
      element: <LearningPage title="Homework" defaultTabLabel="Homework" />,
    },
    {
      path: 'submissions/*',
      element: <LearningPage title="My Submissions" defaultTabLabel="Submissions" />,
    },
    { path: 'examinations/*', element: <ExaminationsPage /> },
    { path: 'results/*', element: <ExaminationsPage title="Results" /> },
    { path: 'attendance/*', element: <AttendancePage title="My Attendance" /> },
    { path: 'performance/*', element: <PerformancePage title="My Performance" /> },
    {
      path: 'doubts/*',
      element: <LearningPage title="Ask Doubt" defaultTabLabel="Doubts" />,
    },
    { path: 'notices/*', element: <CommunicationPage title="Notices" /> },
    { path: 'fees/*', element: <FeesPage studentView /> },
    { path: 'profile', element: <ProfilePage role="STUDENT" /> },
    { path: 'settings', element: <SettingsPage role="STUDENT" /> },
  ],
};
