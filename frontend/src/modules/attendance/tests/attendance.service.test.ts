import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  checkHealth,
  correctRecord,
  createLeave,
  createSession,
  decideLeave,
  finalizeSession,
  getLateSummary,
  getRegister,
  getRules,
  getSessionRoster,
  listAlerts,
  listLeaves,
  listSessions,
  recordLateEntry,
  retryAlert,
  saveDraft,
  updateRules,
} from '../services/attendance.service';

vi.mock('@/services/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
  },
}));

const sampleSession = {
  id: 1,
  lecture_id: null,
  batch_id: 2,
  batch_name: 'Morning Batch',
  branch_id: 1,
  attendance_date: '2026-12-28',
  starts_at: null,
  ends_at: null,
  subject_id: null,
  subject_name: null,
  subject_code: null,
  teacher_id: null,
  submitted_by: 1,
  submitted_at: '2026-12-28T03:30:00Z',
  status: 'draft',
  version: 1,
  session_type: 'daily' as const,
};

const sampleRecordDetail = {
  id: 11,
  session_id: 1,
  enrollment_id: 5,
  student_id: 3,
  batch_id: 2,
  subject_id: null,
  teacher_id: null,
  lecture_id: null,
  lecture_starts_at: null,
  attendance_date: '2026-12-28',
  session_status: 'submitted',
  submitted_at: '2026-12-28T03:30:00Z',
  status: 'present',
  arrival_at: null,
  remarks: null,
  version: 2,
};

const sampleLeave = {
  id: 7,
  enrollment_id: 5,
  student_id: 3,
  student_name: 'Student A',
  admission_number: 'ADM-001',
  batch_id: 2,
  batch_name: 'Morning Batch',
  from_date: '2026-12-28',
  to_date: '2026-12-29',
  reason: 'Medical leave',
  status: 'pending' as const,
};

describe('attendance.service (all 17 endpoints)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('01. calls GET /api/v1/health', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: {
          status: 'ok',
          service: 'institute-management-system-api',
          environment: 'development',
          authRequired: false,
        },
        meta: {},
      },
    });
    const res = await checkHealth();
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/health', { withCredentials: false });
    expect(res.data.status).toBe('ok');
  });

  it('02. calls GET /api/v1/attendance/sessions with clean params', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { data: [sampleSession], meta: { total: 1, limit: 20, offset: 0 } },
    });
    const res = await listSessions({ batchId: 2, date: '' });
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/attendance/sessions', {
      withCredentials: false,
      params: { batchId: 2 },
    });
    expect(res.data).toHaveLength(1);
    expect(res.meta.total).toBe(1);
  });

  it('03. calls GET /api/v1/attendance/sessions/:sessionId/roster', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: {
          session: { ...sampleSession, is_finalized: false, local_date: '2026-12-28' },
          roster: [],
        },
        meta: {},
      },
    });
    await getSessionRoster(1);
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/attendance/sessions/1/roster', {
      withCredentials: false,
    });
  });

  it('04. calls POST /api/v1/attendance/sessions', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { data: sampleSession, meta: {} },
    });
    await createSession({ batchId: 2, attendanceDate: '2026-12-28' });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/attendance/sessions',
      { batchId: 2, attendanceDate: '2026-12-28' },
      { withCredentials: false },
    );
  });

  it('05. calls PUT /api/v1/attendance/sessions/:sessionId/draft', async () => {
    vi.mocked(apiClient.put).mockResolvedValueOnce({
      data: {
        data: {
          session: { ...sampleSession, is_finalized: false, local_date: '2026-12-28' },
          roster: [],
        },
        meta: {},
      },
    });
    await saveDraft(1, { records: [{ enrollmentId: 5, status: 'present' }] });
    expect(apiClient.put).toHaveBeenCalledWith(
      '/api/v1/attendance/sessions/1/draft',
      { records: [{ enrollmentId: 5, status: 'present' }] },
      { withCredentials: false },
    );
  });

  it('06. calls POST /api/v1/attendance/sessions/:sessionId/finalize', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        data: {
          session: { ...sampleSession, status: 'submitted', is_finalized: true },
          absenceAlertDelayMinutes: 15,
          outboundMessagingEnabled: false,
        },
        meta: {},
      },
    });
    const res = await finalizeSession(1);
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/attendance/sessions/1/finalize',
      {},
      { withCredentials: false },
    );
    expect(res.data.outboundMessagingEnabled).toBe(false);
  });

  it('07. calls GET /api/v1/attendance/register', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: { items: [], summary: { students: [], batches: [] } },
        meta: { total: 0, limit: 20, offset: 0 },
      },
    });
    await getRegister({ type: 'lecture' });
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/attendance/register', {
      withCredentials: false,
      params: { type: 'lecture' },
    });
  });

  it('08. calls PATCH /api/v1/attendance/records/:recordId/correct', async () => {
    vi.mocked(apiClient.patch).mockResolvedValueOnce({
      data: { data: sampleRecordDetail, meta: {} },
    });
    await correctRecord(11, { newStatus: 'present', reason: 'Verified manually' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/v1/attendance/records/11/correct',
      { newStatus: 'present', reason: 'Verified manually' },
      { withCredentials: false },
    );
  });

  it('09. calls GET /api/v1/attendance/leaves', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { data: [sampleLeave], meta: { total: 1, limit: 20, offset: 0 } },
    });
    await listLeaves({ status: 'pending' });
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/attendance/leaves', {
      withCredentials: false,
      params: { status: 'pending' },
    });
  });

  it('10. calls POST /api/v1/attendance/leaves', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { data: sampleLeave, meta: {} },
    });
    await createLeave({
      enrollmentId: 5,
      fromDate: '2026-12-28',
      toDate: '2026-12-29',
      reason: 'Medical leave',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/attendance/leaves',
      {
        enrollmentId: 5,
        fromDate: '2026-12-28',
        toDate: '2026-12-29',
        reason: 'Medical leave',
      },
      { withCredentials: false },
    );
  });

  it('11. calls PATCH /api/v1/attendance/leaves/:leaveId/decision', async () => {
    vi.mocked(apiClient.patch).mockResolvedValueOnce({
      data: { data: { ...sampleLeave, status: 'approved' }, meta: {} },
    });
    await decideLeave(7, { decision: 'approved', decisionNote: 'Approved' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/v1/attendance/leaves/7/decision',
      { decision: 'approved', decisionNote: 'Approved' },
      { withCredentials: false },
    );
  });

  it('12. calls PATCH /api/v1/attendance/records/:recordId/late-entry', async () => {
    vi.mocked(apiClient.patch).mockResolvedValueOnce({
      data: {
        data: {
          record: { ...sampleRecordDetail, status: 'late' },
          evaluation: { minutesLate: 12, gracePeriodMinutes: 10, withinGracePeriod: false },
        },
        meta: {},
      },
    });
    const res = await recordLateEntry(11, {
      arrivalAt: '2026-12-28T03:42:00Z',
      reason: 'Bus delay',
    });
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/v1/attendance/records/11/late-entry',
      { arrivalAt: '2026-12-28T03:42:00Z', reason: 'Bus delay' },
      { withCredentials: false },
    );
    expect(res.data.evaluation.withinGracePeriod).toBe(false);
  });

  it('13. calls GET /api/v1/attendance/late-summary', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { data: [], meta: { total: 0 } },
    });
    await getLateSummary({ minCount: 2 });
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/attendance/late-summary', {
      withCredentials: false,
      params: { minCount: 2 },
    });
  });

  it('14. calls GET /api/v1/attendance/alerts', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, limit: 20, offset: 0 } },
    });
    await listAlerts({ status: 'suppressed' });
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/attendance/alerts', {
      withCredentials: false,
      params: { status: 'suppressed' },
    });
  });

  it('15. calls POST /api/v1/attendance/alerts/:eventId/retry', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { data: { eventId: 9, status: 'pending', dueAt: '2026-12-28T04:00:00Z' }, meta: {} },
    });
    await retryAlert(9);
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/attendance/alerts/9/retry',
      {},
      { withCredentials: false },
    );
  });

  it('16. calls GET /api/v1/attendance/rules', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: {
          minimumAttendancePercent: 75,
          absenceDelayMinutes: 15,
          correctionWindowMinutes: 15,
          lateGracePeriodMinutes: 10,
          workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
          outboundEnabled: false,
          academicCalendar: [],
        },
        meta: {},
      },
    });
    await getRules(1);
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/attendance/rules', {
      withCredentials: false,
      params: { branchId: 1 },
    });
  });

  it('17. calls PUT /api/v1/attendance/rules', async () => {
    vi.mocked(apiClient.put).mockResolvedValueOnce({
      data: {
        data: {
          minimumAttendancePercent: 80,
          absenceDelayMinutes: 15,
          correctionWindowMinutes: 15,
          lateGracePeriodMinutes: 10,
          workingDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
          outboundEnabled: false,
          academicCalendar: [],
        },
        meta: {},
      },
    });
    await updateRules({ minimumAttendancePercent: 80 });
    expect(apiClient.put).toHaveBeenCalledWith(
      '/api/v1/attendance/rules',
      { minimumAttendancePercent: 80 },
      { withCredentials: false },
    );
  });

  it('rejects malformed backend envelopes safely', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { unexpected: true } });
    await expect(checkHealth()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE_ENVELOPE',
      status: 502,
    });
  });
});
