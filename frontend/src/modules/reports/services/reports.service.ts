import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import type {
  AttendanceReportSummary,
  AttendanceShortageItem,
  BatchReportRow,
  ExportFormat,
  FeeCollectionItem,
  FeeCollectionSummary,
  FeeOutstandingAgingBucket,
  FeeOutstandingSummary,
  HomeworkReportItem,
  ReportExportItem,
  ReportFilterParams,
  ReportKey,
  ReportsEnvelope,
  SavedReportItem,
  StudentReportRow,
  SyllabusReportItem,
  TeacherReportRow,
  ExamReportItem,
} from '../types/reports.types';

const BASE = '/api/v1/reports';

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

export async function getFeeCollectionsSummary(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<FeeCollectionSummary>> {
  const res = await apiClient.get(`${BASE}/fees/collections/summary`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<FeeCollectionSummary>;
}

export async function getFeeCollections(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<{ items: FeeCollectionItem[]; summary: FeeCollectionSummary }>> {
  const res = await apiClient.get(`${BASE}/fees/collections`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<{ items: FeeCollectionItem[]; summary: FeeCollectionSummary }>;
}

export async function getFeeOutstandingSummary(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<FeeOutstandingSummary>> {
  const res = await apiClient.get(`${BASE}/fees/outstanding/summary`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<FeeOutstandingSummary>;
}

export async function getFeeOutstandingAging(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<{ buckets: FeeOutstandingAgingBucket[] }>> {
  const res = await apiClient.get(`${BASE}/fees/outstanding/aging`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<{ buckets: FeeOutstandingAgingBucket[] }>;
}

export async function getAttendanceSummary(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<AttendanceReportSummary>> {
  const res = await apiClient.get(`${BASE}/attendance/summary`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<AttendanceReportSummary>;
}

export async function getAttendanceShortage(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<{ items: AttendanceShortageItem[]; thresholdPercent: number }>> {
  const res = await apiClient.get(`${BASE}/attendance/shortage`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<{ items: AttendanceShortageItem[]; thresholdPercent: number }>;
}

export async function getExaminationsReport(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<{ items: ExamReportItem[] }>> {
  const res = await apiClient.get(`${BASE}/examinations`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<{ items: ExamReportItem[] }>;
}

export async function getHomeworkReport(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<HomeworkReportItem[]>> {
  const res = await apiClient.get(`${BASE}/academic/homework`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<HomeworkReportItem[]>;
}

export async function getSyllabusReport(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<{ items: SyllabusReportItem[] }>> {
  const res = await apiClient.get(`${BASE}/academic/syllabus`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<{ items: SyllabusReportItem[] }>;
}

export async function listStudentReports(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<StudentReportRow[]>> {
  const res = await apiClient.get(`${BASE}/students`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<StudentReportRow[]>;
}

export async function getMyReport(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<Record<string, unknown>>> {
  const res = await apiClient.get(`${BASE}/me`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<Record<string, unknown>>;
}

export async function listBatchReports(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<BatchReportRow[]>> {
  const res = await apiClient.get(`${BASE}/batches`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<BatchReportRow[]>;
}

export async function listTeacherReports(
  query?: ReportFilterParams,
): Promise<ReportsEnvelope<TeacherReportRow[]>> {
  const res = await apiClient.get(`${BASE}/teachers`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<TeacherReportRow[]>;
}

export async function listSavedReports(): Promise<ReportsEnvelope<SavedReportItem[]>> {
  const res = await apiClient.get(`${BASE}/saved`, getRequestConfig());
  return res.data as ReportsEnvelope<SavedReportItem[]>;
}

export async function createSavedReport(payload: {
  reportKey: ReportKey;
  name: string;
  filters: Record<string, unknown>;
}): Promise<ReportsEnvelope<SavedReportItem>> {
  const res = await apiClient.post(`${BASE}/saved`, payload, getRequestConfig());
  return res.data as ReportsEnvelope<SavedReportItem>;
}

export async function deleteSavedReport(reportId: number): Promise<ReportsEnvelope<{ deleted: boolean }>> {
  const res = await apiClient.delete(`${BASE}/saved/${reportId}`, getRequestConfig());
  return res.data as ReportsEnvelope<{ deleted: boolean }>;
}

export async function listExports(query?: { page?: number; limit?: number }): Promise<ReportsEnvelope<ReportExportItem[]>> {
  const res = await apiClient.get(`${BASE}/exports`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as ReportsEnvelope<ReportExportItem[]>;
}

export async function downloadReportExport(payload: {
  reportKey: ReportKey;
  format: ExportFormat;
  filters?: Record<string, unknown>;
}): Promise<{ filename: string }> {
  const res = await apiClient.post(`${BASE}/exports`, payload, {
    ...getRequestConfig(),
    responseType: 'blob',
  });
  const disposition = String(res.headers['content-disposition'] ?? '');
  const match = disposition.match(/filename="([^"]+)"/i);
  const ext = payload.format === 'pdf' ? 'pdf' : 'xlsx';
  const filename = match?.[1] ?? `${payload.reportKey}.${ext}`;

  const blob = new Blob([res.data], {
    type:
      payload.format === 'pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  return { filename };
}
