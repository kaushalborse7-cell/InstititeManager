import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  addGuardian,
  addStudentDocument,
  cancelAdmission,
  closeEnquiry,
  confirmAdmission,
  createAdmissionForm,
  createDemo,
  createEnquiry,
  createEnrollment,
  createFollowup,
  createRegistration,
  deleteDocument,
  downloadConfirmationPdf,
  getAdmissionAuditLogs,
  getAdmissionForm,
  getAdmissionsOverview,
  getEnquiry,
  getRegistration,
  listAdmissionForms,
  listBatchAvailability,
  listDemos,
  listEnquiries,
  listEnrollments,
  listFollowups,
  listRegistrations,
  listStudentDocuments,
  transferEnrollment,
  updateAdmissionForm,
  updateDemo,
  updateEnquiry,
  updateEnrollmentStatus,
  updateFollowup,
  updateGuardian,
  updateRegistration,
  verifyDocument,
} from '../services/admissions.service';

vi.mock('@/services/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);
const mockedPatch = vi.mocked(apiClient.patch);
const mockedDelete = vi.mocked(apiClient.delete);

describe('admissions.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGet.mockResolvedValue({ data: { data: {}, meta: {} } });
    mockedPost.mockResolvedValue({ data: { data: {}, meta: {} } });
    mockedPatch.mockResolvedValue({ data: { data: {}, meta: {} } });
    mockedDelete.mockResolvedValue({ data: { data: {}, meta: {} } });
  });

  it('throws INVALID_RESPONSE_ENVELOPE when response lacks data wrapper', async () => {
    mockedGet.mockResolvedValueOnce({ data: { wrong: true } });
    await expect(getAdmissionsOverview()).rejects.toMatchObject({
      status: 502,
      code: 'INVALID_RESPONSE_ENVELOPE',
    });
  });

  it('strips empty query params and sends withCredentials: false', async () => {
    await listEnquiries({ status: 'new', search: '', courseId: undefined, page: 2, limit: 10 });
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/admissions/enquiries', {
      withCredentials: false,
      params: { status: 'new', page: 2, limit: 10 },
    });
  });

  it('wires all CRUD endpoints with correct paths and HTTP methods', async () => {
    await getAdmissionsOverview();
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/admissions/overview', { withCredentials: false });

    await getEnquiry(7);
    await createEnquiry({ name: 'Test', courseId: 1 });
    await updateEnquiry(7, { status: 'contacted' });
    await closeEnquiry(7, 'Duplicate');
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/admissions/enquiries/7', { withCredentials: false });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/admissions/enquiries',
      { name: 'Test', courseId: 1 },
      { withCredentials: false },
    );
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/admissions/enquiries/7',
      { status: 'contacted' },
      { withCredentials: false },
    );
    expect(mockedDelete).toHaveBeenCalledWith('/api/v1/admissions/enquiries/7', {
      withCredentials: false,
      params: { reason: 'Duplicate' },
    });

    await listFollowups({ overdueOnly: true });
    await createFollowup(7, { dueAt: '2027-01-20T10:00:00.000Z' });
    await updateFollowup(9, { status: 'completed' });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/admissions/enquiries/7/followups',
      { dueAt: '2027-01-20T10:00:00.000Z' },
      { withCredentials: false },
    );
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/admissions/followups/9',
      { status: 'completed' },
      { withCredentials: false },
    );

    await listDemos({ batchId: 2 });
    await createDemo({ enquiryId: 7, batchId: 2, scheduledAt: '2027-01-20T10:00:00.000Z' });
    await updateDemo(4, { status: 'attended' });
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/admissions/demos/4',
      { status: 'attended' },
      { withCredentials: false },
    );

    await listRegistrations({ userStatus: 'pending' });
    await getRegistration(5);
    await createRegistration({ fullName: 'Student A' });
    await updateRegistration(5, { school: 'DPS' });
    await addGuardian(5, { name: 'G1', relationship: 'father' });
    await updateGuardian(5, 11, { isPrimary: true });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/admissions/registrations/5/guardians',
      { name: 'G1', relationship: 'father' },
      { withCredentials: false },
    );
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/admissions/registrations/5/guardians/11',
      { isPrimary: true },
      { withCredentials: false },
    );

    await listAdmissionForms({ status: 'pending' });
    await getAdmissionForm(12);
    await createAdmissionForm({ studentId: 5, batchId: 2 });
    await updateAdmissionForm(12, { studentName: 'Updated Name' });
    await confirmAdmission(12, { decision: 'approved', activateLogin: true });
    await cancelAdmission(12, { reason: 'Withdrew' });
    await getAdmissionAuditLogs(12);
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/admissions/12/confirm',
      { decision: 'approved', activateLogin: true },
      { withCredentials: false },
    );
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/admissions/12/cancel',
      { reason: 'Withdrew' },
      { withCredentials: false },
    );
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/admissions/12/audit-logs', {
      withCredentials: false,
    });

    await listStudentDocuments(5);
    await addStudentDocument(5, { documentType: 'aadhaar', objectKey: 'students/5/a.pdf' });
    await verifyDocument(21, { status: 'verified' });
    await deleteDocument(21, 'Wrong file');
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/admissions/documents/21/verify',
      { status: 'verified' },
      { withCredentials: false },
    );
    expect(mockedDelete).toHaveBeenCalledWith('/api/v1/admissions/documents/21', {
      withCredentials: false,
      data: { reason: 'Wrong file' },
    });

    await listBatchAvailability({ onlyWithSeats: true });
    await listEnrollments({ status: 'active' });
    await createEnrollment({ studentId: 5, batchId: 2 });
    await transferEnrollment(30, { newBatchId: 3, reason: 'Batch change' });
    await updateEnrollmentStatus(30, { status: 'withdrawn', reason: 'Left' });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/admissions/enrollments/30/transfer',
      { newBatchId: 3, reason: 'Batch change' },
      { withCredentials: false },
    );
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/admissions/enrollments/30/status',
      { status: 'withdrawn', reason: 'Left' },
      { withCredentials: false },
    );
  });

  it('downloads confirmation PDF as blob and parses filename header', async () => {
    const fakeBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    mockedGet.mockResolvedValueOnce({
      data: fakeBlob,
      headers: { 'content-disposition': 'attachment; filename="ADM-2027-0012.pdf"' },
    });

    const result = await downloadConfirmationPdf(12);
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/admissions/12/confirmation-pdf', {
      withCredentials: false,
      responseType: 'blob',
    });
    expect(result.blob).toBe(fakeBlob);
    expect(result.filename).toBe('ADM-2027-0012.pdf');
  });

  it('falls back to default filename when content-disposition is missing', async () => {
    const fakeBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    mockedGet.mockResolvedValueOnce({ data: fakeBlob, headers: {} });

    const result = await downloadConfirmationPdf(42);
    expect(result.filename).toBe('Admission-Confirmation-42.pdf');
  });
});
