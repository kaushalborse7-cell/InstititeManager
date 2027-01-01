import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import type {
  CommunicationEnvelope,
  CommunicationHistoryItem,
  CommunicationSummary,
  FeeReminderSourceDto,
  InAppNotificationDto,
  ManualDispatchRecord,
  ManualDispatchStatus,
  MessageType,
  NoticeAudienceType,
  NoticeProgress,
  NoticeStatus,
  NoticeSummaryItem,
  NotificationTemplateDto,
  PtmBookingDto,
  PtmEventDto,
  PtmSlotDto,
  SourceAttendanceAlertDto,
  SourceResultNotificationDto,
  TemplateStatus,
  WhatsAppLinkResponse,
} from '../types/communication.types';

const BASE = '/api/v1/communication';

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

export async function getCommunicationSummary(): Promise<CommunicationEnvelope<CommunicationSummary>> {
  const res = await apiClient.get(`${BASE}/summary`, getRequestConfig());
  return res.data as CommunicationEnvelope<CommunicationSummary>;
}

export async function listQueue(query?: {
  status?: ManualDispatchStatus;
  messageType?: MessageType;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<ManualDispatchRecord[]>> {
  const res = await apiClient.get(`${BASE}/queue`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<ManualDispatchRecord[]>;
}

export async function createManualMessage(payload: {
  enrollmentId: number;
  messageType?: MessageType;
  sourceType?: string;
  sourceId?: number;
  sourceVersion?: number;
  messageBody?: string;
  scheduledAt?: string;
}): Promise<CommunicationEnvelope<{ dispatch: ManualDispatchRecord; deduplicated: boolean }>> {
  const res = await apiClient.post(`${BASE}/messages`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<{ dispatch: ManualDispatchRecord; deduplicated: boolean }>;
}

export async function previewManualMessage(
  messageId: number,
  messageBody?: string,
): Promise<CommunicationEnvelope<{ renderedMessage: string; recipientMasked: string | null }>> {
  const res = await apiClient.post(
    `${BASE}/messages/${messageId}/preview`,
    messageBody ? { messageBody } : {},
    getRequestConfig(),
  );
  return res.data as CommunicationEnvelope<{ renderedMessage: string; recipientMasked: string | null }>;
}

export async function generateWhatsAppLink(
  messageId: number,
): Promise<CommunicationEnvelope<WhatsAppLinkResponse>> {
  const res = await apiClient.post(`${BASE}/messages/${messageId}/whatsapp-link`, {}, getRequestConfig());
  return res.data as CommunicationEnvelope<WhatsAppLinkResponse>;
}

export async function updateRecipientPhone(
  messageId: number,
  payload: { phone: string; guardianName?: string },
): Promise<CommunicationEnvelope<ManualDispatchRecord>> {
  const res = await apiClient.post(
    `${BASE}/messages/${messageId}/recipient-phone`,
    payload,
    getRequestConfig(),
  );
  return res.data as CommunicationEnvelope<ManualDispatchRecord>;
}

export async function confirmManualSent(
  messageId: number,
  note?: string,
): Promise<CommunicationEnvelope<ManualDispatchRecord>> {
  const res = await apiClient.post(
    `${BASE}/messages/${messageId}/confirm-sent`,
    note ? { note } : {},
    getRequestConfig(),
  );
  return res.data as CommunicationEnvelope<ManualDispatchRecord>;
}

export async function skipManualMessage(
  messageId: number,
  reason: string,
): Promise<CommunicationEnvelope<ManualDispatchRecord>> {
  const res = await apiClient.post(`${BASE}/messages/${messageId}/skip`, { reason }, getRequestConfig());
  return res.data as CommunicationEnvelope<ManualDispatchRecord>;
}

export async function failManualMessage(
  messageId: number,
  reason: string,
): Promise<CommunicationEnvelope<ManualDispatchRecord>> {
  const res = await apiClient.post(`${BASE}/messages/${messageId}/fail`, { reason }, getRequestConfig());
  return res.data as CommunicationEnvelope<ManualDispatchRecord>;
}

export async function retryManualMessage(
  messageId: number,
): Promise<CommunicationEnvelope<ManualDispatchRecord>> {
  const res = await apiClient.post(`${BASE}/messages/${messageId}/retry`, {}, getRequestConfig());
  return res.data as CommunicationEnvelope<ManualDispatchRecord>;
}

export async function cancelManualMessage(
  messageId: number,
  reason: string,
): Promise<CommunicationEnvelope<ManualDispatchRecord>> {
  const res = await apiClient.post(`${BASE}/messages/${messageId}/cancel`, { reason }, getRequestConfig());
  return res.data as CommunicationEnvelope<ManualDispatchRecord>;
}

// Notices
export async function listNotices(query?: {
  status?: NoticeStatus;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<NoticeSummaryItem[]>> {
  const res = await apiClient.get(`${BASE}/notices`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<NoticeSummaryItem[]>;
}

export async function createNotice(payload: {
  title: string;
  body: string;
  audienceType: NoticeAudienceType;
  batchIds?: number[];
}): Promise<CommunicationEnvelope<NoticeSummaryItem>> {
  const res = await apiClient.post(`${BASE}/notices`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<NoticeSummaryItem>;
}

export async function publishNotice(
  noticeId: number,
  payload?: { createManualQueue?: boolean; deduplicateSiblings?: boolean },
): Promise<CommunicationEnvelope<Record<string, unknown>>> {
  const res = await apiClient.post(`${BASE}/notices/${noticeId}/publish`, payload ?? {}, getRequestConfig());
  return res.data as CommunicationEnvelope<Record<string, unknown>>;
}

export async function archiveNotice(noticeId: number): Promise<CommunicationEnvelope<NoticeSummaryItem>> {
  const res = await apiClient.post(`${BASE}/notices/${noticeId}/archive`, {}, getRequestConfig());
  return res.data as CommunicationEnvelope<NoticeSummaryItem>;
}

export async function getNoticeProgress(noticeId: number): Promise<CommunicationEnvelope<NoticeProgress>> {
  const res = await apiClient.get(`${BASE}/notices/${noticeId}/progress`, getRequestConfig());
  return res.data as CommunicationEnvelope<NoticeProgress>;
}

// Source Views & Fee Reminders
export async function listAttendanceAlerts(query?: {
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<SourceAttendanceAlertDto[]>> {
  const res = await apiClient.get(`${BASE}/attendance-alerts`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<SourceAttendanceAlertDto[]>;
}

export async function listResultNotifications(query?: {
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<SourceResultNotificationDto[]>> {
  const res = await apiClient.get(`${BASE}/result-notifications`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<SourceResultNotificationDto[]>;
}

export async function listFeeReminders(query?: {
  installmentStatus?: 'overdue' | 'upcoming' | 'partial';
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<FeeReminderSourceDto[]>> {
  const res = await apiClient.get(`${BASE}/fee-reminders`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<FeeReminderSourceDto[]>;
}

export async function createFeeReminders(payload: {
  installmentIds?: number[];
  batchId?: number;
}): Promise<CommunicationEnvelope<Record<string, unknown>>> {
  const res = await apiClient.post(`${BASE}/fee-reminders`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<Record<string, unknown>>;
}

// Templates
export async function listTemplates(query?: {
  status?: TemplateStatus;
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<NotificationTemplateDto[]>> {
  const res = await apiClient.get(`${BASE}/templates`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<NotificationTemplateDto[]>;
}

export async function createTemplate(payload: {
  code: string;
  category: MessageType;
  title?: string;
  language?: string;
  body: string;
  status?: TemplateStatus;
}): Promise<CommunicationEnvelope<NotificationTemplateDto>> {
  const res = await apiClient.post(`${BASE}/templates`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<NotificationTemplateDto>;
}

export async function updateTemplate(
  templateId: number,
  payload: { title?: string | null; body?: string; status?: TemplateStatus },
): Promise<CommunicationEnvelope<NotificationTemplateDto>> {
  const res = await apiClient.put(`${BASE}/templates/${templateId}`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<NotificationTemplateDto>;
}

// PTM
export async function listPtmEvents(query?: {
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<PtmEventDto[]>> {
  const res = await apiClient.get(`${BASE}/ptm`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<PtmEventDto[]>;
}

export async function createPtmEvent(payload: {
  batchId: number;
  title: string;
  eventDate: string;
  location?: string;
  instructions?: string;
  slotDurationMinutes?: number;
}): Promise<CommunicationEnvelope<PtmEventDto>> {
  const res = await apiClient.post(`${BASE}/ptm`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<PtmEventDto>;
}

export async function listPtmSlots(ptmId: number): Promise<CommunicationEnvelope<PtmSlotDto[]>> {
  const res = await apiClient.get(`${BASE}/ptm/${ptmId}/slots`, getRequestConfig());
  return res.data as CommunicationEnvelope<PtmSlotDto[]>;
}

export async function generatePtmSlots(
  ptmId: number,
  payload: {
    teacherId: number;
    startTime: string;
    endTime: string;
    slotDurationMinutes?: number;
    breakMinutes?: number;
  },
): Promise<CommunicationEnvelope<Record<string, unknown>>> {
  const res = await apiClient.post(`${BASE}/ptm/${ptmId}/generate-slots`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<Record<string, unknown>>;
}

export async function listPtmBookings(ptmId: number): Promise<CommunicationEnvelope<PtmBookingDto[]>> {
  const res = await apiClient.get(`${BASE}/ptm/${ptmId}/bookings`, getRequestConfig());
  return res.data as CommunicationEnvelope<PtmBookingDto[]>;
}

export async function completePtmBooking(bookingId: number): Promise<CommunicationEnvelope<PtmBookingDto>> {
  const res = await apiClient.post(`${BASE}/ptm/bookings/${bookingId}/complete`, {}, getRequestConfig());
  return res.data as CommunicationEnvelope<PtmBookingDto>;
}

// Reminders
export async function listReminders(query?: {
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<ManualDispatchRecord[]>> {
  const res = await apiClient.get(`${BASE}/reminders`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<ManualDispatchRecord[]>;
}

export async function createReminder(payload: {
  messageType: 'fee_due' | 'ptm_reminder' | 'homework' | 'exam_reminder' | 'individual';
  enrollmentId: number;
  scheduledAt: string;
  messageBody?: string;
}): Promise<CommunicationEnvelope<ManualDispatchRecord>> {
  const res = await apiClient.post(`${BASE}/reminders`, payload, getRequestConfig());
  return res.data as CommunicationEnvelope<ManualDispatchRecord>;
}

// History & Inbox
export async function listHistory(query?: {
  recordSource?: 'all' | 'manual_dispatch' | 'provider_event';
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<CommunicationHistoryItem[]>> {
  const res = await apiClient.get(`${BASE}/history`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<CommunicationHistoryItem[]>;
}

export async function listInbox(query?: {
  unreadOnly?: 'true' | 'false';
  page?: number;
  limit?: number;
}): Promise<CommunicationEnvelope<InAppNotificationDto[]>> {
  const res = await apiClient.get(`${BASE}/inbox`, {
    ...getRequestConfig(),
    params: stripEmpty(query),
  });
  return res.data as CommunicationEnvelope<InAppNotificationDto[]>;
}

export async function markInboxRead(notificationId: number): Promise<CommunicationEnvelope<InAppNotificationDto>> {
  const res = await apiClient.patch(`${BASE}/inbox/${notificationId}/read`, {}, getRequestConfig());
  return res.data as CommunicationEnvelope<InAppNotificationDto>;
}

export async function markAllInboxRead(): Promise<CommunicationEnvelope<{ updated: number }>> {
  const res = await apiClient.patch(`${BASE}/inbox/read-all`, {}, getRequestConfig());
  return res.data as CommunicationEnvelope<{ updated: number }>;
}
