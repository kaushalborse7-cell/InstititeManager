import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppProviders } from '@/providers/AppProviders';
import { StudentsPage } from '../pages/StudentsPage';

vi.mock('@/config/app', () => ({
  APP_CONFIG: { isApiConfigured: true },
}));

vi.mock('../hooks/useStudents', () => ({
  useStudentBatchOptions: vi.fn(() => ({ data: { data: [] }, isLoading: false, isError: false })),
  useStudentAcademicYearOptions: vi.fn(() => ({ data: { data: [] }, isLoading: false, isError: false })),
  useStudents: vi.fn(() => ({
    data: { data: [], meta: { total: 0, page: 1, totalPages: 0 } },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })),
  useStudent: vi.fn(() => ({ data: undefined, isLoading: false, isError: false })),
  useStudentAcademics: vi.fn(() => ({ data: undefined, isLoading: false, isError: false })),
  useStudentGuardians: vi.fn(() => ({ data: undefined, isLoading: false, isError: false })),
  useStudentDocuments: vi.fn(() => ({ data: undefined, isLoading: false, isError: false })),
  useStudentLogin: vi.fn(() => ({ data: undefined, isLoading: false, isError: false })),
  useStudentHistory: vi.fn(() => ({ data: undefined, isLoading: false, isError: false })),
}));

function LocationOutput() {
  const location = useLocation();
  return <output data-testid="location-search">{location.search}</output>;
}

function renderStudents(initialEntry = '/admin/students') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialEntry]}>
        <LocationOutput />
        <Routes>
          <Route path="/admin/students" element={<StudentsPage />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('StudentsPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the directory and communicates the honest empty state', () => {
    renderStudents();
    expect(screen.getByRole('heading', { name: 'Student Management' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All students' })).toBeInTheDocument();
    expect(screen.getByText('The backend returned no student records for this view.')).toBeInTheDocument();
  });

  it('synchronizes the selected status tab with the URL', async () => {
    const user = userEvent.setup();
    renderStudents();
    await user.click(screen.getByRole('tab', { name: 'Active' }));
    expect(screen.getByTestId('location-search')).toHaveTextContent('tab=active');
  });

  it('opens the Documents directory tab from a bookmarked query parameter', () => {
    renderStudents('/admin/students?tab=documents');
    expect(screen.getByRole('tab', { name: 'Documents' })).toHaveAttribute('data-state', 'active');
    expect(screen.getByText(/Document records are loaded for an individual student/)).toBeInTheDocument();
  });
});
