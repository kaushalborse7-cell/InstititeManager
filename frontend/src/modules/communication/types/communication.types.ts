export type MessageType =
  | 'absence'
  | 'result'
  | 'fee_due'
  | 'receipt'
  | 'ptm'
  | 'ptm_reminder'
  | 'notice'
  | 'homework'
  | 'exam_reminder'
  | 'individual';

export type ManualDispatchStatus =
  | 'SCHEDULED'
  | 'READY'
  | 'LINK_GENERATED'
  | 'MANUALLY_SENT'
  | 'CANCELLED'
  | 'FAILED'
  | 'SUPPRESSED'
  | 'SKIPPED';

export type NoticeStatus = 'draft' | 'published' | 'archived';
export type NoticeAudienceType = 'batch' | 'all_active';
export type TemplateStatus = 'draft' | 'approved' | 'disabled';
export type PtmEventStatus = 'scheduled' | 'completed' | 'cancelled';
export type PtmBookingStatus = 'confirmed' | 'cancelled' | 'completed';

export interface CommunicationMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

export interface CommunicationEnvelope<T> {
  data: T;
  meta: CommunicationMeta;
}

export interface QueueSummary {
  total: number;
  scheduled: number;
  ready: number;
  linkGenerated: number;
  manuallySent: number;
  cancelled: number;
  failed: number;
  suppressed: number;
  skipped: number;
}

export interface CommunicationSummary {
  mode: 'manual_whatsapp_click_to_chat';
  automatedOutboundEnabled: boolean;
  manualWhatsAppEnabled: boolean;
  providerNotice: string;
  queue: QueueSummary;
  notices: {
    draft: number;
    published: number;
    archived: number;
  };
  ptm: {
    upcomingEvents: number;
    confirmedBookings: number;
  };
  templates: {
    total: number;
    approved: number;
    draft: number;
    disabled: number;
  };
  unreadInboxCount: number;
}

export interface ManualDispatchRecord {
  id: number;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  guardianId: number | null;
  guardianName: string | null;
  messageType: MessageType;
  renderedMessage: string;
  recipientMasked: string | null;
  eligibilityStatus: string;
  dispatchStatus: ManualDispatchStatus;
  deliveryStatus: null;
  scheduledAt: string | null;
  linkGeneratedAt: string | null;
  linkGenerationCount: number;
  confirmedSentAt: string | null;
  failureReason: string | null;
  cancellationReason: string | null;
  skipReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppLinkResponse {
  messageId: number;
  dispatchStatus: ManualDispatchStatus;
  deliveryStatus: null;
  deliveryNote: string;
  recipientName: string | null;
  recipientMasked: string;
  whatsappUrl: string;
  messageLength: number;
  encodedLength: number;
  exceedsRecommendedLength: boolean;
  generatedAt: string;
}

export interface NoticeSummaryItem {
  id: number;
  authorId: number;
  authorName: string;
  title: string;
  body: string;
  status: NoticeStatus;
  audienceType: NoticeAudienceType;
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string | null;
  batchIds: number[];
  batchNames: string[];
}

export interface NoticeProgress {
  noticeId: number;
  status: NoticeStatus;
  totalRecipients: number;
  eligibleRecipients: number;
  ineligibleRecipients: number;
  ready: number;
  scheduled: number;
  linkGenerated: number;
  manuallySent: number;
  skipped: number;
  failed: number;
  cancelled: number;
  suppressed: number;
  pendingCount: number;
  completionPercent: number;
}

export interface NotificationTemplateDto {
  id: number;
  code: string;
  category: string;
  title: string | null;
  language: string;
  body: string;
  status: TemplateStatus;
  updatedAt: string | null;
  allowedVariables: string[];
}

export interface PtmEventDto {
  id: number;
  batchId: number;
  batchName: string;
  title: string;
  eventDate: string;
  location: string | null;
  instructions: string | null;
  status: PtmEventStatus;
  slotDurationMinutes: number;
  totalSlots: number;
  bookedSlots: number;
  availableSlots: number;
}

export interface PtmSlotDto {
  id: number;
  ptmId: number;
  teacherId: number;
  teacherName: string;
  startsAt: string;
  endsAt: string;
  isBooked: boolean;
  bookingId: number | null;
  bookingStatus: PtmBookingStatus | null;
}

export interface PtmBookingDto {
  id: number;
  slotId: number;
  ptmId: number;
  ptmTitle: string;
  eventDate: string;
  startsAt: string;
  endsAt: string;
  teacherId: number;
  teacherName: string;
  batchId: number;
  batchName: string;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  guardianId: number;
  guardianName: string;
  recipientMasked: string | null;
  status: PtmBookingStatus;
}

export interface InAppNotificationDto {
  id: number;
  userId: number;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  isRead: boolean;
}

export interface SourceAttendanceAlertDto {
  eventId: number;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  sourceId: number;
  sourceVersion: number;
  dueAt: string;
  eventStatus: string;
  manualDispatchId: number | null;
  manualDispatchStatus: ManualDispatchStatus | null;
  attendanceStatus: string | null;
  attendanceDate: string | null;
  subjectName: string | null;
  recipientMasked: string | null;
  eligibilityStatus: string;
}

export interface SourceResultNotificationDto {
  eventId: number;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  examTitle: string;
  subjectName: string;
  dueAt: string;
  eventStatus: string;
  manualDispatchId: number | null;
  manualDispatchStatus: ManualDispatchStatus | null;
  recipientMasked: string | null;
  eligibilityStatus: string;
}

export interface FeeReminderSourceDto {
  installmentId: number;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  dueDate: string;
  outstandingPaise: number;
  installmentStatus: string;
  manualDispatchId: number | null;
  manualDispatchStatus: ManualDispatchStatus | null;
  recipientMasked: string | null;
  eligibilityStatus: string;
}

export interface CommunicationHistoryItem {
  id: number;
  recordSource: 'manual_dispatch' | 'provider_event';
  messageType: string;
  studentName: string;
  batchName: string;
  recipientMasked: string | null;
  manualStatus: string | null;
  providerDeliveryStatus: string | null;
  updatedAt: string;
}
