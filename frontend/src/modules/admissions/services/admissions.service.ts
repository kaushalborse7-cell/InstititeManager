import { apiClient } from '@/services/apiClient';
import type { ApiErrorResponse } from '@/types/common';
import type {
  AddDocumentPayload,
  AdmissionForm,
  AdmissionFormDetail,
  AdmissionsEnvelope,
  AdmissionsOverview,
  AuditLog,
  BatchAvailability,
  CancelAdmissionPayload,
  ConfirmAdmissionPayload,
  CreateAdmissionFormPayload,
  CreateDemoPayload,
  CreateEnquiryPayload,
  CreateEnrollmentPayload,
  CreateFollowupPayload,
  CreateRegistrationPayload,
  DemoClass,
  EnquiryDetail,
  EnquiryFollowup,
  EnquiryListResponse,
  Enrollment,
  Guardian,
  GuardianPayload,
  ListAdmissionFormsQuery,
  ListBatchAvailabilityQuery,
  ListDemosQuery,
  ListEnquiriesQuery,
  ListEnrollmentsQuery,
  ListFollowupsQuery,
  ListRegistrationsQuery,
  PaginationMeta,
  StudentDocument,
  StudentRegistration,
  StudentRegistrationDetail,
  TransferEnrollmentPayload,
  TransferEnrollmentResponse,
  UpdateAdmissionFormPayload,
  UpdateDemoPayload,
  UpdateEnquiryPayload,
  UpdateEnrollmentStatusPayload,
  UpdateFollowupPayload,
  UpdateGuardianPayload,
  UpdateRegistrationPayload,
  VerifyDocumentPayload,
} from '../types/admissions.types';

const BASE = '/api/v1/admissions';
// Match modules/examinations & modules/learning to avoid credentialed CORS mismatch
// against backend Access-Control-Allow-Origin: *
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

function unwrapEnvelope<T>(raw: unknown, label: string): AdmissionsEnvelope<T> {
  if (!raw || typeof raw !== 'object' || !('data' in raw)) {
    const err: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: `Invalid response format received from ${label}.`,
    };
    throw err;
  }
  const record = raw as { data: T; meta?: PaginationMeta };
  return { data: record.data, meta: record.meta ?? {} };
}

// ---------------------------------------------------------------------------
// 1. Overview
// ---------------------------------------------------------------------------
export async function getAdmissionsOverview(): Promise<AdmissionsEnvelope<AdmissionsOverview>> {
  const res = await apiClient.get(`${BASE}/overview`, REQUEST_CONFIG);
  return unwrapEnvelope<AdmissionsOverview>(res.data, `GET ${BASE}/overview`);
}

// ---------------------------------------------------------------------------
// 2. Admission Enquiries
// ---------------------------------------------------------------------------
export async function listEnquiries(
  query?: ListEnquiriesQuery,
): Promise<AdmissionsEnvelope<EnquiryListResponse>> {
  const res = await apiClient.get(`${BASE}/enquiries`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return unwrapEnvelope<EnquiryListResponse>(res.data, `GET ${BASE}/enquiries`);
}

export async function getEnquiry(enquiryId: number): Promise<AdmissionsEnvelope<EnquiryDetail>> {
  const res = await apiClient.get(`${BASE}/enquiries/${enquiryId}`, REQUEST_CONFIG);
  return unwrapEnvelope<EnquiryDetail>(res.data, `GET ${BASE}/enquiries/${enquiryId}`);
}

export async function createEnquiry(
  payload: CreateEnquiryPayload,
): Promise<AdmissionsEnvelope<EnquiryDetail>> {
  const res = await apiClient.post(`${BASE}/enquiries`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<EnquiryDetail>(res.data, `POST ${BASE}/enquiries`);
}

export async function updateEnquiry(
  enquiryId: number,
  payload: UpdateEnquiryPayload,
): Promise<AdmissionsEnvelope<EnquiryDetail>> {
  const res = await apiClient.patch(`${BASE}/enquiries/${enquiryId}`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<EnquiryDetail>(res.data, `PATCH ${BASE}/enquiries/${enquiryId}`);
}

export async function closeEnquiry(
  enquiryId: number,
  reason?: string,
): Promise<AdmissionsEnvelope<EnquiryDetail>> {
  const res = await apiClient.delete(`${BASE}/enquiries/${enquiryId}`, {
    ...REQUEST_CONFIG,
    params: reason ? { reason } : undefined,
  });
  return unwrapEnvelope<EnquiryDetail>(res.data, `DELETE ${BASE}/enquiries/${enquiryId}`);
}

// ---------------------------------------------------------------------------
// 3. Enquiry Follow-ups
// ---------------------------------------------------------------------------
export async function listFollowups(
  query?: ListFollowupsQuery,
): Promise<AdmissionsEnvelope<EnquiryFollowup[]>> {
  const res = await apiClient.get(`${BASE}/followups`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return unwrapEnvelope<EnquiryFollowup[]>(res.data, `GET ${BASE}/followups`);
}

export async function createFollowup(
  enquiryId: number,
  payload: CreateFollowupPayload,
): Promise<AdmissionsEnvelope<EnquiryFollowup>> {
  const res = await apiClient.post(
    `${BASE}/enquiries/${enquiryId}/followups`,
    payload,
    REQUEST_CONFIG,
  );
  return unwrapEnvelope<EnquiryFollowup>(res.data, `POST ${BASE}/enquiries/${enquiryId}/followups`);
}

export async function updateFollowup(
  followupId: number,
  payload: UpdateFollowupPayload,
): Promise<AdmissionsEnvelope<EnquiryFollowup>> {
  const res = await apiClient.patch(`${BASE}/followups/${followupId}`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<EnquiryFollowup>(res.data, `PATCH ${BASE}/followups/${followupId}`);
}

// ---------------------------------------------------------------------------
// 4. Demo Lecture Booking
// ---------------------------------------------------------------------------
export async function listDemos(query?: ListDemosQuery): Promise<AdmissionsEnvelope<DemoClass[]>> {
  const res = await apiClient.get(`${BASE}/demos`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return unwrapEnvelope<DemoClass[]>(res.data, `GET ${BASE}/demos`);
}

export async function createDemo(
  payload: CreateDemoPayload,
): Promise<AdmissionsEnvelope<DemoClass>> {
  const res = await apiClient.post(`${BASE}/demos`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<DemoClass>(res.data, `POST ${BASE}/demos`);
}

export async function updateDemo(
  demoId: number,
  payload: UpdateDemoPayload,
): Promise<AdmissionsEnvelope<DemoClass>> {
  const res = await apiClient.patch(`${BASE}/demos/${demoId}`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<DemoClass>(res.data, `PATCH ${BASE}/demos/${demoId}`);
}

// ---------------------------------------------------------------------------
// 5. Student Registration & Guardians
// ---------------------------------------------------------------------------
export async function listRegistrations(
  query?: ListRegistrationsQuery,
): Promise<AdmissionsEnvelope<StudentRegistration[]>> {
  const res = await apiClient.get(`${BASE}/registrations`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return unwrapEnvelope<StudentRegistration[]>(res.data, `GET ${BASE}/registrations`);
}

export async function getRegistration(
  studentId: number,
): Promise<AdmissionsEnvelope<StudentRegistrationDetail>> {
  const res = await apiClient.get(`${BASE}/registrations/${studentId}`, REQUEST_CONFIG);
  return unwrapEnvelope<StudentRegistrationDetail>(res.data, `GET ${BASE}/registrations/${studentId}`);
}

export async function createRegistration(
  payload: CreateRegistrationPayload,
): Promise<AdmissionsEnvelope<StudentRegistrationDetail>> {
  const res = await apiClient.post(`${BASE}/registrations`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<StudentRegistrationDetail>(res.data, `POST ${BASE}/registrations`);
}

export async function updateRegistration(
  studentId: number,
  payload: UpdateRegistrationPayload,
): Promise<AdmissionsEnvelope<StudentRegistrationDetail>> {
  const res = await apiClient.patch(`${BASE}/registrations/${studentId}`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<StudentRegistrationDetail>(res.data, `PATCH ${BASE}/registrations/${studentId}`);
}

export async function addGuardian(
  studentId: number,
  payload: GuardianPayload,
): Promise<AdmissionsEnvelope<Guardian[]>> {
  const res = await apiClient.post(
    `${BASE}/registrations/${studentId}/guardians`,
    payload,
    REQUEST_CONFIG,
  );
  return unwrapEnvelope<Guardian[]>(res.data, `POST ${BASE}/registrations/${studentId}/guardians`);
}

export async function updateGuardian(
  studentId: number,
  guardianId: number,
  payload: UpdateGuardianPayload,
): Promise<AdmissionsEnvelope<Guardian>> {
  const res = await apiClient.patch(
    `${BASE}/registrations/${studentId}/guardians/${guardianId}`,
    payload,
    REQUEST_CONFIG,
  );
  return unwrapEnvelope<Guardian>(
    res.data,
    `PATCH ${BASE}/registrations/${studentId}/guardians/${guardianId}`,
  );
}

// ---------------------------------------------------------------------------
// 6. Admission Forms & Confirmation
// ---------------------------------------------------------------------------
export async function listAdmissionForms(
  query?: ListAdmissionFormsQuery,
): Promise<AdmissionsEnvelope<AdmissionForm[]>> {
  const res = await apiClient.get(`${BASE}/forms`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return unwrapEnvelope<AdmissionForm[]>(res.data, `GET ${BASE}/forms`);
}

export async function getAdmissionForm(
  admissionId: number,
): Promise<AdmissionsEnvelope<AdmissionFormDetail>> {
  const res = await apiClient.get(`${BASE}/forms/${admissionId}`, REQUEST_CONFIG);
  return unwrapEnvelope<AdmissionFormDetail>(res.data, `GET ${BASE}/forms/${admissionId}`);
}

export async function createAdmissionForm(
  payload: CreateAdmissionFormPayload,
): Promise<AdmissionsEnvelope<AdmissionFormDetail>> {
  const res = await apiClient.post(`${BASE}/forms`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<AdmissionFormDetail>(res.data, `POST ${BASE}/forms`);
}

export async function updateAdmissionForm(
  admissionId: number,
  payload: UpdateAdmissionFormPayload,
): Promise<AdmissionsEnvelope<AdmissionFormDetail>> {
  const res = await apiClient.patch(`${BASE}/forms/${admissionId}`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<AdmissionFormDetail>(res.data, `PATCH ${BASE}/forms/${admissionId}`);
}

export async function confirmAdmission(
  admissionId: number,
  payload: ConfirmAdmissionPayload,
): Promise<AdmissionsEnvelope<AdmissionFormDetail>> {
  const res = await apiClient.post(`${BASE}/${admissionId}/confirm`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<AdmissionFormDetail>(res.data, `POST ${BASE}/${admissionId}/confirm`);
}

export async function cancelAdmission(
  admissionId: number,
  payload: CancelAdmissionPayload,
): Promise<AdmissionsEnvelope<AdmissionFormDetail>> {
  const res = await apiClient.post(`${BASE}/${admissionId}/cancel`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<AdmissionFormDetail>(res.data, `POST ${BASE}/${admissionId}/cancel`);
}

export async function downloadConfirmationPdf(
  admissionId: number,
): Promise<{ blob: Blob; filename: string }> {
  const res = await apiClient.get<Blob>(`${BASE}/${admissionId}/confirmation-pdf`, {
    ...REQUEST_CONFIG,
    responseType: 'blob',
  });
  const disposition = String(res.headers?.['content-disposition'] ?? '');
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return {
    blob: res.data,
    filename: match?.[1] ?? `Admission-Confirmation-${admissionId}.pdf`,
  };
}

export async function getAdmissionAuditLogs(
  admissionId: number,
): Promise<AdmissionsEnvelope<AuditLog[]>> {
  const res = await apiClient.get(`${BASE}/${admissionId}/audit-logs`, REQUEST_CONFIG);
  return unwrapEnvelope<AuditLog[]>(res.data, `GET ${BASE}/${admissionId}/audit-logs`);
}

// ---------------------------------------------------------------------------
// 7. Document Collection & Verification
// ---------------------------------------------------------------------------
export async function listStudentDocuments(
  studentId: number,
): Promise<AdmissionsEnvelope<StudentDocument[]>> {
  const res = await apiClient.get(`${BASE}/students/${studentId}/documents`, REQUEST_CONFIG);
  return unwrapEnvelope<StudentDocument[]>(res.data, `GET ${BASE}/students/${studentId}/documents`);
}

export async function addStudentDocument(
  studentId: number,
  payload: AddDocumentPayload,
): Promise<AdmissionsEnvelope<StudentDocument>> {
  const res = await apiClient.post(
    `${BASE}/students/${studentId}/documents`,
    payload,
    REQUEST_CONFIG,
  );
  return unwrapEnvelope<StudentDocument>(res.data, `POST ${BASE}/students/${studentId}/documents`);
}

export async function verifyDocument(
  documentId: number,
  payload: VerifyDocumentPayload,
): Promise<AdmissionsEnvelope<StudentDocument>> {
  const res = await apiClient.patch(
    `${BASE}/documents/${documentId}/verify`,
    payload,
    REQUEST_CONFIG,
  );
  return unwrapEnvelope<StudentDocument>(res.data, `PATCH ${BASE}/documents/${documentId}/verify`);
}

export async function deleteDocument(
  documentId: number,
  reason?: string,
): Promise<AdmissionsEnvelope<{ deleted: boolean; id: number; studentId: number }>> {
  const res = await apiClient.delete(`${BASE}/documents/${documentId}`, {
    ...REQUEST_CONFIG,
    data: reason ? { reason } : undefined,
  });
  return unwrapEnvelope<{ deleted: boolean; id: number; studentId: number }>(
    res.data,
    `DELETE ${BASE}/documents/${documentId}`,
  );
}

// ---------------------------------------------------------------------------
// 8. Batch Allocation & Transfers
// ---------------------------------------------------------------------------
export async function listBatchAvailability(
  query?: ListBatchAvailabilityQuery,
): Promise<AdmissionsEnvelope<BatchAvailability[]>> {
  const res = await apiClient.get(`${BASE}/batches/availability`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return unwrapEnvelope<BatchAvailability[]>(res.data, `GET ${BASE}/batches/availability`);
}

export async function listEnrollments(
  query?: ListEnrollmentsQuery,
): Promise<AdmissionsEnvelope<Enrollment[]>> {
  const res = await apiClient.get(`${BASE}/enrollments`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return unwrapEnvelope<Enrollment[]>(res.data, `GET ${BASE}/enrollments`);
}

export async function createEnrollment(
  payload: CreateEnrollmentPayload,
): Promise<AdmissionsEnvelope<Enrollment>> {
  const res = await apiClient.post(`${BASE}/enrollments`, payload, REQUEST_CONFIG);
  return unwrapEnvelope<Enrollment>(res.data, `POST ${BASE}/enrollments`);
}

export async function transferEnrollment(
  enrollmentId: number,
  payload: TransferEnrollmentPayload,
): Promise<AdmissionsEnvelope<TransferEnrollmentResponse>> {
  const res = await apiClient.post(
    `${BASE}/enrollments/${enrollmentId}/transfer`,
    payload,
    REQUEST_CONFIG,
  );
  return unwrapEnvelope<TransferEnrollmentResponse>(
    res.data,
    `POST ${BASE}/enrollments/${enrollmentId}/transfer`,
  );
}

export async function updateEnrollmentStatus(
  enrollmentId: number,
  payload: UpdateEnrollmentStatusPayload,
): Promise<AdmissionsEnvelope<Enrollment>> {
  const res = await apiClient.patch(
    `${BASE}/enrollments/${enrollmentId}/status`,
    payload,
    REQUEST_CONFIG,
  );
  return unwrapEnvelope<Enrollment>(res.data, `PATCH ${BASE}/enrollments/${enrollmentId}/status`);
}

export async function listCourses(): Promise<{ id: number; name: string }[]> {
  const res = await apiClient.get('/api/v1/batches/courses', { ...REQUEST_CONFIG, params: { limit: 100 } });
  return res.data.data;
}
