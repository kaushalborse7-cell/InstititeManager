import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import type {
  AttendanceMode,
  AttendanceTrendPeriod,
  AttendanceTrendsResponse,
  BatchOverviewResponse,
  BatchPerformanceListItem,
  BatchStudentRankItem,
  ComparisonItem,
  ListBatchesQuery,
  ListStudentsQuery,
  PerformanceEnvelope,
  PerformanceFilterQuery,
  ScoreAnalysisResponse,
  StudentOverviewResponse,
  StudentPerformanceListItem,
  StudentSubjectsResponse,
  SubjectPerformanceItem,
} from '../types/performance.types';

const BASE = '/api/v1/performance';

function getRequestConfig() {
  const user = useAuthStore.getState().user;
  if (user?.isDevelopmentPreview) {
    const devUserId = user.role === 'TEACHER' ? '2' : user.role === 'STUDENT' ? '5' : '1';
    return {
      withCredentials: false,
      headers: { 'X-Dev-User-Id': devUserId },
    };
  }
  return { withCredentials: false };
}

function stripEmpty<T extends object>(params?: T): Record<string, string | number> {
  if (!params) return {};
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      out[k] = v as string | number;
    }
  }
  return out;
}

export async function getMyPerformance(
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<StudentOverviewResponse>> {
  const res = await apiClient.get(`${BASE}/me`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<StudentOverviewResponse>;
}

export async function listPerformanceStudents(
  query?: ListStudentsQuery,
): Promise<PerformanceEnvelope<StudentPerformanceListItem[]>> {
  const res = await apiClient.get(`${BASE}/students`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<StudentPerformanceListItem[]>;
}

export async function getStudentOverview(
  studentId: number,
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<StudentOverviewResponse>> {
  const res = await apiClient.get(`${BASE}/students/${studentId}/overview`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<StudentOverviewResponse>;
}

export async function getStudentSubjects(
  studentId: number,
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<StudentSubjectsResponse>> {
  const res = await apiClient.get(`${BASE}/students/${studentId}/subjects`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<StudentSubjectsResponse>;
}

export async function getStudentComparisons(
  studentId: number,
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<{ comparisons: ComparisonItem[] }>> {
  const res = await apiClient.get(`${BASE}/students/${studentId}/comparisons`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<{ comparisons: ComparisonItem[] }>;
}

export async function getStudentAttendanceTrends(
  studentId: number,
  query?: PerformanceFilterQuery & { period?: AttendanceTrendPeriod; attendanceMode?: AttendanceMode },
): Promise<PerformanceEnvelope<AttendanceTrendsResponse>> {
  const res = await apiClient.get(`${BASE}/students/${studentId}/attendance-trends`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<AttendanceTrendsResponse>;
}

export async function getStudentScoreAnalysis(
  studentId: number,
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<ScoreAnalysisResponse>> {
  const res = await apiClient.get(`${BASE}/students/${studentId}/score-analysis`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<ScoreAnalysisResponse>;
}

export async function listPerformanceBatches(
  query?: ListBatchesQuery,
): Promise<PerformanceEnvelope<BatchPerformanceListItem[]>> {
  const res = await apiClient.get(`${BASE}/batches`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<BatchPerformanceListItem[]>;
}

export async function getBatchOverview(
  batchId: number,
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<BatchOverviewResponse>> {
  const res = await apiClient.get(`${BASE}/batches/${batchId}/overview`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<BatchOverviewResponse>;
}

export async function getBatchStudents(
  batchId: number,
  query?: PerformanceFilterQuery & { page?: number; limit?: number; search?: string },
): Promise<PerformanceEnvelope<BatchStudentRankItem[]>> {
  const res = await apiClient.get(`${BASE}/batches/${batchId}/students`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<BatchStudentRankItem[]>;
}

export async function getBatchSubjects(
  batchId: number,
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<{ subjects: SubjectPerformanceItem[] }>> {
  const res = await apiClient.get(`${BASE}/batches/${batchId}/subjects`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<{ subjects: SubjectPerformanceItem[] }>;
}

export async function getBatchAttendanceTrends(
  batchId: number,
  query?: PerformanceFilterQuery & { period?: AttendanceTrendPeriod; attendanceMode?: AttendanceMode },
): Promise<PerformanceEnvelope<AttendanceTrendsResponse>> {
  const res = await apiClient.get(`${BASE}/batches/${batchId}/attendance-trends`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<AttendanceTrendsResponse>;
}

export async function getBatchScoreAnalysis(
  batchId: number,
  query?: PerformanceFilterQuery,
): Promise<PerformanceEnvelope<ScoreAnalysisResponse>> {
  const res = await apiClient.get(`${BASE}/batches/${batchId}/score-analysis`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as PerformanceEnvelope<ScoreAnalysisResponse>;
}
