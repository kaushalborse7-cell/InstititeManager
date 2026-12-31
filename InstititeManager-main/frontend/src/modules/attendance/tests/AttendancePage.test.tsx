import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/providers/AppProviders';
import { useAuthStore } from '@/store/useAuthStore';
import { AttendancePage } from '../pages/AttendancePage';

function renderAttendance(title?: string) {
  return render(
    <AppProviders>
      <MemoryRouter>
        <AttendancePage title={title} />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('AttendancePage', () => {
  afterEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('renders all 6 backend-supported tabs and shows honest unconfigured API notice', async () => {
    const user = userEvent.setup();
    useAuthStore.getState().enterDevelopmentPreview('ADMIN');
    renderAttendance();

    expect(screen.getByRole('heading', { name: 'Attendance Management' })).toBeInTheDocument();
    expect(screen.getByText('Backend API URL is not configured')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Daily Attendance' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Attendance Register' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Leave & Exceptions' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Late Entry' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Absence Alerts' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Attendance Rules' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Absence Alerts' }));
    expect(
      screen.getByText(/backend-managed absence notification events only/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Attendance Rules' }));
    expect(screen.getByText('Backend API URL not configured')).toBeInTheDocument();
  });

  it('hides New Session action for STUDENT role', () => {
    useAuthStore.getState().enterDevelopmentPreview('STUDENT');
    renderAttendance('My Attendance');

    expect(screen.getByRole('heading', { name: 'My Attendance' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Session/i })).not.toBeInTheDocument();
  });

  it('shows New Session button for TEACHER role', () => {
    useAuthStore.getState().enterDevelopmentPreview('TEACHER');
    renderAttendance();

    expect(screen.getAllByRole('button', { name: /New Session/i }).length).toBeGreaterThan(0);
  });
});
