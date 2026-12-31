import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '@/providers/AppProviders';
import { AppSidebar } from '@/layouts/AppSidebar';
import { AppHeader } from '@/layouts/AppHeader';
import { MobileSidebar } from '@/layouts/MobileSidebar';
import { ADMIN_NAVIGATION, STUDENT_NAVIGATION, TEACHER_NAVIGATION, flattenNavigation } from '@/config/navigation';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ForbiddenPage, NotFoundPage } from '@/features/errors/ErrorPages';

function renderWithShell(role: 'ADMIN' | 'TEACHER' | 'STUDENT', initialPath: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppSidebar role={role} />
        <MobileSidebar role={role} />
        <AppHeader role={role} />
        <Routes>
          <Route path="*" element={<div>Current Route</div>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('Navigation, Sidebar, Header, and Role Separation', () => {
  beforeEach(() => {
    useAppStore.setState({
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      commandPaletteOpen: false,
    });
    useAuthStore.setState({ user: null });
  });

  it('keeps role-specific navigation strictly separated', () => {
    const adminPaths = flattenNavigation(ADMIN_NAVIGATION).map((i) => i.path);
    const teacherPaths = flattenNavigation(TEACHER_NAVIGATION).map((i) => i.path);
    const studentPaths = flattenNavigation(STUDENT_NAVIGATION).map((i) => i.path);

    expect(adminPaths).toContain('/admin/fees');
    expect(adminPaths).toContain('/admin/admissions');
    expect(teacherPaths.some((p) => p.includes('admissions') || p.includes('fees'))).toBe(false);
    expect(studentPaths.some((p) => p.includes('admissions') || p.includes('staff'))).toBe(false);
  });

  it('toggles sidebar collapse and highlights active route', async () => {
    const user = userEvent.setup();
    renderWithShell('ADMIN', '/admin/students');

    const studentsLink = screen.getByRole('link', { name: 'Students' });
    expect(studentsLink.className).toContain('bg-primary-soft');

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(useAppStore.getState().sidebarCollapsed).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(useAppStore.getState().sidebarCollapsed).toBe(false);
  });

  it('opens global search with Ctrl+K shortcut', async () => {
    const user = userEvent.setup();
    renderWithShell('ADMIN', '/admin/dashboard');

    await user.keyboard('{Control>}k{/Control}');
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search pages and quick navigation...')).toBeInTheDocument();
    });
  });

  it('opens mobile navigation drawer and profile dropdown', async () => {
    const user = userEvent.setup();
    renderWithShell('ADMIN', '/admin/dashboard');

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(useAppStore.getState().mobileSidebarOpen).toBe(true);

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Open profile menu' }));
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'My Profile' })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: 'Logout' })).toBeInTheDocument();
    });
  });

  it('renders 404 and 403 pages cleanly', () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <NotFoundPage />
        </MemoryRouter>
      </AppProviders>,
    );
    expect(screen.getByText('Page not found')).toBeInTheDocument();

    render(
      <AppProviders>
        <MemoryRouter>
          <ForbiddenPage />
        </MemoryRouter>
      </AppProviders>,
    );
    expect(screen.getByText('Access denied')).toBeInTheDocument();
  });
});
