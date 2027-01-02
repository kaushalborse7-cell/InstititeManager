import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdmissionsPage } from '../pages/AdmissionsPage';
import * as service from '../services/admissions.service';

vi.mock('@/config/app', () => ({
  APP_CONFIG: {
    isApiConfigured: true,
    apiBaseUrl: 'http://127.0.0.1:8787',
  },
}));

vi.mock('../services/admissions.service', () => ({
  listCourses: vi.fn().mockResolvedValue([]),
  getAdmissionsOverview: vi.fn(),
  listEnquiries: vi.fn(),
  getEnquiry: vi.fn(),
  createEnquiry: vi.fn(),
  updateEnquiry: vi.fn(),
  closeEnquiry: vi.fn(),
  listFollowups: vi.fn(),
  createFollowup: vi.fn(),
  updateFollowup: vi.fn(),
  listDemos: vi.fn(),
  createDemo: vi.fn(),
  updateDemo: vi.fn(),
  listRegistrations: vi.fn(),
  getRegistration: vi.fn(),
  createRegistration: vi.fn(),
  updateRegistration: vi.fn(),
  addGuardian: vi.fn(),
  updateGuardian: vi.fn(),
  listAdmissionForms: vi.fn(),
  getAdmissionForm: vi.fn(),
  createAdmissionForm: vi.fn(),
  updateAdmissionForm: vi.fn(),
  confirmAdmission: vi.fn(),
  cancelAdmission: vi.fn(),
  downloadConfirmationPdf: vi.fn(),
  getAdmissionAuditLogs: vi.fn(),
  listStudentDocuments: vi.fn(),
  addStudentDocument: vi.fn(),
  verifyDocument: vi.fn(),
  deleteDocument: vi.fn(),
  listBatchAvailability: vi.fn(),
  listEnrollments: vi.fn(),
  createEnrollment: vi.fn(),
  transferEnrollment: vi.fn(),
  updateEnrollmentStatus: vi.fn(),
}));

const mockedOverview = vi.mocked(service.getAdmissionsOverview);
const mockedEnquiries = vi.mocked(service.listEnquiries);
const mockedForms = vi.mocked(service.listAdmissionForms);
const mockedBatches = vi.mocked(service.listBatchAvailability);
const mockedEnrollments = vi.mocked(service.listEnrollments);

function renderPage(initialEntry = '/admin/admissions') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AdmissionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AdmissionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedOverview.mockResolvedValue({
      data: {
        enquiries: { new: 5, contacted: 3, demo: 2, converted: 10, closed: 1, total: 21 },
        followups: { pending: 4, overdue: 1, completed: 6, cancelled: 0 },
        demos: { scheduled: 2, attended: 5, missed: 1, cancelled: 0 },
        registrations: { totalStudents: 12, pendingUserLogins: 2, activeUserLogins: 10 },
        admissions: { pending: 3, approved: 9, rejected: 1, total: 13 },
        batches: { activeBatches: 4, totalCapacity: 120, activeEnrollments: 80, availableSeats: 40 },
      },
      meta: {},
    });
    mockedEnquiries.mockResolvedValue({
      data: {
        items: [],
        statusCounts: { new: 0, contacted: 0, demo: 0, converted: 0, closed: 0, total: 0 },
      },
      meta: { total: 0, page: 1, limit: 10, totalPages: 1 },
    });
    mockedForms.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 1 },
    });
    mockedBatches.mockResolvedValue({ data: [], meta: {} });
    mockedEnrollments.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 1 },
    });
  });

  it('renders all 8 admissions tabs and overview KPIs', async () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Admission Management' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Enquiries' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Follow-ups' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Demo Bookings' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Registrations' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Admission Forms' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Documents' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Batch Allocation' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Total Enquiries')).toBeInTheDocument();
      expect(screen.getByText('21')).toBeInTheDocument();
    });
  });

  it('respects ?tab= URL parameter and renders honest empty state on enquiries', async () => {
    renderPage('/admin/admissions?tab=enquiries');

    await waitFor(() => {
      expect(screen.getByText('No admission enquiries found')).toBeInTheDocument();
    });
    expect(mockedEnquiries).toHaveBeenCalled();
  });

  it('renders error state when overview API fails', async () => {
    mockedOverview.mockRejectedValueOnce({ message: 'Backend unreachable' });
    renderPage('/admin/admissions?tab=overview');

    await waitFor(() => {
      expect(screen.getByText('Unable to load admissions overview')).toBeInTheDocument();
      expect(screen.getByText('Backend unreachable')).toBeInTheDocument();
    });
  });

  it('opens New Enquiry drawer from enquiries tab', async () => {
    renderPage('/admin/admissions?tab=enquiries');

    await waitFor(() => {
      expect(screen.getByText('No admission enquiries found')).toBeInTheDocument();
    });

    const newBtn = screen.getAllByRole('button', { name: /New Enquiry/i })[0];
    fireEvent.click(newBtn);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByLabelText(/Applicant Name/i)).toBeInTheDocument();
    });
  });
});
