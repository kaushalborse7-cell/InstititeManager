import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryClient';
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
  listStudentAcademicYearOptions,
  listStudents,
  transferStudentBatch,
  updateStudentGuardian,
  updateStudentLogin,
  updateStudentProfile,
  updateStudentStatus,
  withdrawStudent,
} from '../services/students.service';
import type {
  AssignStudentBatchPayload,
  GuardianPayload,
  StudentHistoryQuery,
  StudentListQuery,
  StudentDocumentPayload,
  TransferStudentBatchPayload,
  UpdateStudentLoginPayload,
  UpdateStudentProfilePayload,
  UpdateStudentStatusPayload,
  WithdrawStudentPayload,
} from '../types/students.types';

export const studentsKeys = {
  all: queryKeys.module('students').all,
  list: (query?: StudentListQuery) => [...studentsKeys.all, 'list', query ?? {}] as const,
  own: () => [...studentsKeys.all, 'own'] as const,
  detail: (studentId: number | null) => [...studentsKeys.all, 'detail', studentId] as const,
  academics: (studentId: number | null) => [...studentsKeys.all, 'academics', studentId] as const,
  guardians: (studentId: number | null) => [...studentsKeys.all, 'guardians', studentId] as const,
  documents: (studentId: number | null) => [...studentsKeys.all, 'documents', studentId] as const,
  login: (studentId: number | null) => [...studentsKeys.all, 'login', studentId] as const,
  history: (studentId: number | null, query?: StudentHistoryQuery) =>
    [...studentsKeys.all, 'history', studentId, query ?? {}] as const,
  batches: () => [...studentsKeys.all, 'batch-options'] as const,
};

export function useStudents(query: StudentListQuery, enabled = true) {
  return useQuery({
    queryKey: studentsKeys.list(query),
    queryFn: () => listStudents(query),
    enabled,
  });
}

export function useOwnStudentProfile(enabled = true) {
  return useQuery({
    queryKey: studentsKeys.own(),
    queryFn: getOwnStudentProfile,
    enabled,
  });
}

export function useStudent(studentId: number | null, enabled = true) {
  return useQuery({
    queryKey: studentsKeys.detail(studentId),
    queryFn: () => getStudent(studentId as number),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentAcademics(studentId: number | null, enabled = true) {
  return useQuery({
    queryKey: studentsKeys.academics(studentId),
    queryFn: () => getStudentAcademics(studentId as number),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentGuardians(studentId: number | null, enabled = true) {
  return useQuery({
    queryKey: studentsKeys.guardians(studentId),
    queryFn: () => getStudentGuardians(studentId as number),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentDocuments(studentId: number | null, enabled = true) {
  return useQuery({
    queryKey: studentsKeys.documents(studentId),
    queryFn: () => getStudentDocuments(studentId as number),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentLogin(studentId: number | null, enabled = true) {
  return useQuery({
    queryKey: studentsKeys.login(studentId),
    queryFn: () => getStudentLogin(studentId as number),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentHistory(
  studentId: number | null,
  query?: StudentHistoryQuery,
  enabled = true,
) {
  return useQuery({
    queryKey: studentsKeys.history(studentId, query),
    queryFn: () => getStudentHistory(studentId as number, query),
    enabled: enabled && studentId !== null,
  });
}

export function useStudentBatchOptions(enabled = true) {
  return useQuery({
    queryKey: studentsKeys.batches(),
    queryFn: listStudentBatchOptions,
    enabled,
  });
}

export function useStudentAcademicYearOptions(enabled = true) {
  return useQuery({
    queryKey: [...studentsKeys.all, 'academic-year-options'],
    queryFn: listStudentAcademicYearOptions,
    enabled,
  });
}

function useStudentsMutation<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentsKeys.all });
    },
  });
}

export function useUpdateStudentProfile() {
  return useStudentsMutation(
    ({ studentId, payload }: { studentId: number; payload: UpdateStudentProfilePayload }) =>
      updateStudentProfile(studentId, payload),
  );
}

export function useUpdateStudentLogin() {
  return useStudentsMutation(
    ({ studentId, payload }: { studentId: number; payload: UpdateStudentLoginPayload }) =>
      updateStudentLogin(studentId, payload),
  );
}

export function useUpdateStudentStatus() {
  return useStudentsMutation(
    ({ studentId, payload }: { studentId: number; payload: UpdateStudentStatusPayload }) =>
      updateStudentStatus(studentId, payload),
  );
}

export function useAddStudentGuardian() {
  return useStudentsMutation(
    ({ studentId, payload }: { studentId: number; payload: GuardianPayload }) =>
      addStudentGuardian(studentId, payload),
  );
}

export function useUpdateStudentGuardian() {
  return useStudentsMutation(
    ({
      studentId,
      guardianId,
      payload,
    }: {
      studentId: number;
      guardianId: number;
      payload: Partial<GuardianPayload>;
    }) => updateStudentGuardian(studentId, guardianId, payload),
  );
}

export function useAddStudentDocument() {
  return useStudentsMutation(
    ({ studentId, payload }: { studentId: number; payload: StudentDocumentPayload }) =>
      addStudentDocument(studentId, payload),
  );
}

export function useDeleteStudentDocument() {
  return useStudentsMutation(
    ({ documentId, reason }: { documentId: number; reason?: string }) =>
      deleteStudentDocument(documentId, reason),
  );
}

export function useAssignStudentBatch() {
  return useStudentsMutation(
    ({ studentId, payload }: { studentId: number; payload: AssignStudentBatchPayload }) =>
      assignStudentBatch(studentId, payload),
  );
}

export function useTransferStudentBatch() {
  return useStudentsMutation(
    ({
      studentId,
      enrollmentId,
      payload,
    }: {
      studentId: number;
      enrollmentId: number;
      payload: TransferStudentBatchPayload;
    }) => transferStudentBatch(studentId, enrollmentId, payload),
  );
}

export function useWithdrawStudent() {
  return useStudentsMutation(
    ({ studentId, payload }: { studentId: number; payload: WithdrawStudentPayload }) =>
      withdrawStudent(studentId, payload),
  );
}
