// Domain types and DTOs for Module 11 — Communication Management (Manual WhatsApp Click-to-Chat).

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

export type RecipientEligibilityStatus =
  | 'eligible'
  | 'missing_guardian'
  | 'missing_phone'
  | 'invalid_phone'
  | 'missing_consent'
  | 'unverified_phone'
  | 'suppressed'
  | 'stale_source';

export type NoticeStatus = 'draft' | 'published' | 'archived';
export type NoticeAudienceType = 'batch' | 'all_active';
export type TemplateStatus = 'draft' | 'approved' | 'disabled';
export type PtmEventStatus = 'scheduled' | 'completed' | 'cancelled';
export type PtmBookingStatus = 'confirmed' | 'cancelled' | 'completed';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface PhoneNormalizationResult {
  valid: boolean;
  normalized: string | null;
  masked: string | null;
  reason: string | null;
}

export interface WhatsAppLinkResult {
  url: string;
  recipientMasked: string;
  messageLength: number;
  encodedLength: number;
  maxRecommendedLength: number;
  exceedsRecommendedLength: boolean;
}

export interface CommunicationSettings {
  countryCode: string;
  absenceDelayMinutes: number;
  resultReleaseDelayMinutes: number;
  resultIncludeMarks: boolean;
  outboundEnabled: boolean;
  manualWhatsAppEnabled: boolean;
  feeReminderEnabled: boolean;
  ptmReminderMinutesBefore: number;
}

export interface GuardianRecipientInfo {
  enrollmentId: number;
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  guardianId: number | null;
  guardianName: string | null;
  relationship: string | null;
  phone: string | null;
  verifiedAt: string | null;
  whatsappOptIn: boolean;
}

export interface RecipientEligibilityCheck {
  eligible: boolean;
  status: RecipientEligibilityStatus;
  reason: string | null;
  guardianId: number | null;
  guardianName: string | null;
  recipientMasked: string | null;
  normalizedPhone: string | null;
}

export interface ManualDispatchRecord {
  id: number;
  eventId: number | null;
  noticeId: number | null;
  ptmBookingId: number | null;
  enrollmentId: number;
  guardianId: number | null;
  templateId: number | null;
  messageType: MessageType;
  language: string;
  sourceType: string;
  sourceId: number;
  sourceVersion: number;
  renderedMessage: string;
  recipientMasked: string | null;
  eligibilityStatus: RecipientEligibilityStatus;
  dispatchStatus: ManualDispatchStatus;
  /** Always null for manual dispatches — manual sends are NOT provider-verified delivery acknowledgements. */
  deliveryStatus: null;
  scheduledAt: string | null;
  linkGeneratedAt: string | null;
  linkGeneratedBy: number | null;
  linkGenerationCount: number;
  confirmedSentAt: string | null;
  confirmedSentBy: number | null;
  failureReason: string | null;
  cancellationReason: string | null;
  skipReason: string | null;
  claimedBy: number | null;
  claimedAt: string | null;
  createdBy: number | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  // Joined display fields
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  guardianName: string | null;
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
  byType: Record<string, number>;
}

export interface CommunicationSummary {
  mode: 'manual_whatsapp_click_to_chat';
  automatedOutboundEnabled: boolean;
  manualWhatsAppEnabled: boolean;
  providerNotice: string;
  queue: QueueSummary;
  providerEvents: {
    suppressed: number;
    pending: number;
    processed: number;
    cancelled: number;
    failed: number;
  };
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
  providerDeliveryStatus: string | null;
  manualDispatchId: number | null;
  manualDispatchStatus: ManualDispatchStatus | null;
  attendanceStatus: string | null;
  attendanceDate: string | null;
  subjectName: string | null;
  isStandaloneDaily: boolean;
  recipientMasked: string | null;
  eligibilityStatus: RecipientEligibilityStatus;
}

export interface SourceResultNotificationDto {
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
  providerDeliveryStatus: string | null;
  manualDispatchId: number | null;
  manualDispatchStatus: ManualDispatchStatus | null;
  examTitle: string | null;
  subjectName: string | null;
  publicationStatus: string | null;
  releaseAt: string | null;
  recipientMasked: string | null;
  eligibilityStatus: RecipientEligibilityStatus;
}

export interface FeeReminderCandidateDto {
  installmentId: number;
  studentFeePlanId: number;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  sequence: number;
  dueDate: string;
  amountPaise: number;
  paidPaise: number;
  outstandingPaise: number;
  installmentStatus: string;
  guardianId: number | null;
  guardianName: string | null;
  recipientMasked: string | null;
  eligibilityStatus: RecipientEligibilityStatus;
  latestManualDispatchId: number | null;
  latestManualDispatchStatus: ManualDispatchStatus | null;
}

export interface UnifiedHistoryItemDto {
  recordSource: 'manual_dispatch' | 'provider_event';
  id: number;
  eventId: number | null;
  messageType: string;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  batchId: number;
  batchName: string;
  sourceType: string;
  sourceId: number;
  sourceVersion: number;
  recipientMasked: string | null;
  /** Manual dispatch status when recordSource === 'manual_dispatch'. */
  manualStatus: ManualDispatchStatus | null;
  /** Provider delivery status when recordSource === 'provider_event'; always null for manual sends. */
  providerDeliveryStatus: string | null;
  eventStatus: string | null;
  scheduledAt: string | null;
  linkGeneratedAt: string | null;
  confirmedSentAt: string | null;
  messagePreview: string | null;
  updatedAt: string;
}

export interface SourceEvaluationResult {
  valid: boolean;
  shouldCancel: boolean;
  reason: string | null;
}
