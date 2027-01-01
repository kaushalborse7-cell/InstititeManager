import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryClient';
import {
  createSavedReport,
  deleteSavedReport,
  downloadReportExport,
  getAttendanceShortage,
  getAttendanceSummary,
  getExaminationsReport,
  getFeeCollections,
  getFeeCollectionsSummary,
  getFeeOutstandingAging,
  getFeeOutstandingSummary,
  getHomeworkReport,
  getMyReport,
  getSyllabusReport,
  listBatchReports,
  listExports,
  listSavedReports,
  listStudentReports,
  listTeacherReports,
} from '../services/reports.service';
import type { ExportFormat, ReportFilterParams, ReportKey } from '../types/reports.types';

const reportsKeys = {
  all: queryKeys.module('reports').all,
  feeSummary: (q?: ReportFilterParams) => [...reportsKeys.all, 'fee-summary', q ?? {}] as const,
  feeList: (q?: ReportFilterParams) => [...reportsKeys.all, 'fee-list', q ?? {}] as const,
  feeOutstandingSummary: (q?: ReportFilterParams) =>
    [...reportsKeys.all, 'fee-out-summary', q ?? {}] as const,
  feeAging: (q?: ReportFilterParams) => [...reportsKeys.all, 'fee-aging', q ?? {}] as const,
  attSummary: (q?: ReportFilterParams) => [...reportsKeys.all, 'att-summary', q ?? {}] as const,
  attShortage: (q?: ReportFilterParams) => [...reportsKeys.all, 'att-shortage', q ?? {}] as const,
  exams: (q?: ReportFilterParams) => [...reportsKeys.all, 'exams', q ?? {}] as const,
  homework: (q?: ReportFilterParams) => [...reportsKeys.all, 'homework', q ?? {}] as const,
  syllabus: (q?: ReportFilterParams) => [...reportsKeys.all, 'syllabus', q ?? {}] as const,
  students: (q?: ReportFilterParams) => [...reportsKeys.all, 'students', q ?? {}] as const,
  me: (q?: ReportFilterParams) => [...reportsKeys.all, 'me', q ?? {}] as const,
  batches: (q?: ReportFilterParams) => [...reportsKeys.all, 'batches', q ?? {}] as const,
  teachers: (q?: ReportFilterParams) => [...reportsKeys.all, 'teachers', q ?? {}] as const,
  saved: () => [...reportsKeys.all, 'saved'] as const,
  exports: (q?: { page?: number; limit?: number }) => [...reportsKeys.all, 'exports', q ?? {}] as const,
};

export function useFeeCollectionsSummary(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.feeSummary(query),
    queryFn: () => getFeeCollectionsSummary(query),
    enabled,
  });
}

export function useFeeCollections(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.feeList(query),
    queryFn: () => getFeeCollections(query),
    enabled,
  });
}

export function useFeeOutstandingSummary(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.feeOutstandingSummary(query),
    queryFn: () => getFeeOutstandingSummary(query),
    enabled,
  });
}

export function useFeeOutstandingAging(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.feeAging(query),
    queryFn: () => getFeeOutstandingAging(query),
    enabled,
  });
}

export function useAttendanceSummaryReport(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.attSummary(query),
    queryFn: () => getAttendanceSummary(query),
    enabled,
  });
}

export function useAttendanceShortageReport(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.attShortage(query),
    queryFn: () => getAttendanceShortage(query),
    enabled,
  });
}

export function useExaminationsReport(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.exams(query),
    queryFn: () => getExaminationsReport(query),
    enabled,
  });
}

export function useHomeworkReport(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.homework(query),
    queryFn: () => getHomeworkReport(query),
    enabled,
  });
}

export function useSyllabusReport(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.syllabus(query),
    queryFn: () => getSyllabusReport(query),
    enabled,
  });
}

export function useStudentReports(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.students(query),
    queryFn: () => listStudentReports(query),
    enabled,
  });
}

export function useMyReport(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.me(query),
    queryFn: () => getMyReport(query),
    enabled,
  });
}

export function useBatchReports(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.batches(query),
    queryFn: () => listBatchReports(query),
    enabled,
  });
}

export function useTeacherReports(enabled: boolean, query?: ReportFilterParams) {
  return useQuery({
    queryKey: reportsKeys.teachers(query),
    queryFn: () => listTeacherReports(query),
    enabled,
  });
}

export function useSavedReports(enabled: boolean) {
  return useQuery({
    queryKey: reportsKeys.saved(),
    queryFn: listSavedReports,
    enabled,
  });
}

export function useCreateSavedReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { reportKey: ReportKey; name: string; filters: Record<string, unknown> }) =>
      createSavedReport(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reportsKeys.saved() });
    },
  });
}

export function useDeleteSavedReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reportId: number) => deleteSavedReport(reportId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reportsKeys.saved() });
    },
  });
}

export function useExportsHistory(enabled: boolean, query?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: reportsKeys.exports(query),
    queryFn: () => listExports(query),
    enabled,
  });
}

export function useGenerateExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { reportKey: ReportKey; format: ExportFormat; filters?: Record<string, unknown> }) =>
      downloadReportExport(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reportsKeys.exports() });
    },
  });
}
