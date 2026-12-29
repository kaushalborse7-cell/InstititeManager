import type { z } from 'zod';
import { apiClient } from '@/services/apiClient';
import type { ApiErrorResponse } from '@/types/common';
import {
  absenceAlertSchema,
  attendanceRecordDetailSchema,
  attendanceRulesSchema,
  attendanceSessionSchema,
  backendMetaSchema,
  finalizeSessionResponseSchema,
  healthResponseSchema,
  lateEntryResponseSchema,
  lateSummaryItemSchema,
  leaveRequestSchema,
  registerResponseDataSchema,
  retryAlertResponseSchema,
  sessionRosterResponseSchema,
} from '../schemas/attendance.schema';
import type {
  AbsenceAlert,
  AttendanceRecordDetail,
  AttendanceRules,
  AttendanceSession,
  BackendEnvelope,
  CorrectRecordPayload,
  CreateLeavePayload,
  CreateSessionPayload,
  DecideLeavePayload,
  FinalizeSessionPayload,
  FinalizeSessionResponse,
  HealthStatus,
  LateEntryPayload,
  LateEntryResponse,
  LateSummaryItem,
  LateSummaryQuery,
  LeaveRequest,
  ListAlertsQuery,
  ListLeavesQuery,
  ListSessionsQuery,
  RegisterQuery,
  RegisterResponseData,
  RetryAlertResponse,
  SaveDraftPayload,
  SessionRosterResponse,
  UpdateRulesPayload,
} from '../types/attendance.types';

const BASE = '/api/v1/attendance';

/**
 * Backend returns Access-Control-Allow-Origin: * and authenticates via
 * Authorization: Bearer (or X-Dev-User-Id locally), not cookies.
 * Overriding withCredentials per request prevents browser CORS rejection.
 */
const REQUEST_CONFIG = { withCredentials: false } as const;

function stripEmptyParams<T extends object>(params?: T): Record<string, string | number> {
  if (!params) return {};
  const cleaned: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value as string | number;
    }
  }
  return cleaned;
}

function parseEnvelope<T>(
  raw: unknown,
  dataSchema: z.ZodType<T>,
  endpointLabel: string,
): BackendEnvelope<T> {
  if (!raw || typeof raw !== 'object' || !('data' in raw)) {
    const err: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: `Invalid response format received from ${endpointLabel}.`,
    };
    throw err;
  }

  const record = raw as { data: unknown; meta?: unknown };
  const parsedData = dataSchema.safeParse(record.data);
  if (!parsedData.success) {
    const err: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_SCHEMA',
      message: `Unexpected response data received from ${endpointLabel}.`,
      details: parsedData.error.issues,
    };
    throw err;
  }

  const parsedMeta = backendMetaSchema.safeParse(record.meta ?? {});
  return {
    data: parsedData.data,
    meta: parsedMeta.success ? parsedMeta.data : {},
  };
}

// 01. GET /api/v1/health
export async function checkHealth(): Promise<BackendEnvelope<HealthStatus>> {
  const res = await apiClient.get('/api/v1/health', REQUEST_CONFIG);
  return parseEnvelope(res.data, healthResponseSchema, 'GET /api/v1/health');
}

// 02. GET /api/v1/attendance/sessions
export async function listSessions(
  query?: ListSessionsQuery,
): Promise<BackendEnvelope<AttendanceSession[]>> {
  const res = await apiClient.get(`${BASE}/sessions`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(
    res.data,
    attendanceSessionSchema.array(),
    'GET /api/v1/attendance/sessions',
  );
}

// 03. GET /api/v1/attendance/sessions/:sessionId/roster
export async function getSessionRoster(
  sessionId: number,
): Promise<BackendEnvelope<SessionRosterResponse>> {
  const res = await apiClient.get(`${BASE}/sessions/${sessionId}/roster`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    sessionRosterResponseSchema,
    `GET /api/v1/attendance/sessions/${sessionId}/roster`,
  );
}

// 04. POST /api/v1/attendance/sessions
export async function createSession(
  payload: CreateSessionPayload,
): Promise<BackendEnvelope<AttendanceSession>> {
  const res = await apiClient.post(`${BASE}/sessions`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, attendanceSessionSchema, 'POST /api/v1/attendance/sessions');
}

// 05. PUT /api/v1/attendance/sessions/:sessionId/draft
export async function saveDraft(
  sessionId: number,
  payload: SaveDraftPayload,
): Promise<BackendEnvelope<SessionRosterResponse>> {
  const res = await apiClient.put(`${BASE}/sessions/${sessionId}/draft`, payload, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    sessionRosterResponseSchema,
    `PUT /api/v1/attendance/sessions/${sessionId}/draft`,
  );
}

// 06. POST /api/v1/attendance/sessions/:sessionId/finalize
export async function finalizeSession(
  sessionId: number,
  payload?: FinalizeSessionPayload,
): Promise<BackendEnvelope<FinalizeSessionResponse>> {
  const res = await apiClient.post(
    `${BASE}/sessions/${sessionId}/finalize`,
    payload ?? {},
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    finalizeSessionResponseSchema,
    `POST /api/v1/attendance/sessions/${sessionId}/finalize`,
  );
}

// 07. GET /api/v1/attendance/register
export async function getRegister(
  query?: RegisterQuery,
): Promise<BackendEnvelope<RegisterResponseData>> {
  const res = await apiClient.get(`${BASE}/register`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(res.data, registerResponseDataSchema, 'GET /api/v1/attendance/register');
}

// 08. PATCH /api/v1/attendance/records/:recordId/correct
export async function correctRecord(
  recordId: number,
  payload: CorrectRecordPayload,
): Promise<BackendEnvelope<AttendanceRecordDetail>> {
  const res = await apiClient.patch(
    `${BASE}/records/${recordId}/correct`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    attendanceRecordDetailSchema,
    `PATCH /api/v1/attendance/records/${recordId}/correct`,
  );
}

// 09. GET /api/v1/attendance/leaves
export async function listLeaves(
  query?: ListLeavesQuery,
): Promise<BackendEnvelope<LeaveRequest[]>> {
  const res = await apiClient.get(`${BASE}/leaves`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(res.data, leaveRequestSchema.array(), 'GET /api/v1/attendance/leaves');
}

// 10. POST /api/v1/attendance/leaves
export async function createLeave(
  payload: CreateLeavePayload,
): Promise<BackendEnvelope<LeaveRequest>> {
  const res = await apiClient.post(`${BASE}/leaves`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, leaveRequestSchema, 'POST /api/v1/attendance/leaves');
}

// 11. PATCH /api/v1/attendance/leaves/:leaveId/decision
export async function decideLeave(
  leaveId: number,
  payload: DecideLeavePayload,
): Promise<BackendEnvelope<LeaveRequest>> {
  const res = await apiClient.patch(
    `${BASE}/leaves/${leaveId}/decision`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    leaveRequestSchema,
    `PATCH /api/v1/attendance/leaves/${leaveId}/decision`,
  );
}

// 12. PATCH /api/v1/attendance/records/:recordId/late-entry
export async function recordLateEntry(
  recordId: number,
  payload: LateEntryPayload,
): Promise<BackendEnvelope<LateEntryResponse>> {
  const res = await apiClient.patch(
    `${BASE}/records/${recordId}/late-entry`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    lateEntryResponseSchema,
    `PATCH /api/v1/attendance/records/${recordId}/late-entry`,
  );
}

// 13. GET /api/v1/attendance/late-summary
export async function getLateSummary(
  query?: LateSummaryQuery,
): Promise<BackendEnvelope<LateSummaryItem[]>> {
  const res = await apiClient.get(`${BASE}/late-summary`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(
    res.data,
    lateSummaryItemSchema.array(),
    'GET /api/v1/attendance/late-summary',
  );
}

// 14. GET /api/v1/attendance/alerts
export async function listAlerts(
  query?: ListAlertsQuery,
): Promise<BackendEnvelope<AbsenceAlert[]>> {
  const res = await apiClient.get(`${BASE}/alerts`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(res.data, absenceAlertSchema.array(), 'GET /api/v1/attendance/alerts');
}

// 15. POST /api/v1/attendance/alerts/:eventId/retry
export async function retryAlert(
  eventId: number,
): Promise<BackendEnvelope<RetryAlertResponse>> {
  const res = await apiClient.post(`${BASE}/alerts/${eventId}/retry`, {}, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    retryAlertResponseSchema,
    `POST /api/v1/attendance/alerts/${eventId}/retry`,
  );
}

// 16. GET /api/v1/attendance/rules
export async function getRules(branchId?: number): Promise<BackendEnvelope<AttendanceRules>> {
  const res = await apiClient.get(`${BASE}/rules`, {
    ...REQUEST_CONFIG,
    params: branchId !== undefined ? { branchId } : undefined,
  });
  return parseEnvelope(res.data, attendanceRulesSchema, 'GET /api/v1/attendance/rules');
}

// 17. PUT /api/v1/attendance/rules
export async function updateRules(
  payload: UpdateRulesPayload,
): Promise<BackendEnvelope<AttendanceRules>> {
  const res = await apiClient.put(`${BASE}/rules`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, attendanceRulesSchema, 'PUT /api/v1/attendance/rules');
}
