import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryClient';
import {
  getBatchAttendanceTrends,
  getBatchOverview,
  getBatchScoreAnalysis,
  getBatchStudents,
  getBatchSubjects,
  getMyPerformance,
  getStudentAttendanceTrends,
  getStudentComparisons,
  getStudentOverview,
  getStudentScoreAnalysis,
  getStudentSubjects,
  listPerformanceBatches,
  listPerformanceStudents,
} from '../services/performance.service';
import type {
  AttendanceMode,
  AttendanceTrendPeriod,
  ListBatchesQuery,
  ListStudentsQuery,
  PerformanceFilterQuery,
} from '../types/performance.types';

const perfKeys = {
  all: queryKeys.module('performance').all,
  me: (q?: PerformanceFilterQuery) => [...perfKeys.all, 'me', q ?? {}] as const,
  students: (q?: ListStudentsQuery) => [...perfKeys.all, 'students', q ?? {}] as const,
  studentOverview: (id: number | null, q?: PerformanceFilterQuery) =>
    [...perfKeys.all, 'student-overview', id, q ?? {}] as const,
  studentSubjects: (id: number | null, q?: PerformanceFilterQuery) =>
    [...perfKeys.all, 'student-subjects', id, q ?? {}] as const,
  studentComparisons: (id: number | null, q?: PerformanceFilterQuery) =>
    [...perfKeys.all, 'student-comparisons', id, q ?? {}] as const,
  studentTrends: (id: number | null, q?: object) =>
    [...perfKeys.all, 'student-trends', id, q ?? {}] as const,
  studentScore: (id: number | null, q?: PerformanceFilterQuery) =>
    [...perfKeys.all, 'student-score', id, q ?? {}] as const,
  batches: (q?: ListBatchesQuery) => [...perfKeys.all, 'batches', q ?? {}] as const,
  batchOverview: (id: number | null, q?: PerformanceFilterQuery) =>
    [...perfKeys.all, 'batch-overview', id, q ?? {}] as const,
  batchStudents: (id: number | null, q?: object) =>
    [...perfKeys.all, 'batch-students', id, q ?? {}] as const,
  batchSubjects: (id: number | null, q?: PerformanceFilterQuery) =>
    [...perfKeys.all, 'batch-subjects', id, q ?? {}] as const,
  batchTrends: (id: number | null, q?: object) =>
    [...perfKeys.all, 'batch-trends', id, q ?? {}] as const,
  batchScore: (id: number | null, q?: PerformanceFilterQuery) =>
    [...perfKeys.all, 'batch-score', id, q ?? {}] as const,
};

export function useMyPerformance(enabled: boolean, query?: PerformanceFilterQuery) {
  return useQuery({
    queryKey: perfKeys.me(query),
    queryFn: () => getMyPerformance(query),
    enabled,
  });
}

export function usePerformanceStudents(enabled: boolean, query?: ListStudentsQuery) {
  return useQuery({
    queryKey: perfKeys.students(query),
    queryFn: () => listPerformanceStudents(query),
    enabled,
  });
}

export function useStudentOverview(
  studentId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery,
) {
  return useQuery({
    queryKey: perfKeys.studentOverview(studentId, query),
    queryFn: () => getStudentOverview(studentId!, query),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentSubjects(
  studentId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery,
) {
  return useQuery({
    queryKey: perfKeys.studentSubjects(studentId, query),
    queryFn: () => getStudentSubjects(studentId!, query),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentComparisons(
  studentId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery,
) {
  return useQuery({
    queryKey: perfKeys.studentComparisons(studentId, query),
    queryFn: () => getStudentComparisons(studentId!, query),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentAttendanceTrends(
  studentId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery & { period?: AttendanceTrendPeriod; attendanceMode?: AttendanceMode },
) {
  return useQuery({
    queryKey: perfKeys.studentTrends(studentId, query),
    queryFn: () => getStudentAttendanceTrends(studentId!, query),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentScoreAnalysis(
  studentId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery,
) {
  return useQuery({
    queryKey: perfKeys.studentScore(studentId, query),
    queryFn: () => getStudentScoreAnalysis(studentId!, query),
    enabled: enabled && studentId !== null,
  });
}

export function usePerformanceBatches(enabled: boolean, query?: ListBatchesQuery) {
  return useQuery({
    queryKey: perfKeys.batches(query),
    queryFn: () => listPerformanceBatches(query),
    enabled,
  });
}

export function useBatchOverview(
  batchId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery,
) {
  return useQuery({
    queryKey: perfKeys.batchOverview(batchId, query),
    queryFn: () => getBatchOverview(batchId!, query),
    enabled: enabled && batchId !== null,
  });
}

export function useBatchStudents(
  batchId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery & { page?: number; limit?: number; search?: string },
) {
  return useQuery({
    queryKey: perfKeys.batchStudents(batchId, query),
    queryFn: () => getBatchStudents(batchId!, query),
    enabled: enabled && batchId !== null,
  });
}

export function useBatchSubjects(
  batchId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery,
) {
  return useQuery({
    queryKey: perfKeys.batchSubjects(batchId, query),
    queryFn: () => getBatchSubjects(batchId!, query),
    enabled: enabled && batchId !== null,
  });
}

export function useBatchAttendanceTrends(
  batchId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery & { period?: AttendanceTrendPeriod; attendanceMode?: AttendanceMode },
) {
  return useQuery({
    queryKey: perfKeys.batchTrends(batchId, query),
    queryFn: () => getBatchAttendanceTrends(batchId!, query),
    enabled: enabled && batchId !== null,
  });
}

export function useBatchScoreAnalysis(
  batchId: number | null,
  enabled: boolean,
  query?: PerformanceFilterQuery,
) {
  return useQuery({
    queryKey: perfKeys.batchScore(batchId, query),
    queryFn: () => getBatchScoreAnalysis(batchId!, query),
    enabled: enabled && batchId !== null,
  });
}
