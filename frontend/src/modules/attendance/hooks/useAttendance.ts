import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryClient';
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
import type {
  CorrectRecordPayload,
  CreateLeavePayload,
  CreateSessionPayload,
  DecideLeavePayload,
  FinalizeSessionPayload,
  LateEntryPayload,
  LateSummaryQuery,
  ListAlertsQuery,
  ListLeavesQuery,
  ListSessionsQuery,
  RegisterQuery,
  SaveDraftPayload,
  UpdateRulesPayload,
} from '../types/attendance.types';

const attendanceKeys = {
  all: queryKeys.module('attendance').all,
  health: () => [...attendanceKeys.all, 'health'] as const,
  sessions: (query?: ListSessionsQuery) => [...attendanceKeys.all, 'sessions', query ?? {}] as const,
  roster: (sessionId: number | null) => [...attendanceKeys.all, 'roster', sessionId] as const,
  register: (query?: RegisterQuery) => [...attendanceKeys.all, 'register', query ?? {}] as const,
  leaves: (query?: ListLeavesQuery) => [...attendanceKeys.all, 'leaves', query ?? {}] as const,
  lateSummary: (query?: LateSummaryQuery) =>
    [...attendanceKeys.all, 'late-summary', query ?? {}] as const,
  alerts: (query?: ListAlertsQuery) => [...attendanceKeys.all, 'alerts', query ?? {}] as const,
  rules: (branchId?: number) => [...attendanceKeys.all, 'rules', branchId ?? null] as const,
};

// 01. Health
export function useAttendanceHealth(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.health(),
    queryFn: checkHealth,
    enabled,
    retry: 0,
    staleTime: 1000 * 30,
  });
}

// 02. Sessions
export function useAttendanceSessions(query: ListSessionsQuery, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.sessions(query),
    queryFn: () => listSessions(query),
    enabled,
  });
}

// 03. Roster
export function useSessionRoster(sessionId: number | null, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.roster(sessionId),
    queryFn: () => getSessionRoster(sessionId as number),
    enabled: enabled && sessionId !== null,
  });
}

// 04. Create session
export function useCreateSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSessionPayload) => createSession(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'sessions'] });
    },
  });
}

// 05. Save draft
export function useSaveDraft(sessionId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SaveDraftPayload) => saveDraft(sessionId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.roster(sessionId) });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'sessions'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'register'] });
    },
  });
}

// 06. Finalize session
export function useFinalizeSession(sessionId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload?: FinalizeSessionPayload) => finalizeSession(sessionId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.roster(sessionId) });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'sessions'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'register'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'alerts'] });
    },
  });
}

// 07. Register
export function useAttendanceRegister(query: RegisterQuery, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.register(query),
    queryFn: () => getRegister(query),
    enabled,
  });
}

// 08. Correct record
export function useCorrectRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ recordId, payload }: { recordId: number; payload: CorrectRecordPayload }) =>
      correctRecord(recordId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'register'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'late-summary'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'alerts'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'roster'] });
    },
  });
}

// 09. Leaves
export function useAttendanceLeaves(query: ListLeavesQuery, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.leaves(query),
    queryFn: () => listLeaves(query),
    enabled,
  });
}

// 10. Create leave
export function useCreateLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateLeavePayload) => createLeave(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'leaves'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'roster'] });
    },
  });
}

// 11. Decide leave
export function useDecideLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ leaveId, payload }: { leaveId: number; payload: DecideLeavePayload }) =>
      decideLeave(leaveId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'leaves'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'roster'] });
    },
  });
}

// 12. Record late entry
export function useRecordLateEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ recordId, payload }: { recordId: number; payload: LateEntryPayload }) =>
      recordLateEntry(recordId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'register'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'late-summary'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'alerts'] });
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'roster'] });
    },
  });
}

// 13. Late summary
export function useLateSummary(query: LateSummaryQuery, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.lateSummary(query),
    queryFn: () => getLateSummary(query),
    enabled,
  });
}

// 14. Alerts
export function useAttendanceAlerts(query: ListAlertsQuery, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.alerts(query),
    queryFn: () => listAlerts(query),
    enabled,
  });
}

// 15. Retry alert
export function useRetryAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: number) => retryAlert(eventId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'alerts'] });
    },
  });
}

// 16. Get rules
export function useAttendanceRules(branchId?: number, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.rules(branchId),
    queryFn: () => getRules(branchId),
    enabled,
  });
}

// 17. Update rules
export function useUpdateAttendanceRules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateRulesPayload) => updateRules(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...attendanceKeys.all, 'rules'] });
    },
  });
}
