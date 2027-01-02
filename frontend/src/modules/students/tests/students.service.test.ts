import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  addStudentDocument,
  addStudentGuardian,
  assignStudentBatch,
  deleteStudentDocument,
  getOwnStudentProfile,
  getStudent,
  getStudentAcademics,
  getStudentDocuments,
  getStudentGuardians,
  getStudentHistory,
  getStudentLogin,
  listStudentBatchOptions,
  listStudents,
  transferStudentBatch,
  updateStudentGuardian,
  updateStudentLogin,
  updateStudentProfile,
  updateStudentStatus,
  withdrawStudent,
} from '../services/students.service';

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
const ok = { data: { data: [], meta: {} } };

describe('students.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGet.mockResolvedValue(ok);
    mockedPost.mockResolvedValue(ok);
    mockedPatch.mockResolvedValue(ok);
    mockedDelete.mockResolvedValue(ok);
  });

  it('maps all 18 student endpoints to the expected methods and credential-free requests', async () => {
    await getOwnStudentProfile();
    await listStudents({ search: 'Kai', page: 2, limit: 10, loginStatus: undefined });
    await getStudent(12);
    await updateStudentProfile(12, { fullName: 'Sample Student' });
    await getStudentLogin(12);
    await updateStudentLogin(12, { status: 'inactive' });
    await getStudentAcademics(12);
    await getStudentGuardians(12);
    await addStudentGuardian(12, { name: 'Guardian', relationship: 'parent' });
    await updateStudentGuardian(12, 4, { isPrimary: true });
    await getStudentDocuments(12);
    await addStudentDocument(12, { documentType: 'ID', objectKey: 'students/12/id.pdf' });
    await deleteStudentDocument(6, 'Duplicate');
    await updateStudentStatus(12, { status: 'inactive' });
    await getStudentHistory(12, { fromDate: '2027-01-01', toDate: '', page: 1 });
    await assignStudentBatch(12, { batchId: 3 });
    await transferStudentBatch(12, 5, { newBatchId: 4, reason: 'Schedule change' });
    await withdrawStudent(12, { reason: 'Family request', deactivateLogin: true });

    expect(mockedGet).toHaveBeenNthCalledWith(1, '/api/v1/students/me', { withCredentials: false });
    expect(mockedGet).toHaveBeenNthCalledWith(2, '/api/v1/students', {
      withCredentials: false,
      params: { search: 'Kai', page: 2, limit: 10 },
    });
    expect(mockedGet).toHaveBeenNthCalledWith(3, '/api/v1/students/12', { withCredentials: false });
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/students/12/profile',
      { fullName: 'Sample Student' },
      { withCredentials: false },
    );
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/students/12/login',
      { status: 'inactive' },
      { withCredentials: false },
    );
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/students/12/academics', { withCredentials: false });
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/students/12/guardians', { withCredentials: false });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/students/12/guardians',
      { name: 'Guardian', relationship: 'parent' },
      { withCredentials: false },
    );
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/students/12/guardians/4',
      { isPrimary: true },
      { withCredentials: false },
    );
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/students/12/documents', { withCredentials: false });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/students/12/documents',
      { documentType: 'ID', objectKey: 'students/12/id.pdf' },
      { withCredentials: false },
    );
    expect(mockedDelete).toHaveBeenCalledWith('/api/v1/students/documents/6', {
      withCredentials: false,
      params: { reason: 'Duplicate' },
    });
    expect(mockedPatch).toHaveBeenCalledWith(
      '/api/v1/students/12/status',
      { status: 'inactive' },
      { withCredentials: false },
    );
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/students/12/history', {
      withCredentials: false,
      params: { fromDate: '2027-01-01', page: 1 },
    });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/students/12/enrollments',
      { batchId: 3 },
      { withCredentials: false },
    );
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/students/12/enrollments/5/transfer',
      { newBatchId: 4, reason: 'Schedule change' },
      { withCredentials: false },
    );
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/students/12/withdraw',
      { reason: 'Family request', deactivateLogin: true },
      { withCredentials: false },
    );
  });

  it('uses the verified batch lookup route and rejects malformed response envelopes', async () => {
    await listStudentBatchOptions();
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/batches', {
      withCredentials: false,
      params: { status: 'active', limit: 100 },
    });

    mockedGet.mockResolvedValueOnce({ data: { unexpected: true } });
    await expect(getStudent(12)).rejects.toMatchObject({
      status: 502,
      code: 'INVALID_RESPONSE_ENVELOPE',
    });
  });
});
