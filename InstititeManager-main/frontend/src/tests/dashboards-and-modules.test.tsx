import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/providers/AppProviders';
import { LoginPage } from '@/features/authentication/LoginPage';
import { AdminDashboardPage } from '@/features/dashboard/AdminDashboardPage';
import { TeacherDashboardPage } from '@/features/dashboard/TeacherDashboardPage';
import { StudentDashboardPage } from '@/features/dashboard/StudentDashboardPage';
import { ConfirmDialog } from '@/components/modals/Overlays';
import { AdmissionsPage } from '@/modules/admissions';
import { StudentsPage } from '@/modules/students';
import { FeesPage } from '@/modules/fees';
import { StaffPage } from '@/modules/staff';
import { BatchesPage } from '@/modules/batches';
import { TimetablePage } from '@/modules/timetable';
import { AttendancePage } from '@/modules/attendance';
import { LearningPage } from '@/modules/learning';
import { ExaminationsPage } from '@/modules/examinations';
import { PerformancePage } from '@/modules/performance';
import { CommunicationPage } from '@/modules/communication';
import { ReportsPage } from '@/modules/reports';

function renderPage(node: React.ReactNode) {
  return render(
    <AppProviders>
      <MemoryRouter>{node}</MemoryRouter>
    </AppProviders>,
  );
}

describe('Dashboards, Login, Overlays, and All 12 Module Shells', () => {
  it('validates login form and exposes dev preview options in dev mode', async () => {
    const user = userEvent.setup();
    renderPage(<LoginPage />);

    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => {
      expect(screen.getByText('Please enter your email or username.')).toBeInTheDocument();
      expect(screen.getByText('Password must be at least 6 characters.')).toBeInTheDocument();
    });

    expect(screen.getByText(/Development Preview Only/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Admin' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Teacher' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Student' })).toBeInTheDocument();
  });

  it('renders Admin, Teacher, and Student dashboards with honest empty states', () => {
    const { unmount } = renderPage(<AdminDashboardPage />);
    expect(screen.getByText('Total Students')).toBeInTheDocument();
    expect(screen.getByText('Pending Dues')).toBeInTheDocument();
    expect(screen.getByText('No attendance data yet')).toBeInTheDocument();
    expect(screen.getByText('No recent activity yet')).toBeInTheDocument();
    unmount();

    const teacher = renderPage(<TeacherDashboardPage />);
    expect(screen.getByText('Assigned Batches')).toBeInTheDocument();
    expect(screen.getByText('Pending Homework Reviews')).toBeInTheDocument();
    teacher.unmount();

    renderPage(<StudentDashboardPage />);
    expect(screen.getByText('Attendance Percentage')).toBeInTheDocument();
    expect(screen.getByText('Fee Summary')).toBeInTheDocument();
  });

  it('renders all 12 module landing shells cleanly', () => {
    const modules = [
      { el: <AdmissionsPage />, heading: 'Admission Management' },
      { el: <StudentsPage />, heading: 'Student Management' },
      { el: <FeesPage />, heading: 'Fee Management' },
      { el: <StaffPage />, heading: 'Staff & Teacher Management' },
      { el: <BatchesPage />, heading: 'Batches & Classes' },
      { el: <TimetablePage />, heading: 'Timetable & Scheduling' },
      { el: <AttendancePage />, heading: 'Attendance Management' },
      { el: <LearningPage />, heading: 'Learning Management' },
      { el: <ExaminationsPage />, heading: 'Examination Management' },
      { el: <PerformancePage />, heading: 'Performance Analysis' },
      { el: <CommunicationPage />, heading: 'Communication Management' },
      { el: <ReportsPage />, heading: 'Reports & Analytics' },
    ];

    for (const mod of modules) {
      const { unmount } = renderPage(mod.el);
      expect(screen.getByRole('heading', { name: mod.heading })).toBeInTheDocument();
      unmount();
    }
  });

  it('renders and confirms ConfirmDialog interactions', async () => {
    const user = userEvent.setup();
    let confirmed = false;
    renderPage(
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="Delete record?"
        description="Confirm deletion."
        confirmLabel="Confirm Delete"
        destructive
        onConfirm={() => {
          confirmed = true;
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    expect(confirmed).toBe(true);
  });
});
