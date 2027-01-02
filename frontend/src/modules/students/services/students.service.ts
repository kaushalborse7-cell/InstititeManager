import { apiClient } from '@/services/apiClient';
import type { ApiErrorResponse } from '@/types/common';
import type {
  AssignStudentBatchPayload,
  StudentAcademicYearOption,
  GuardianPayload,
  StudentAcademicRecord,
  StudentBatchOption,
  StudentDocument,
  StudentDocumentPayload,
  StudentDossier,
  StudentGuardian,
  StudentHistoryEvent,
  StudentHistoryQuery,
  StudentListQuery,
  StudentLogin,
  StudentProfile,
  StudentsEnvelope,
  TransferStudentBatchPayload,
  UpdateStudentLoginPayload,
  UpdateStudentProfilePayload,
  UpdateStudentStatusPayload,
  WithdrawStudentPayload,
} from '../types/students.types';

const BASE = '/api/v1/students';
const REQUEST_CONFIG = { withCredentials: false } as const;

function stripEmptyParams<T extends object>(params?: T): Record<string, string | number | boolean> {
  if (!params) return {};
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value as string | number | boolean;
    }
  }
  return cleaned;
}

function parseEnvelope<T>(raw: unknown, endpoint: string): StudentsEnvelope<T> {
  if (!raw || typeof raw !== 'object' || !('data' in raw)) {
    const error: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: `Invalid response format received from ${endpoint}.`,
    };
    throw error;
  }
  const record = raw as { data: T; meta?: StudentsEnvelope<T>['meta'] };
  return { data: record.data, meta: record.meta ?? {} };
}

export async function listStudents(query?: StudentListQuery) {
  const response = await apiClient.get(BASE, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope<StudentProfile[]>(response.data, `GET ${BASE}`);
}

export async function getOwnStudentProfile() {
  const response = await apiClient.get(`${BASE}/me`, REQUEST_CONFIG);
  return parseEnvelope<StudentDossier>(response.data, `GET ${BASE}/me`);
}

export async function getStudent(studentId: number) {
  const response = await apiClient.get(`${BASE}/${studentId}`, REQUEST_CONFIG);
  return parseEnvelope<StudentDossier>(response.data, `GET ${BASE}/${studentId}`);
}

export async function updateStudentProfile(studentId: number, payload: UpdateStudentProfilePayload) {
  const response = await apiClient.patch(`${BASE}/${studentId}/profile`, payload, REQUEST_CONFIG);
  return parseEnvelope<StudentDossier>(response.data, `PATCH ${BASE}/${studentId}/profile`);
}

export async function getStudentLogin(studentId: number) {
  const response = await apiClient.get(`${BASE}/${studentId}/login`, REQUEST_CONFIG);
  return parseEnvelope<StudentLogin>(response.data, `GET ${BASE}/${studentId}/login`);
}

export async function updateStudentLogin(studentId: number, payload: UpdateStudentLoginPayload) {
  const response = await apiClient.patch(`${BASE}/${studentId}/login`, payload, REQUEST_CONFIG);
  return parseEnvelope<StudentLogin>(response.data, `PATCH ${BASE}/${studentId}/login`);
}

export async function getStudentAcademics(studentId: number) {
  const response = await apiClient.get(`${BASE}/${studentId}/academics`, REQUEST_CONFIG);
  return parseEnvelope<StudentAcademicRecord[]>(response.data, `GET ${BASE}/${studentId}/academics`);
}

export async function getStudentGuardians(studentId: number) {
  const response = await apiClient.get(`${BASE}/${studentId}/guardians`, REQUEST_CONFIG);
  return parseEnvelope<{
    items: StudentGuardian[];
    primaryWhatsappNumber: string | null;
    whatsappNotificationsEnabled: boolean;
  }>(response.data, `GET ${BASE}/${studentId}/guardians`);
}

export async function addStudentGuardian(studentId: number, payload: GuardianPayload) {
  const response = await apiClient.post(`${BASE}/${studentId}/guardians`, payload, REQUEST_CONFIG);
  return parseEnvelope<StudentGuardian[]>(response.data, `POST ${BASE}/${studentId}/guardians`);
}

export async function updateStudentGuardian(
  studentId: number,
  guardianId: number,
  payload: Partial<GuardianPayload>,
) {
  const response = await apiClient.patch(
    `${BASE}/${studentId}/guardians/${guardianId}`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope<StudentGuardian>(response.data, `PATCH ${BASE}/${studentId}/guardians/${guardianId}`);
}

export async function getStudentDocuments(studentId: number) {
  const response = await apiClient.get(`${BASE}/${studentId}/documents`, REQUEST_CONFIG);
  return parseEnvelope<StudentDocument[]>(response.data, `GET ${BASE}/${studentId}/documents`);
}

export async function addStudentDocument(studentId: number, payload: StudentDocumentPayload) {
  const response = await apiClient.post(`${BASE}/${studentId}/documents`, payload, REQUEST_CONFIG);
  return parseEnvelope<StudentDocument>(response.data, `POST ${BASE}/${studentId}/documents`);
}

export async function deleteStudentDocument(documentId: number, reason?: string) {
  const response = await apiClient.delete(`${BASE}/documents/${documentId}`, {
    ...REQUEST_CONFIG,
    params: reason ? { reason } : undefined,
  });
  return parseEnvelope<{ deleted: boolean; id: number; studentId: number }>(
    response.data,
    `DELETE ${BASE}/documents/${documentId}`,
  );
}

export async function updateStudentStatus(studentId: number, payload: UpdateStudentStatusPayload) {
  const response = await apiClient.patch(`${BASE}/${studentId}/status`, payload, REQUEST_CONFIG);
  return parseEnvelope<StudentDossier>(response.data, `PATCH ${BASE}/${studentId}/status`);
}

export async function getStudentHistory(studentId: number, query?: StudentHistoryQuery) {
  const response = await apiClient.get(`${BASE}/${studentId}/history`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope<StudentHistoryEvent[]>(response.data, `GET ${BASE}/${studentId}/history`);
}

export async function assignStudentBatch(studentId: number, payload: AssignStudentBatchPayload) {
  const response = await apiClient.post(`${BASE}/${studentId}/enrollments`, payload, REQUEST_CONFIG);
  return parseEnvelope<{ enrollmentId: number; studentId: number; batchId: number; startDate: string; status: string }>(
    response.data,
    `POST ${BASE}/${studentId}/enrollments`,
  );
}

export async function transferStudentBatch(
  studentId: number,
  enrollmentId: number,
  payload: TransferStudentBatchPayload,
) {
  const response = await apiClient.post(
    `${BASE}/${studentId}/enrollments/${enrollmentId}/transfer`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope<Record<string, unknown>>(
    response.data,
    `POST ${BASE}/${studentId}/enrollments/${enrollmentId}/transfer`,
  );
}

export async function withdrawStudent(studentId: number, payload: WithdrawStudentPayload) {
  const response = await apiClient.post(`${BASE}/${studentId}/withdraw`, payload, REQUEST_CONFIG);
  return parseEnvelope<StudentDossier>(response.data, `POST ${BASE}/${studentId}/withdraw`);
}

export async function listStudentBatchOptions() {
  const response = await apiClient.get('/api/v1/batches', {
    ...REQUEST_CONFIG,
    params: { status: 'active', limit: 100 },
  });
  return parseEnvelope<StudentBatchOption[]>(response.data, 'GET /api/v1/batches');
}

export async function listStudentAcademicYearOptions() {
  const response = await apiClient.get('/api/v1/batches/academic-years', {
    ...REQUEST_CONFIG,
    params: { limit: 100 },
  });
  return parseEnvelope<StudentAcademicYearOption[]>(
    response.data,
    'GET /api/v1/batches/academic-years',
  );
}
