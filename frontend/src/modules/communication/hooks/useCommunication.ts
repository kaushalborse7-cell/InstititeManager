import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryClient';
import {
  archiveNotice,
  cancelManualMessage,
  completePtmBooking,
  confirmManualSent,
  createFeeReminders,
  createManualMessage,
  createNotice,
  createPtmEvent,
  createReminder,
  createTemplate,
  failManualMessage,
  generatePtmSlots,
  generateWhatsAppLink,
  getCommunicationSummary,
  getNoticeProgress,
  listAttendanceAlerts,
  listFeeReminders,
  listHistory,
  listInbox,
  listNotices,
  listPtmBookings,
  listPtmEvents,
  listPtmSlots,
  listQueue,
  listReminders,
  listResultNotifications,
  listTemplates,
  markAllInboxRead,
  markInboxRead,
  publishNotice,
  retryManualMessage,
  skipManualMessage,
  updateRecipientPhone,
  updateTemplate,
} from '../services/communication.service';
import type {
  ManualDispatchStatus,
  MessageType,
  NoticeAudienceType,
  NoticeStatus,
  TemplateStatus,
} from '../types/communication.types';

const commKeys = {
  all: queryKeys.module('communication').all,
  summary: () => [...commKeys.all, 'summary'] as const,
  queue: (q?: object) => [...commKeys.all, 'queue', q ?? {}] as const,
  notices: (q?: object) => [...commKeys.all, 'notices', q ?? {}] as const,
  noticeProgress: (id: number | null) => [...commKeys.all, 'notice-progress', id] as const,
  attendanceAlerts: (q?: object) => [...commKeys.all, 'attendance-alerts', q ?? {}] as const,
  resultNotifications: (q?: object) => [...commKeys.all, 'result-notifications', q ?? {}] as const,
  feeReminders: (q?: object) => [...commKeys.all, 'fee-reminders', q ?? {}] as const,
  templates: (q?: object) => [...commKeys.all, 'templates', q ?? {}] as const,
  ptm: (q?: object) => [...commKeys.all, 'ptm', q ?? {}] as const,
  ptmSlots: (id: number | null) => [...commKeys.all, 'ptm-slots', id] as const,
  ptmBookings: (id: number | null) => [...commKeys.all, 'ptm-bookings', id] as const,
  reminders: (q?: object) => [...commKeys.all, 'reminders', q ?? {}] as const,
  history: (q?: object) => [...commKeys.all, 'history', q ?? {}] as const,
  inbox: (q?: object) => [...commKeys.all, 'inbox', q ?? {}] as const,
};

export function useCommunicationSummary(enabled: boolean) {
  return useQuery({
    queryKey: commKeys.summary(),
    queryFn: getCommunicationSummary,
    enabled,
  });
}

export function useCommunicationQueue(
  enabled: boolean,
  query?: {
    status?: ManualDispatchStatus;
    messageType?: MessageType;
    search?: string;
    page?: number;
    limit?: number;
  },
) {
  return useQuery({
    queryKey: commKeys.queue(query),
    queryFn: () => listQueue(query),
    enabled,
  });
}

export function useCreateManualMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createManualMessage,
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useGenerateWhatsAppLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: number) => generateWhatsAppLink(messageId),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useUpdateRecipientPhone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      messageId,
      phone,
      guardianName,
    }: {
      messageId: number;
      phone: string;
      guardianName?: string;
    }) => updateRecipientPhone(messageId, { phone, guardianName }),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useConfirmManualSent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, note }: { messageId: number; note?: string }) =>
      confirmManualSent(messageId, note),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useSkipManualMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, reason }: { messageId: number; reason: string }) =>
      skipManualMessage(messageId, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useFailManualMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, reason }: { messageId: number; reason: string }) =>
      failManualMessage(messageId, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useRetryManualMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: number) => retryManualMessage(messageId),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useCancelManualMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, reason }: { messageId: number; reason: string }) =>
      cancelManualMessage(messageId, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

// Notices
export function useNotices(
  enabled: boolean,
  query?: { status?: NoticeStatus; search?: string; page?: number; limit?: number },
) {
  return useQuery({
    queryKey: commKeys.notices(query),
    queryFn: () => listNotices(query),
    enabled,
  });
}

export function useNoticeProgress(noticeId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: commKeys.noticeProgress(noticeId),
    queryFn: () => getNoticeProgress(noticeId!),
    enabled: enabled && noticeId !== null,
  });
}

export function useCreateNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      title: string;
      body: string;
      audienceType: NoticeAudienceType;
      batchIds?: number[];
    }) => createNotice(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function usePublishNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ noticeId }: { noticeId: number }) =>
      publishNotice(noticeId, { createManualQueue: true, deduplicateSiblings: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useArchiveNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (noticeId: number) => archiveNotice(noticeId),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

// Source Alerts & Fee Reminders
export function useAttendanceAlerts(enabled: boolean, query?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: commKeys.attendanceAlerts(query),
    queryFn: () => listAttendanceAlerts(query),
    enabled,
  });
}

export function useResultNotifications(enabled: boolean, query?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: commKeys.resultNotifications(query),
    queryFn: () => listResultNotifications(query),
    enabled,
  });
}

export function useFeeReminders(
  enabled: boolean,
  query?: { installmentStatus?: 'overdue' | 'upcoming' | 'partial'; page?: number; limit?: number },
) {
  return useQuery({
    queryKey: commKeys.feeReminders(query),
    queryFn: () => listFeeReminders(query),
    enabled,
  });
}

export function useCreateFeeReminders() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createFeeReminders,
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

// Templates
export function useTemplates(
  enabled: boolean,
  query?: { status?: TemplateStatus; page?: number; limit?: number },
) {
  return useQuery({
    queryKey: commKeys.templates(query),
    queryFn: () => listTemplates(query),
    enabled,
  });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createTemplate,
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useUpdateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      templateId,
      payload,
    }: {
      templateId: number;
      payload: { title?: string | null; body?: string; status?: TemplateStatus };
    }) => updateTemplate(templateId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

// PTM
export function usePtmEvents(enabled: boolean, query?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: commKeys.ptm(query),
    queryFn: () => listPtmEvents(query),
    enabled,
  });
}

export function usePtmSlots(ptmId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: commKeys.ptmSlots(ptmId),
    queryFn: () => listPtmSlots(ptmId!),
    enabled: enabled && ptmId !== null,
  });
}

export function usePtmBookings(ptmId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: commKeys.ptmBookings(ptmId),
    queryFn: () => listPtmBookings(ptmId!),
    enabled: enabled && ptmId !== null,
  });
}

export function useCreatePtmEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPtmEvent,
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useGeneratePtmSlots() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      ptmId,
      payload,
    }: {
      ptmId: number;
      payload: {
        teacherId: number;
        startTime: string;
        endTime: string;
        slotDurationMinutes?: number;
        breakMinutes?: number;
      };
    }) => generatePtmSlots(ptmId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useCompletePtmBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: number) => completePtmBooking(bookingId),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

// Reminders
export function useReminders(enabled: boolean, query?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: commKeys.reminders(query),
    queryFn: () => listReminders(query),
    enabled,
  });
}

export function useCreateReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createReminder,
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

// History & Inbox
export function useCommunicationHistory(
  enabled: boolean,
  query?: { recordSource?: 'all' | 'manual_dispatch' | 'provider_event'; page?: number; limit?: number },
) {
  return useQuery({
    queryKey: commKeys.history(query),
    queryFn: () => listHistory(query),
    enabled,
  });
}

export function useCommunicationInbox(
  enabled: boolean,
  query?: { unreadOnly?: 'true' | 'false'; page?: number; limit?: number },
) {
  return useQuery({
    queryKey: commKeys.inbox(query),
    queryFn: () => listInbox(query),
    enabled,
  });
}

export function useMarkInboxRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => markInboxRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}

export function useMarkAllInboxRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: markAllInboxRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.all }),
  });
}
