// Business logic, RBAC, consent validation, source revalidation, and manual WhatsApp orchestration
// for Module 11 — Communication Management.

import { AppError, getKolkataDateString, nowUtcIso, requireRole, type AuthContext } from '../../core';
import { CommunicationRepository } from './repository';
import {
  canTransitionManualStatus,
  computeSlotWindows,
  evaluateAbsenceSource,
  evaluateFeeReminderSource,
  evaluatePtmBookingSource,
  evaluateResultSource,
  formatUtcIsoAsKolkataTime,
  isDueNow,
} from './scheduler';
import {
  DEFAULT_TEMPLATES,
  formatAbsenceLectureLine,
  formatInrFromPaise,
  formatResultLine,
  renderTemplate,
  validateTemplatePlaceholders,
} from './templates';
import type {
  CommunicationSummary,
  GuardianRecipientInfo,
  ManualDispatchRecord,
  ManualDispatchStatus,
  MessageType,
  NoticeAudienceType,
  NoticeProgress,
  NoticeStatus,
  NotificationTemplateDto,
  PtmBookingStatus,
  PtmEventStatus,
  RecipientEligibilityCheck,
  TemplateStatus,
} from './types';
import {
  buildWhatsAppClickToChatUrl,
  isValidWhatsAppClickToChatUrl,
  normalizeMessageText,
  normalizePhoneNumber,
} from './whatsapp';

export class CommunicationService {
  private readonly repo: CommunicationRepository;

  constructor(db: D1Database) {
    this.repo = new CommunicationRepository(db);
  }

  // -------------------------------------------------------------------------
  // Scope & Consent Helpers
  // -------------------------------------------------------------------------

  private async resolveAllowedBatchIds(auth: AuthContext): Promise<number[] | null> {
    if (auth.role === 'ADMIN') return null;
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return [];
      return this.repo.getTeacherBatchIds(auth.teacherId);
    }
    if (!auth.studentId) return [];
    return this.repo.getStudentBatchIds(auth.studentId);
  }

  private assertBatchAllowed(allowedBatchIds: number[] | null, batchId: number): void {
    if (allowedBatchIds !== null && !allowedBatchIds.includes(batchId)) {
      throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not authorized for this batch');
    }
  }

  private evaluateGuardianEligibility(
    info: GuardianRecipientInfo,
    countryCode: string,
  ): RecipientEligibilityCheck {
    if (!info.guardianId) {
      return {
        eligible: false,
        status: 'missing_guardian',
        reason: 'No primary guardian is linked to this student',
        guardianId: null,
        guardianName: null,
        recipientMasked: null,
        normalizedPhone: null,
      };
    }
    if (!info.phone || !info.phone.trim()) {
      return {
        eligible: false,
        status: 'missing_phone',
        reason: 'Primary guardian has no phone number on file',
        guardianId: info.guardianId,
        guardianName: info.guardianName,
        recipientMasked: null,
        normalizedPhone: null,
      };
    }
    const phone = normalizePhoneNumber(info.phone, countryCode);
    if (!phone.valid || !phone.normalized) {
      return {
        eligible: false,
        status: 'invalid_phone',
        reason: phone.reason ?? 'Primary guardian phone number is invalid',
        guardianId: info.guardianId,
        guardianName: info.guardianName,
        recipientMasked: phone.masked,
        normalizedPhone: null,
      };
    }
    if (!info.whatsappOptIn) {
      return {
        eligible: false,
        status: 'missing_consent',
        reason: 'Primary guardian has not opted in to WhatsApp notifications (no silent fallback to secondary guardians)',
        guardianId: info.guardianId,
        guardianName: info.guardianName,
        recipientMasked: phone.masked,
        normalizedPhone: null,
      };
    }
    if (!info.verifiedAt) {
      return {
        eligible: false,
        status: 'unverified_phone',
        reason: 'Primary guardian phone number is not yet verified',
        guardianId: info.guardianId,
        guardianName: info.guardianName,
        recipientMasked: phone.masked,
        normalizedPhone: null,
      };
    }
    return {
      eligible: true,
      status: 'eligible',
      reason: null,
      guardianId: info.guardianId,
      guardianName: info.guardianName,
      recipientMasked: phone.masked,
      normalizedPhone: phone.normalized,
    };
  }

  private async resolveTemplateBody(
    messageType: MessageType,
    language: string,
    templateId?: number,
  ): Promise<{ id: number | null; body: string }> {
    if (templateId) {
      const tpl = await this.repo.getTemplateById(templateId);
      if (!tpl) throw new AppError(404, 'TEMPLATE_NOT_FOUND', `Template ${templateId} not found`);
      if (tpl.status === 'disabled') {
        throw new AppError(409, 'TEMPLATE_DISABLED', 'Selected template is disabled');
      }
      return { id: tpl.id, body: tpl.body };
    }
    const approved = await this.repo.getApprovedTemplate(messageType, language);
    if (approved) return { id: approved.id, body: approved.body };
    return { id: null, body: DEFAULT_TEMPLATES[messageType] };
  }

  private async revalidateDispatchSource(
    dispatch: ManualDispatchRecord,
    settings: { resultIncludeMarks: boolean },
    instituteName: string,
  ): Promise<{ valid: boolean; shouldCancel: boolean; reason: string | null; refreshedMessage?: string }> {
    const refNow = nowUtcIso();
    if (dispatch.sourceType === 'attendance_records') {
      const src = await this.repo.getAttendanceSourceDetails(dispatch.sourceId);
      const evalRes = evaluateAbsenceSource({
        recordExists: Boolean(src),
        recordStatus: src?.status ?? null,
        recordVersion: src?.version ?? null,
        sessionStatus: src?.session_status ?? null,
        expectedSourceVersion: dispatch.sourceVersion,
        hasApprovedLeave: Boolean(src?.has_approved_leave),
      });
      if (!evalRes.valid) return evalRes;
      if (src) {
        const isDaily = src.lecture_id === null;
        const attendanceDate = src.daily_date ?? (src.lecture_starts_at ? src.lecture_starts_at.slice(0, 10) : '');
        const lectureTime = isDaily ? '' : formatUtcIsoAsKolkataTime(src.lecture_starts_at);
        const lectureLine = formatAbsenceLectureLine(isDaily, src.subject_name, lectureTime);
        const rendered = renderTemplate('absence', DEFAULT_TEMPLATES.absence, {
          institute_name: instituteName,
          guardian_name: dispatch.guardianName ?? 'Parent/Guardian',
          student_name: dispatch.studentName,
          batch_name: dispatch.batchName,
          attendance_date: attendanceDate,
          lecture_line: lectureLine,
          subject_name: src.subject_name ?? '',
          lecture_time: lectureTime,
        });
        return { valid: true, shouldCancel: false, reason: null, refreshedMessage: rendered.rendered ?? undefined };
      }
      return { valid: true, shouldCancel: false, reason: null };
    }

    if (dispatch.sourceType === 'exam_subjects' && dispatch.messageType === 'result') {
      const { pub, mark } = await this.repo.getResultSourceDetails(dispatch.sourceId, dispatch.enrollmentId);
      const evalRes = evaluateResultSource({
        publicationExists: Boolean(pub),
        publicationStatus: pub?.status ?? null,
        latestVersion: pub?.version ?? null,
        expectedSourceVersion: dispatch.sourceVersion,
        releaseAt: pub?.release_at ?? null,
        referenceIso: refNow,
      });
      if (!evalRes.valid) return evalRes;
      if (pub) {
        const pct =
          mark?.status === 'scored' && mark.marks !== null && pub.max_marks > 0
            ? Math.round((mark.marks / pub.max_marks) * 1000) / 10
            : null;
        const outcome =
          mark?.status === 'scored' && mark.marks !== null
            ? mark.marks >= pub.pass_marks
              ? 'pass'
              : 'fail'
            : mark?.status ?? null;
        const resultLine = formatResultLine(
          settings.resultIncludeMarks,
          mark?.status ?? null,
          mark?.marks ?? null,
          pub.max_marks,
          pct,
          outcome,
        );
        const rendered = renderTemplate('result', DEFAULT_TEMPLATES.result, {
          institute_name: instituteName,
          guardian_name: dispatch.guardianName ?? 'Parent/Guardian',
          student_name: dispatch.studentName,
          batch_name: dispatch.batchName,
          exam_title: pub.exam_title,
          subject_name: pub.subject_name,
          result_line: resultLine,
          marks_obtained: settings.resultIncludeMarks ? (mark?.marks ?? '') : '',
          max_marks: settings.resultIncludeMarks ? pub.max_marks : '',
          percentage: settings.resultIncludeMarks ? (pct ?? '') : '',
          outcome: settings.resultIncludeMarks ? (outcome ?? '') : '',
        });
        return { valid: true, shouldCancel: false, reason: null, refreshedMessage: rendered.rendered ?? undefined };
      }
      return { valid: true, shouldCancel: false, reason: null };
    }

    if (dispatch.sourceType === 'fee_installments' && dispatch.messageType === 'fee_due') {
      const fee = await this.repo.getFeeInstallmentDetails(dispatch.sourceId);
      const evalRes = evaluateFeeReminderSource({
        installmentExists: Boolean(fee),
        feePlanStatus: fee?.fee_plan_status ?? null,
        outstandingPaise: fee?.outstanding_paise ?? 0,
      });
      return evalRes;
    }

    if (dispatch.ptmBookingId) {
      const booking = await this.repo.getPtmBookingById(dispatch.ptmBookingId);
      const event = booking ? await this.repo.getPtmEventById(booking.ptmId) : null;
      return evaluatePtmBookingSource({
        bookingExists: Boolean(booking),
        bookingStatus: booking?.status ?? null,
        eventStatus: event?.status ?? null,
      });
    }

    return { valid: true, shouldCancel: false, reason: null };
  }

  // -------------------------------------------------------------------------
  // Overview & Queue
  // -------------------------------------------------------------------------

  async getSummary(auth: AuthContext): Promise<CommunicationSummary> {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    const [settings, queue, providerEvents, notices, ptm, templates, unreadInboxCount] =
      await Promise.all([
        this.repo.getSettings(),
        this.repo.getQueueSummary(allowedBatchIds),
        this.repo.getProviderEventCounts(allowedBatchIds),
        this.repo.getNoticeStatusCounts(),
        this.repo.getUpcomingPtmStats(allowedBatchIds, getKolkataDateString()),
        this.repo.getTemplateStatusCounts(),
        this.repo.countUnreadInbox(auth.userId),
      ]);

    return {
      mode: 'manual_whatsapp_click_to_chat',
      automatedOutboundEnabled: settings.outboundEnabled,
      manualWhatsAppEnabled: settings.manualWhatsAppEnabled,
      providerNotice:
        'Manual WhatsApp Click-to-Chat mode is active. Staff click Open WhatsApp and manually press Send; provider delivery/read receipts are unavailable.',
      queue,
      providerEvents,
      notices,
      ptm,
      templates,
      unreadInboxCount,
    };
  }

  async listQueue(
    auth: AuthContext,
    query: {
      page: number;
      limit: number;
      status?: ManualDispatchStatus;
      messageType?: MessageType;
      batchId?: number;
      enrollmentId?: number;
      noticeId?: number;
      dueOnly?: 'true' | 'false';
      search?: string;
    },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    if (query.batchId) this.assertBatchAllowed(allowedBatchIds, query.batchId);
    return this.repo.listQueue(
      {
        allowedBatchIds,
        status: query.status,
        messageType: query.messageType,
        batchId: query.batchId,
        enrollmentId: query.enrollmentId,
        noticeId: query.noticeId,
        dueOnly: query.dueOnly === 'true',
        search: query.search,
      },
      { page: query.page, limit: query.limit },
    );
  }

  async getQueueSummary(auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    return this.repo.getQueueSummary(allowedBatchIds);
  }

  // -------------------------------------------------------------------------
  // Manual WhatsApp Dispatch Lifecycle
  // -------------------------------------------------------------------------

  async createManualMessage(
    auth: AuthContext,
    input: {
      enrollmentId: number;
      messageType: MessageType;
      sourceType?: string;
      sourceId?: number;
      sourceVersion?: number;
      templateId?: number;
      language: string;
      messageBody?: string;
      scheduledAt?: string;
    },
  ): Promise<{ dispatch: ManualDispatchRecord; eligibility: RecipientEligibilityCheck; deduplicated: boolean }> {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (auth.role === 'TEACHER' && (input.messageType === 'fee_due' || input.messageType === 'receipt')) {
      throw new AppError(403, 'FORBIDDEN_FINANCE', 'Teachers cannot prepare fee or receipt messages');
    }

    const recipient = await this.repo.getPrimaryGuardianForEnrollment(input.enrollmentId);
    if (!recipient) {
      throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${input.enrollmentId} not found`);
    }
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    this.assertBatchAllowed(allowedBatchIds, recipient.batchId);

    const settings = await this.repo.getSettings();
    const eligibility = this.evaluateGuardianEligibility(recipient, settings.countryCode);
    const instituteName = await this.repo.getInstituteNameForBatch(recipient.batchId);

    const sourceType = input.sourceType ?? 'manual';
    const sourceId = input.sourceId ?? input.enrollmentId;
    const sourceVersion = input.sourceVersion ?? 1;

    // Deduplicate identical message for same source/version/enrollment
    const existing = await this.repo.findExistingManualDispatch(
      input.messageType,
      sourceType,
      sourceId,
      sourceVersion,
      input.enrollmentId,
    );
    if (existing) {
      return { dispatch: existing, eligibility, deduplicated: true };
    }

    let renderedMessage = '';
    let usedTemplateId: number | null = input.templateId ?? null;

    if (input.messageBody && input.messageBody.trim()) {
      const tpl = await this.resolveTemplateBody(input.messageType, input.language, input.templateId);
      if (input.templateId) {
        usedTemplateId = tpl.id;
        const rendered = renderTemplate(input.messageType, tpl.body, {
          institute_name: instituteName,
          guardian_name: recipient.guardianName ?? 'Parent/Guardian',
          student_name: recipient.studentName,
          batch_name: recipient.batchName,
          message_body: normalizeMessageText(input.messageBody),
        });
        if (!rendered.valid || !rendered.rendered) {
          throw new AppError(400, 'TEMPLATE_RENDER_ERROR', rendered.error ?? 'Failed to render template');
        }
        renderedMessage = rendered.rendered;
      } else {
        renderedMessage = normalizeMessageText(input.messageBody);
      }
    } else if (input.messageType === 'individual') {
      throw new AppError(400, 'MESSAGE_BODY_REQUIRED', 'messageBody is required for individual messages');
    } else {
      throw new AppError(
        400,
        'MESSAGE_BODY_REQUIRED',
        'Provide messageBody or use the source-specific endpoint (e.g. POST /fee-reminders or POST /notices/:id/publish)',
      );
    }

    const isFuture = input.scheduledAt ? !isDueNow(input.scheduledAt, nowUtcIso()) : false;
    const dispatchStatus: ManualDispatchStatus = !eligibility.eligible
      ? 'SUPPRESSED'
      : isFuture
        ? 'SCHEDULED'
        : 'READY';

    const id = await this.repo.insertManualDispatch({
      eventId: null,
      noticeId: null,
      ptmBookingId: null,
      enrollmentId: recipient.enrollmentId,
      guardianId: eligibility.guardianId,
      templateId: usedTemplateId,
      messageType: input.messageType,
      language: input.language,
      sourceType,
      sourceId,
      sourceVersion,
      renderedMessage,
      recipientMasked: eligibility.recipientMasked,
      eligibilityStatus: eligibility.status,
      dispatchStatus,
      scheduledAt: input.scheduledAt ?? null,
      createdBy: auth.userId,
    });

    await this.repo.writeAuditLog(
      auth.userId,
      'manual_whatsapp_dispatches',
      id,
      'CREATED',
      eligibility.eligible ? null : eligibility.reason,
    );

    const dispatch = await this.repo.getManualDispatchById(id);
    if (!dispatch) throw new AppError(500, 'INTERNAL_ERROR', 'Failed to reload created dispatch');
    return { dispatch, eligibility, deduplicated: false };
  }

  async getManualMessage(auth: AuthContext, messageId: number) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const dispatch = await this.repo.getManualDispatchById(messageId);
    if (!dispatch) throw new AppError(404, 'DISPATCH_NOT_FOUND', `Manual message ${messageId} not found`);
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    this.assertBatchAllowed(allowedBatchIds, dispatch.batchId);
    if (auth.role === 'TEACHER' && (dispatch.messageType === 'fee_due' || dispatch.messageType === 'receipt')) {
      throw new AppError(403, 'FORBIDDEN_FINANCE', 'Teachers cannot access fee messages');
    }
    return dispatch;
  }

  async previewManualMessage(auth: AuthContext, messageId: number, overrideBody?: string) {
    const dispatch = await this.getManualMessage(auth, messageId);
    const recipient = await this.repo.getPrimaryGuardianForEnrollment(dispatch.enrollmentId);
    if (!recipient) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');
    const settings = await this.repo.getSettings();
    const eligibility = this.evaluateGuardianEligibility(recipient, settings.countryCode);
    const message = normalizeMessageText(overrideBody ?? dispatch.renderedMessage);
    const instituteName = await this.repo.getInstituteNameForBatch(dispatch.batchId);
    const sourceCheck = await this.revalidateDispatchSource(dispatch, settings, instituteName);

    return {
      messageId: dispatch.id,
      messageType: dispatch.messageType,
      dispatchStatus: dispatch.dispatchStatus,
      deliveryStatus: null,
      studentName: dispatch.studentName,
      batchName: dispatch.batchName,
      guardianName: eligibility.guardianName,
      recipientMasked: eligibility.recipientMasked,
      eligibilityStatus: eligibility.status,
      eligible: eligibility.eligible,
      eligibilityReason: eligibility.reason,
      sourceValid: sourceCheck.valid,
      sourceReason: sourceCheck.reason,
      messageBody: sourceCheck.refreshedMessage && !overrideBody ? sourceCheck.refreshedMessage : message,
      characterCount: message.length,
    };
  }

  async generateWhatsAppLink(auth: AuthContext, messageId: number) {
    const dispatch = await this.getManualMessage(auth, messageId);
    if (dispatch.dispatchStatus === 'CANCELLED' || dispatch.dispatchStatus === 'MANUALLY_SENT') {
      throw new AppError(
        409,
        'INVALID_DISPATCH_STATUS',
        `Cannot generate WhatsApp link when dispatch status is ${dispatch.dispatchStatus}`,
      );
    }

    const settings = await this.repo.getSettings();
    if (!settings.manualWhatsAppEnabled) {
      throw new AppError(403, 'MANUAL_WHATSAPP_DISABLED', 'Manual WhatsApp Click-to-Chat is disabled in institute settings');
    }

    const recipient = await this.repo.getPrimaryGuardianForEnrollment(dispatch.enrollmentId);
    if (!recipient) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');
    const eligibility = this.evaluateGuardianEligibility(recipient, settings.countryCode);
    if (!eligibility.eligible || !eligibility.normalizedPhone || !eligibility.recipientMasked) {
      throw new AppError(422, 'RECIPIENT_NOT_ELIGIBLE', eligibility.reason ?? 'Primary guardian is not eligible for WhatsApp', {
        eligibilityStatus: eligibility.status,
      });
    }

    const instituteName = await this.repo.getInstituteNameForBatch(dispatch.batchId);
    const sourceCheck = await this.revalidateDispatchSource(dispatch, settings, instituteName);
    if (!sourceCheck.valid) {
      if (sourceCheck.shouldCancel) {
        await this.repo.updateDispatchStatus(dispatch.id, 'CANCELLED', ['SCHEDULED', 'READY', 'LINK_GENERATED'], {
          cancellationReason: sourceCheck.reason,
        });
        await this.repo.writeAuditLog(auth.userId, 'manual_whatsapp_dispatches', dispatch.id, 'AUTO_CANCELLED_STALE', sourceCheck.reason);
      }
      throw new AppError(409, 'STALE_SOURCE', sourceCheck.reason ?? 'Source record is no longer eligible');
    }

    const finalMessage = sourceCheck.refreshedMessage ?? dispatch.renderedMessage;
    const link = buildWhatsAppClickToChatUrl(eligibility.normalizedPhone, finalMessage);
    if (!isValidWhatsAppClickToChatUrl(link.url)) {
      throw new AppError(500, 'INVALID_WA_URL', 'Generated WhatsApp URL failed validation');
    }

    const updated = await this.repo.recordLinkGenerated(
      dispatch.id,
      auth.userId,
      finalMessage,
      eligibility.recipientMasked,
    );
    if (!updated) {
      throw new AppError(409, 'CONCURRENT_STATE_CHANGE', 'Dispatch status changed; refresh and try again');
    }

    // Never log raw phone or generated wa.me URL in audit logs!
    await this.repo.writeAuditLog(auth.userId, 'manual_whatsapp_dispatches', dispatch.id, 'LINK_GENERATED', null);

    return {
      messageId: dispatch.id,
      dispatchStatus: 'LINK_GENERATED' as ManualDispatchStatus,
      deliveryStatus: null,
      deliveryNote:
        'Link generation only prepares the WhatsApp chat. Staff must press Send inside WhatsApp and then confirm manually.',
      recipientName: eligibility.guardianName,
      recipientMasked: link.recipientMasked,
      whatsappUrl: link.url,
      messageLength: link.messageLength,
      encodedLength: link.encodedLength,
      exceedsRecommendedLength: link.exceedsRecommendedLength,
      generatedAt: nowUtcIso(),
    };
  }

  async updateRecipientPhone(
    auth: AuthContext,
    messageId: number,
    input: { phone: string; guardianName?: string },
  ) {
    const dispatch = await this.getManualMessage(auth, messageId);
    if (dispatch.dispatchStatus === 'CANCELLED' || dispatch.dispatchStatus === 'MANUALLY_SENT') {
      throw new AppError(
        409,
        'INVALID_DISPATCH_STATUS',
        `Cannot update recipient phone when dispatch status is ${dispatch.dispatchStatus}`,
      );
    }

    const settings = await this.repo.getSettings();
    const norm = normalizePhoneNumber(input.phone, settings.countryCode);
    if (!norm.valid || !norm.normalized || !norm.masked) {
      throw new AppError(400, 'INVALID_PHONE', norm.reason ?? 'Invalid WhatsApp phone number');
    }

    const recipient = await this.repo.getPrimaryGuardianForEnrollment(dispatch.enrollmentId);
    if (!recipient) {
      throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');
    }

    const storedPhone = `+${norm.normalized}`;
    const guardianId = await this.repo.upsertPrimaryGuardianWhatsAppPhone({
      studentId: recipient.studentId,
      guardianId: recipient.guardianId,
      phone: storedPhone,
      guardianName: input.guardianName,
    });

    await this.repo.markDispatchEligibleWithGuardian(dispatch.id, guardianId, norm.masked);
    await this.repo.writeAuditLog(
      auth.userId,
      'manual_whatsapp_dispatches',
      dispatch.id,
      'GUARDIAN_WHATSAPP_UPDATED',
      `Updated primary guardian WhatsApp eligibility (${norm.masked})`,
    );

    const updated = await this.repo.getManualDispatchById(dispatch.id);
    if (!updated) throw new AppError(500, 'INTERNAL_ERROR', 'Failed to reload updated dispatch');
    return updated;
  }

  async confirmManualSent(auth: AuthContext, messageId: number, expectedVersion?: number, note?: string) {
    const dispatch = await this.getManualMessage(auth, messageId);
    if (dispatch.dispatchStatus === 'MANUALLY_SENT') {
      return { dispatch, idempotent: true, deliveryStatus: null };
    }
    if (!canTransitionManualStatus(dispatch.dispatchStatus, 'MANUALLY_SENT')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot mark dispatch as MANUALLY_SENT from ${dispatch.dispatchStatus}`,
      );
    }

    const ok = await this.repo.confirmManualSent(dispatch.id, auth.userId, expectedVersion);
    if (!ok) {
      throw new AppError(409, 'CONFLICT', 'Dispatch was already updated or version mismatch');
    }

    await this.repo.writeAuditLog(auth.userId, 'manual_whatsapp_dispatches', dispatch.id, 'MANUALLY_SENT', note ?? null);
    const updated = await this.repo.getManualDispatchById(dispatch.id);
    return {
      dispatch: updated,
      idempotent: false,
      deliveryStatus: null,
      deliveryNote: 'Recorded as manually sent by staff. This is NOT a verified provider delivery receipt.',
    };
  }

  async skipManualMessage(auth: AuthContext, messageId: number, reason: string) {
    const dispatch = await this.getManualMessage(auth, messageId);
    if (!canTransitionManualStatus(dispatch.dispatchStatus, 'SKIPPED')) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Cannot skip dispatch from ${dispatch.dispatchStatus}`);
    }
    await this.repo.updateDispatchStatus(dispatch.id, 'SKIPPED', ['SCHEDULED', 'READY', 'LINK_GENERATED'], {
      skipReason: reason,
    });
    await this.repo.writeAuditLog(auth.userId, 'manual_whatsapp_dispatches', dispatch.id, 'SKIPPED', reason);
    return this.repo.getManualDispatchById(dispatch.id);
  }

  async failManualMessage(auth: AuthContext, messageId: number, reason: string) {
    const dispatch = await this.getManualMessage(auth, messageId);
    if (!canTransitionManualStatus(dispatch.dispatchStatus, 'FAILED')) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Cannot mark dispatch failed from ${dispatch.dispatchStatus}`);
    }
    await this.repo.updateDispatchStatus(dispatch.id, 'FAILED', ['SCHEDULED', 'READY', 'LINK_GENERATED'], {
      failureReason: reason,
    });
    await this.repo.writeAuditLog(auth.userId, 'manual_whatsapp_dispatches', dispatch.id, 'FAILED', reason);
    return this.repo.getManualDispatchById(dispatch.id);
  }

  async retryManualMessage(auth: AuthContext, messageId: number) {
    const dispatch = await this.getManualMessage(auth, messageId);
    if (!canTransitionManualStatus(dispatch.dispatchStatus, 'READY')) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Cannot retry dispatch from ${dispatch.dispatchStatus}`);
    }
    const settings = await this.repo.getSettings();
    const instituteName = await this.repo.getInstituteNameForBatch(dispatch.batchId);
    const sourceCheck = await this.revalidateDispatchSource(dispatch, settings, instituteName);
    if (!sourceCheck.valid) {
      throw new AppError(409, 'STALE_SOURCE', sourceCheck.reason ?? 'Source is no longer valid for retry');
    }
    await this.repo.updateDispatchStatus(dispatch.id, 'READY', ['FAILED', 'SKIPPED'], {
      failureReason: null,
      skipReason: null,
      renderedMessage: sourceCheck.refreshedMessage ?? dispatch.renderedMessage,
    });
    await this.repo.writeAuditLog(auth.userId, 'manual_whatsapp_dispatches', dispatch.id, 'RETRIED', null);
    return this.repo.getManualDispatchById(dispatch.id);
  }

  async cancelManualMessage(auth: AuthContext, messageId: number, reason: string) {
    const dispatch = await this.getManualMessage(auth, messageId);
    if (!canTransitionManualStatus(dispatch.dispatchStatus, 'CANCELLED')) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Cannot cancel dispatch from ${dispatch.dispatchStatus}`);
    }
    await this.repo.updateDispatchStatus(
      dispatch.id,
      'CANCELLED',
      ['SCHEDULED', 'READY', 'LINK_GENERATED', 'FAILED', 'SKIPPED'],
      { cancellationReason: reason },
    );
    await this.repo.writeAuditLog(auth.userId, 'manual_whatsapp_dispatches', dispatch.id, 'CANCELLED', reason);
    return this.repo.getManualDispatchById(dispatch.id);
  }

  // -------------------------------------------------------------------------
  // Source Views (Attendance Alerts, Result Notifications, Fee Reminders)
  // -------------------------------------------------------------------------

  async listAttendanceAlerts(
    auth: AuthContext,
    query: {
      page: number;
      limit: number;
      batchId?: number;
      enrollmentId?: number;
      eventStatus?: string;
      dateFrom?: string;
      dateTo?: string;
    },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    if (query.batchId) this.assertBatchAllowed(allowedBatchIds, query.batchId);
    return this.repo.listAttendanceAlerts({ ...query, allowedBatchIds }, { page: query.page, limit: query.limit });
  }

  async listResultNotifications(
    auth: AuthContext,
    query: {
      page: number;
      limit: number;
      batchId?: number;
      examId?: number;
      enrollmentId?: number;
      eventStatus?: string;
    },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    if (query.batchId) this.assertBatchAllowed(allowedBatchIds, query.batchId);
    return this.repo.listResultNotifications({ ...query, allowedBatchIds }, { page: query.page, limit: query.limit });
  }

  async listFeeReminders(
    auth: AuthContext,
    query: {
      page: number;
      limit: number;
      batchId?: number;
      enrollmentId?: number;
      installmentStatus?: string;
      dueBefore?: string;
    },
  ) {
    requireRole(auth, 'ADMIN');
    return this.repo.listFeeReminderCandidates(query, { page: query.page, limit: query.limit });
  }

  async createFeeReminders(
    auth: AuthContext,
    input: {
      installmentIds?: number[];
      batchId?: number;
      dueBefore?: string;
      scheduledAt?: string;
      templateId?: number;
    },
  ) {
    requireRole(auth, 'ADMIN');
    const settings = await this.repo.getSettings();
    const candidates = await this.repo.listFeeReminderCandidates(
      {
        installmentIds: input.installmentIds,
        batchId: input.batchId,
        dueBefore: input.dueBefore,
      },
      { page: 1, limit: 100 },
    );

    const tpl = await this.resolveTemplateBody('fee_due', 'en', input.templateId);
    const isFuture = input.scheduledAt ? !isDueNow(input.scheduledAt, nowUtcIso()) : false;
    const summary = { created: 0, skippedDuplicates: 0, suppressedIneligible: 0, dispatchIds: [] as number[] };

    for (const c of candidates.items) {
      const existing = await this.repo.findExistingManualDispatch(
        'fee_due',
        'fee_installments',
        c.installmentId,
        1,
        c.enrollmentId,
      );
      if (existing) {
        summary.skippedDuplicates += 1;
        continue;
      }
      const recipient = await this.repo.getPrimaryGuardianForEnrollment(c.enrollmentId);
      if (!recipient) continue;
      const eligibility = this.evaluateGuardianEligibility(recipient, settings.countryCode);
      const feeDetails = await this.repo.getFeeInstallmentDetails(c.installmentId);
      if (!feeDetails || feeDetails.outstanding_paise <= 0 || feeDetails.fee_plan_status !== 'active') continue;

      const instituteName = await this.repo.getInstituteNameForBatch(c.batchId);
      const rendered = renderTemplate('fee_due', tpl.body, {
        institute_name: instituteName,
        guardian_name: recipient.guardianName ?? 'Parent/Guardian',
        student_name: recipient.studentName,
        batch_name: recipient.batchName,
        installment_number: feeDetails.sequence,
        due_date: feeDetails.due_date,
        amount_due: formatInrFromPaise(feeDetails.outstanding_paise),
        outstanding_total: formatInrFromPaise(feeDetails.total_outstanding_paise),
      });
      if (!rendered.valid || !rendered.rendered) {
        throw new AppError(400, 'TEMPLATE_RENDER_ERROR', rendered.error ?? 'Failed to render fee reminder template');
      }

      const dispatchStatus: ManualDispatchStatus = !eligibility.eligible
        ? 'SUPPRESSED'
        : isFuture
          ? 'SCHEDULED'
          : 'READY';
      if (!eligibility.eligible) summary.suppressedIneligible += 1;

      const id = await this.repo.insertManualDispatch({
        eventId: null,
        noticeId: null,
        ptmBookingId: null,
        enrollmentId: c.enrollmentId,
        guardianId: eligibility.guardianId,
        templateId: tpl.id,
        messageType: 'fee_due',
        language: 'en',
        sourceType: 'fee_installments',
        sourceId: c.installmentId,
        sourceVersion: 1,
        renderedMessage: rendered.rendered,
        recipientMasked: eligibility.recipientMasked,
        eligibilityStatus: eligibility.status,
        dispatchStatus,
        scheduledAt: input.scheduledAt ?? null,
        createdBy: auth.userId,
      });
      summary.created += 1;
      summary.dispatchIds.push(id);
    }

    return summary;
  }

  // -------------------------------------------------------------------------
  // Notices & Batch Broadcast Queue
  // -------------------------------------------------------------------------

  async listNotices(
    auth: AuthContext,
    query: { page: number; limit: number; status?: NoticeStatus; batchId?: number; search?: string },
  ) {
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    if (query.batchId && auth.role !== 'ADMIN') this.assertBatchAllowed(allowedBatchIds, query.batchId);
    return this.repo.listNotices(
      {
        allowedBatchIds,
        onlyPublished: auth.role === 'STUDENT',
        status: query.status,
        batchId: query.batchId,
        search: query.search,
      },
      { page: query.page, limit: query.limit },
    );
  }

  async getNotice(auth: AuthContext, noticeId: number) {
    const notice = await this.repo.getNoticeById(noticeId);
    if (!notice) throw new AppError(404, 'NOTICE_NOT_FOUND', `Notice ${noticeId} not found`);
    if (auth.role === 'STUDENT' && notice.status !== 'published') {
      throw new AppError(403, 'FORBIDDEN', 'Students can only view published notices');
    }
    if (auth.role !== 'ADMIN' && notice.audienceType !== 'all_active') {
      const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
      const intersects = notice.batchIds.some((bid) => allowedBatchIds?.includes(bid));
      if (!intersects) throw new AppError(403, 'FORBIDDEN', 'Not authorized to view this notice');
    }
    return notice;
  }

  async createNotice(
    auth: AuthContext,
    input: {
      title: string;
      body: string;
      audienceType: NoticeAudienceType;
      batchIds?: number[];
      scheduledAt?: string;
    },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (auth.role === 'TEACHER' && input.audienceType === 'all_active') {
      throw new AppError(403, 'FORBIDDEN', 'Only ADMIN can create institute-wide notices');
    }
    const batchIds = input.audienceType === 'batch' ? (input.batchIds ?? []) : [];
    if (auth.role === 'TEACHER') {
      const allowed = await this.resolveAllowedBatchIds(auth);
      for (const bid of batchIds) this.assertBatchAllowed(allowed, bid);
    }
    for (const bid of batchIds) {
      if (!(await this.repo.checkBatchExists(bid))) {
        throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${bid} not found`);
      }
    }
    const id = await this.repo.createNotice({
      authorId: auth.userId,
      title: input.title,
      body: input.body,
      audienceType: input.audienceType,
      batchIds,
      scheduledAt: input.scheduledAt ?? null,
    });
    await this.repo.writeAuditLog(auth.userId, 'notices', id, 'CREATED', null);
    return this.repo.getNoticeById(id);
  }

  async updateNotice(
    auth: AuthContext,
    noticeId: number,
    fields: {
      title?: string;
      body?: string;
      audienceType?: NoticeAudienceType;
      batchIds?: number[];
      scheduledAt?: string | null;
    },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const notice = await this.getNotice(auth, noticeId);
    if (notice.status === 'archived') {
      throw new AppError(409, 'NOTICE_ARCHIVED', 'Archived notices cannot be modified');
    }
    if (auth.role === 'TEACHER' && (fields.audienceType === 'all_active' || notice.authorId !== auth.userId)) {
      throw new AppError(403, 'FORBIDDEN', 'Teachers can only edit their own batch-scoped notices');
    }
    if (fields.batchIds) {
      const allowed = await this.resolveAllowedBatchIds(auth);
      for (const bid of fields.batchIds) {
        if (auth.role === 'TEACHER') this.assertBatchAllowed(allowed, bid);
        if (!(await this.repo.checkBatchExists(bid))) {
          throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${bid} not found`);
        }
      }
    }
    await this.repo.updateNotice(noticeId, fields);
    await this.repo.writeAuditLog(auth.userId, 'notices', noticeId, 'UPDATED', null);
    return this.repo.getNoticeById(noticeId);
  }

  async publishNotice(
    auth: AuthContext,
    noticeId: number,
    input: { createManualQueue: boolean; deduplicateSiblings: boolean; scheduledAt?: string; templateId?: number },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const notice = await this.getNotice(auth, noticeId);
    if (notice.status === 'archived') {
      throw new AppError(409, 'NOTICE_ARCHIVED', 'Archived notices cannot be published');
    }
    if (auth.role === 'TEACHER' && notice.audienceType === 'all_active') {
      throw new AppError(403, 'FORBIDDEN', 'Only ADMIN can publish institute-wide notices');
    }

    const publishedAt = nowUtcIso();
    await this.repo.setNoticeStatus(noticeId, 'published', publishedAt);

    const targetBatchIds = notice.audienceType === 'all_active' ? null : notice.batchIds;
    const inAppCount = await this.repo.createInAppNotificationsForBatches(
      targetBatchIds,
      notice.title,
      notice.body,
    );

    let queued = 0;
    let suppressed = 0;
    let siblingsDeduplicated = 0;

    if (input.createManualQueue) {
      const settings = await this.repo.getSettings();
      const tpl = await this.resolveTemplateBody('notice', 'en', input.templateId);
      const enrollments = await this.repo.getActiveEnrollmentsForBatches(targetBatchIds);
      const seenGuardians = new Set<number>();
      const effectiveScheduledAt = input.scheduledAt ?? notice.scheduledAt ?? null;
      const isFuture = effectiveScheduledAt ? !isDueNow(effectiveScheduledAt, publishedAt) : false;

      for (const rec of enrollments) {
        const existing = await this.repo.findExistingManualDispatch(
          'notice',
          'notices',
          noticeId,
          1,
          rec.enrollmentId,
        );
        if (existing) continue;

        const eligibility = this.evaluateGuardianEligibility(rec, settings.countryCode);
        if (input.deduplicateSiblings && eligibility.guardianId !== null) {
          if (seenGuardians.has(eligibility.guardianId)) {
            siblingsDeduplicated += 1;
            continue;
          }
          seenGuardians.add(eligibility.guardianId);
        }

        const instituteName = await this.repo.getInstituteNameForBatch(rec.batchId);
        const rendered = renderTemplate('notice', tpl.body, {
          institute_name: instituteName,
          guardian_name: rec.guardianName ?? 'Parent/Guardian',
          student_name: rec.studentName,
          batch_name: rec.batchName,
          notice_title: notice.title,
          notice_body: notice.body,
          published_date: getKolkataDateString(),
        });
        if (!rendered.valid || !rendered.rendered) {
          throw new AppError(400, 'TEMPLATE_RENDER_ERROR', rendered.error ?? 'Failed to render notice template');
        }

        const dispatchStatus: ManualDispatchStatus = !eligibility.eligible
          ? 'SUPPRESSED'
          : isFuture
            ? 'SCHEDULED'
            : 'READY';
        if (!eligibility.eligible) suppressed += 1;
        else queued += 1;

        await this.repo.insertManualDispatch({
          eventId: null,
          noticeId,
          ptmBookingId: null,
          enrollmentId: rec.enrollmentId,
          guardianId: eligibility.guardianId,
          templateId: tpl.id,
          messageType: 'notice',
          language: 'en',
          sourceType: 'notices',
          sourceId: noticeId,
          sourceVersion: 1,
          renderedMessage: rendered.rendered,
          recipientMasked: eligibility.recipientMasked,
          eligibilityStatus: eligibility.status,
          dispatchStatus,
          scheduledAt: effectiveScheduledAt,
          createdBy: auth.userId,
        });
      }
    }

    await this.repo.writeAuditLog(auth.userId, 'notices', noticeId, 'PUBLISHED', null);
    const updatedNotice = await this.repo.getNoticeById(noticeId);
    const progress = await this.repo.getNoticeProgress(noticeId, 'published');
    return {
      notice: updatedNotice,
      inAppCreated: inAppCount,
      manualQueue: { queued, suppressed, siblingsDeduplicated },
      progress,
    };
  }

  async archiveNotice(auth: AuthContext, noticeId: number) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const notice = await this.getNotice(auth, noticeId);
    if (auth.role === 'TEACHER' && notice.authorId !== auth.userId) {
      throw new AppError(403, 'FORBIDDEN', 'Teachers can only archive their own notices');
    }
    await this.repo.setNoticeStatus(noticeId, 'archived');
    const cancelledDispatches = await this.repo.cancelOpenDispatchesForSource(
      'notices',
      noticeId,
      'Notice was archived',
    );
    await this.repo.writeAuditLog(auth.userId, 'notices', noticeId, 'ARCHIVED', null);
    return { notice: await this.repo.getNoticeById(noticeId), cancelledDispatches };
  }

  async listNoticeRecipients(
    auth: AuthContext,
    noticeId: number,
    query: { page: number; limit: number; status?: ManualDispatchStatus },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    await this.getNotice(auth, noticeId);
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    return this.repo.listQueue(
      { allowedBatchIds, noticeId, status: query.status },
      { page: query.page, limit: query.limit },
    );
  }

  async getNoticeProgress(auth: AuthContext, noticeId: number): Promise<NoticeProgress> {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const notice = await this.getNotice(auth, noticeId);
    return this.repo.getNoticeProgress(noticeId, notice.status);
  }

  async getNextNoticeRecipient(auth: AuthContext, noticeId: number) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    await this.getNotice(auth, noticeId);
    const next = await this.repo.getNextNoticeRecipient(noticeId);
    return { nextRecipient: next, hasMore: Boolean(next) };
  }

  // -------------------------------------------------------------------------
  // Templates
  // -------------------------------------------------------------------------

  async listTemplates(
    auth: AuthContext,
    query: { page: number; limit: number; category?: string; language?: string; status?: TemplateStatus },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    return this.repo.listTemplates(
      { category: query.category, language: query.language, status: query.status },
      { page: query.page, limit: query.limit },
    );
  }

  async getTemplate(auth: AuthContext, templateId: number): Promise<NotificationTemplateDto> {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const tpl = await this.repo.getTemplateById(templateId);
    if (!tpl) throw new AppError(404, 'TEMPLATE_NOT_FOUND', `Template ${templateId} not found`);
    return tpl;
  }

  async createTemplate(
    auth: AuthContext,
    input: {
      code: string;
      category: MessageType;
      title?: string;
      language: string;
      body: string;
      status: TemplateStatus;
    },
  ) {
    requireRole(auth, 'ADMIN');
    const check = validateTemplatePlaceholders(input.category, input.body);
    if (!check.valid) {
      throw new AppError(
        400,
        'UNKNOWN_PLACEHOLDER',
        `Unapproved placeholders for category "${input.category}": ${check.unknownVariables.join(', ')}`,
      );
    }
    try {
      const id = await this.repo.createTemplate({
        code: input.code,
        category: input.category,
        title: input.title ?? null,
        language: input.language,
        body: input.body,
        status: input.status,
      });
      await this.repo.writeAuditLog(auth.userId, 'notification_templates', id, 'CREATED', null);
      return this.repo.getTemplateById(id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        throw new AppError(409, 'TEMPLATE_EXISTS', `Template (${input.code}, ${input.language}) already exists`);
      }
      throw err;
    }
  }

  async updateTemplate(
    auth: AuthContext,
    templateId: number,
    fields: { title?: string | null; body?: string; status?: TemplateStatus; category?: MessageType },
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.getTemplate(auth, templateId);
    const targetCategory = fields.category ?? existing.category;
    const targetBody = fields.body ?? existing.body;
    const check = validateTemplatePlaceholders(targetCategory, targetBody);
    if (!check.valid) {
      throw new AppError(
        400,
        'UNKNOWN_PLACEHOLDER',
        `Unapproved placeholders for category "${targetCategory}": ${check.unknownVariables.join(', ')}`,
      );
    }
    await this.repo.updateTemplate(templateId, fields);
    await this.repo.writeAuditLog(auth.userId, 'notification_templates', templateId, 'UPDATED', null);
    return this.repo.getTemplateById(templateId);
  }

  async previewTemplate(
    auth: AuthContext,
    templateId: number,
    variables: Record<string, string | number | null>,
  ) {
    const tpl = await this.getTemplate(auth, templateId);
    const rendered = renderTemplate(tpl.category, tpl.body, variables);
    if (!rendered.valid) {
      throw new AppError(400, 'TEMPLATE_RENDER_ERROR', rendered.error ?? 'Template preview failed', {
        missingVariables: rendered.missingVariables,
        unknownVariables: rendered.unknownVariables,
      });
    }
    return {
      templateId: tpl.id,
      code: tpl.code,
      category: tpl.category,
      language: tpl.language,
      renderedMessage: rendered.rendered,
      allowedVariables: tpl.allowedVariables,
    };
  }

  // -------------------------------------------------------------------------
  // PTM Events, Slots & Bookings
  // -------------------------------------------------------------------------

  async listPtmEvents(
    auth: AuthContext,
    query: { page: number; limit: number; batchId?: number; status?: PtmEventStatus; dateFrom?: string; dateTo?: string },
  ) {
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    if (query.batchId) this.assertBatchAllowed(allowedBatchIds, query.batchId);
    return this.repo.listPtmEvents({ ...query, allowedBatchIds }, { page: query.page, limit: query.limit });
  }

  async getPtmEvent(auth: AuthContext, ptmId: number) {
    const event = await this.repo.getPtmEventById(ptmId);
    if (!event) throw new AppError(404, 'PTM_NOT_FOUND', `PTM event ${ptmId} not found`);
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    this.assertBatchAllowed(allowedBatchIds, event.batchId);
    return event;
  }

  async createPtmEvent(
    auth: AuthContext,
    input: {
      batchId: number;
      title: string;
      eventDate: string;
      location?: string;
      instructions?: string;
      slotDurationMinutes: number;
    },
  ) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.checkBatchExists(input.batchId))) {
      throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.batchId} not found`);
    }
    const id = await this.repo.createPtmEvent({
      batchId: input.batchId,
      title: input.title,
      eventDate: input.eventDate,
      location: input.location ?? null,
      instructions: input.instructions ?? null,
      slotDurationMinutes: input.slotDurationMinutes,
    });
    await this.repo.writeAuditLog(auth.userId, 'ptm_events', id, 'CREATED', null);
    return this.repo.getPtmEventById(id);
  }

  async updatePtmEvent(
    auth: AuthContext,
    ptmId: number,
    fields: {
      title?: string;
      eventDate?: string;
      location?: string | null;
      instructions?: string | null;
      status?: PtmEventStatus;
      slotDurationMinutes?: number;
    },
  ) {
    requireRole(auth, 'ADMIN');
    await this.getPtmEvent(auth, ptmId);
    await this.repo.updatePtmEvent(ptmId, fields);
    await this.repo.writeAuditLog(auth.userId, 'ptm_events', ptmId, 'UPDATED', null);
    return this.repo.getPtmEventById(ptmId);
  }

  async cancelPtmEvent(auth: AuthContext, ptmId: number, reason: string) {
    requireRole(auth, 'ADMIN');
    const event = await this.getPtmEvent(auth, ptmId);
    if (event.status === 'cancelled') {
      return { event, cancelledBookings: 0, cancelledDispatches: 0 };
    }
    await this.repo.updatePtmEvent(ptmId, { status: 'cancelled' });
    const bookingIds = await this.repo.cancelOpenBookingsForPtmEvent(ptmId);
    let cancelledDispatches = 0;
    for (const bid of bookingIds) {
      cancelledDispatches += await this.repo.cancelOpenDispatchesForSource('ptm_bookings', bid, reason);
    }
    await this.repo.writeAuditLog(auth.userId, 'ptm_events', ptmId, 'CANCELLED', reason);
    return {
      event: await this.repo.getPtmEventById(ptmId),
      cancelledBookings: bookingIds.length,
      cancelledDispatches,
    };
  }

  async listPtmSlots(auth: AuthContext, ptmId: number, teacherId?: number) {
    await this.getPtmEvent(auth, ptmId);
    return this.repo.listPtmSlots(ptmId, auth.role === 'TEACHER' && auth.teacherId ? auth.teacherId : teacherId);
  }

  async createPtmSlot(
    auth: AuthContext,
    ptmId: number,
    input: { teacherId: number; startsAt: string; endsAt: string },
  ) {
    requireRole(auth, 'ADMIN');
    const event = await this.getPtmEvent(auth, ptmId);
    if (event.status !== 'scheduled') {
      throw new AppError(409, 'PTM_NOT_SCHEDULED', `Cannot add slots to a ${event.status} PTM`);
    }
    if (!(await this.repo.checkTeacherExists(input.teacherId))) {
      throw new AppError(404, 'TEACHER_NOT_FOUND', `Teacher ${input.teacherId} not found`);
    }
    const conflict = await this.repo.hasTeacherScheduleConflict(input.teacherId, input.startsAt, input.endsAt);
    if (conflict) {
      throw new AppError(409, 'SCHEDULE_CONFLICT', conflict);
    }
    const id = await this.repo.createPtmSlot(ptmId, input.teacherId, input.startsAt, input.endsAt);
    return this.repo.getPtmSlotById(id);
  }

  async generatePtmSlots(
    auth: AuthContext,
    ptmId: number,
    input: {
      teacherId: number;
      startTime: string;
      endTime: string;
      slotDurationMinutes?: number;
      breakMinutes: number;
    },
  ) {
    requireRole(auth, 'ADMIN');
    const event = await this.getPtmEvent(auth, ptmId);
    if (event.status !== 'scheduled') {
      throw new AppError(409, 'PTM_NOT_SCHEDULED', `Cannot generate slots for a ${event.status} PTM`);
    }
    if (!(await this.repo.checkTeacherExists(input.teacherId))) {
      throw new AppError(404, 'TEACHER_NOT_FOUND', `Teacher ${input.teacherId} not found`);
    }
    const duration = input.slotDurationMinutes ?? event.slotDurationMinutes;
    const windows = computeSlotWindows(event.eventDate, input.startTime, input.endTime, duration, input.breakMinutes);
    const createdIds: number[] = [];
    const skippedConflicts: Array<{ startsAt: string; endsAt: string; reason: string }> = [];

    for (const w of windows) {
      const conflict = await this.repo.hasTeacherScheduleConflict(input.teacherId, w.startsAt, w.endsAt);
      if (conflict) {
        skippedConflicts.push({ startsAt: w.startsAt, endsAt: w.endsAt, reason: conflict });
        continue;
      }
      const id = await this.repo.createPtmSlot(ptmId, input.teacherId, w.startsAt, w.endsAt);
      createdIds.push(id);
    }
    return { createdCount: createdIds.length, createdSlotIds: createdIds, skippedConflicts };
  }

  async listPtmBookings(
    auth: AuthContext,
    ptmId: number,
    query: { page: number; limit: number; status?: PtmBookingStatus; teacherId?: number },
  ) {
    await this.getPtmEvent(auth, ptmId);
    return this.repo.listPtmBookings(
      ptmId,
      {
        status: query.status,
        teacherId: auth.role === 'TEACHER' && auth.teacherId ? auth.teacherId : query.teacherId,
        studentId: auth.role === 'STUDENT' && auth.studentId ? auth.studentId : undefined,
      },
      { page: query.page, limit: query.limit },
    );
  }

  async createPtmBooking(
    auth: AuthContext,
    input: { slotId: number; enrollmentId: number; guardianId?: number; createManualInvite: boolean },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const slot = await this.repo.getPtmSlotById(input.slotId);
    if (!slot) throw new AppError(404, 'SLOT_NOT_FOUND', `PTM slot ${input.slotId} not found`);
    if (slot.event_status !== 'scheduled') {
      throw new AppError(409, 'PTM_NOT_SCHEDULED', `PTM event is ${slot.event_status}`);
    }
    if (slot.active_booking_id !== null) {
      throw new AppError(409, 'SLOT_OCCUPIED', 'This PTM slot is already booked');
    }
    const recipient = await this.repo.getPrimaryGuardianForEnrollment(input.enrollmentId);
    if (!recipient) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    this.assertBatchAllowed(allowedBatchIds, slot.batch_id);
    if (recipient.batchId !== slot.batch_id) {
      throw new AppError(400, 'BATCH_MISMATCH', 'Student enrollment does not belong to this PTM batch');
    }
    const guardianId = input.guardianId ?? recipient.guardianId;
    if (!guardianId) {
      throw new AppError(422, 'MISSING_GUARDIAN', 'Student has no linked guardian for PTM booking');
    }

    let bookingId: number;
    try {
      bookingId = await this.repo.createPtmBooking(input.slotId, input.enrollmentId, guardianId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE') || msg.includes('idx_ptm_occupied')) {
        throw new AppError(409, 'SLOT_OCCUPIED', 'This PTM slot was just booked');
      }
      if (msg.includes('Invalid PTM guardian or batch')) {
        throw new AppError(400, 'INVALID_GUARDIAN', 'Guardian is not linked to this student/batch');
      }
      throw err;
    }

    let inviteDispatchId: number | null = null;
    if (input.createManualInvite) {
      const settings = await this.repo.getSettings();
      const eligibility = this.evaluateGuardianEligibility(recipient, settings.countryCode);
      const instituteName = await this.repo.getInstituteNameForBatch(slot.batch_id);
      const rendered = renderTemplate('ptm', DEFAULT_TEMPLATES.ptm, {
        institute_name: instituteName,
        guardian_name: recipient.guardianName ?? 'Parent/Guardian',
        student_name: recipient.studentName,
        batch_name: recipient.batchName,
        ptm_title: slot.ptm_title,
        event_date: slot.event_date,
        slot_time: `${formatUtcIsoAsKolkataTime(slot.starts_at)} - ${formatUtcIsoAsKolkataTime(slot.ends_at)} IST`,
        teacher_name: slot.teacher_name,
        location_line: slot.location ? `\nLocation: ${slot.location}` : '',
        instructions_line: slot.instructions ? `\nNote: ${slot.instructions}` : '',
      });
      if (rendered.valid && rendered.rendered) {
        inviteDispatchId = await this.repo.insertManualDispatch({
          eventId: null,
          noticeId: null,
          ptmBookingId: bookingId,
          enrollmentId: input.enrollmentId,
          guardianId: eligibility.guardianId,
          templateId: null,
          messageType: 'ptm',
          language: 'en',
          sourceType: 'ptm_bookings',
          sourceId: bookingId,
          sourceVersion: 1,
          renderedMessage: rendered.rendered,
          recipientMasked: eligibility.recipientMasked,
          eligibilityStatus: eligibility.status,
          dispatchStatus: eligibility.eligible ? 'READY' : 'SUPPRESSED',
          scheduledAt: null,
          createdBy: auth.userId,
        });
      }
    }

    await this.repo.writeAuditLog(auth.userId, 'ptm_bookings', bookingId, 'BOOKED', null);
    return { booking: await this.repo.getPtmBookingById(bookingId), inviteDispatchId };
  }

  async reschedulePtmBooking(auth: AuthContext, bookingId: number, newSlotId: number, reason?: string) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const booking = await this.repo.getPtmBookingById(bookingId);
    if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', `Booking ${bookingId} not found`);
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    this.assertBatchAllowed(allowedBatchIds, booking.batchId);
    if (booking.status !== 'confirmed') {
      throw new AppError(409, 'INVALID_STATUS', `Cannot reschedule a ${booking.status} booking`);
    }
    const newSlot = await this.repo.getPtmSlotById(newSlotId);
    if (!newSlot) throw new AppError(404, 'SLOT_NOT_FOUND', `New slot ${newSlotId} not found`);
    if (newSlot.batch_id !== booking.batchId) {
      throw new AppError(400, 'BATCH_MISMATCH', 'New slot must belong to the same batch');
    }
    if (newSlot.active_booking_id !== null) {
      throw new AppError(409, 'SLOT_OCCUPIED', 'Target slot is already booked');
    }

    await this.repo.updatePtmBookingSlot(bookingId, newSlotId);
    // Cancel stale queued reminders referencing the old slot time
    const cancelledDispatches = await this.repo.cancelOpenDispatchesForSource(
      'ptm_bookings',
      bookingId,
      reason ?? 'PTM booking was rescheduled',
    );
    await this.repo.writeAuditLog(auth.userId, 'ptm_bookings', bookingId, 'RESCHEDULED', reason ?? null);
    return { booking: await this.repo.getPtmBookingById(bookingId), cancelledStaleReminders: cancelledDispatches };
  }

  async cancelPtmBooking(auth: AuthContext, bookingId: number, reason: string) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const booking = await this.repo.getPtmBookingById(bookingId);
    if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', `Booking ${bookingId} not found`);
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    this.assertBatchAllowed(allowedBatchIds, booking.batchId);
    if (booking.status !== 'confirmed') {
      throw new AppError(409, 'INVALID_STATUS', `Cannot cancel a ${booking.status} booking`);
    }
    await this.repo.updatePtmBookingStatus(bookingId, 'cancelled');
    const cancelledDispatches = await this.repo.cancelOpenDispatchesForSource('ptm_bookings', bookingId, reason);
    await this.repo.writeAuditLog(auth.userId, 'ptm_bookings', bookingId, 'CANCELLED', reason);
    return { booking: await this.repo.getPtmBookingById(bookingId), cancelledStaleReminders: cancelledDispatches };
  }

  async completePtmBooking(auth: AuthContext, bookingId: number) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const booking = await this.repo.getPtmBookingById(bookingId);
    if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', `Booking ${bookingId} not found`);
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    this.assertBatchAllowed(allowedBatchIds, booking.batchId);
    if (booking.status !== 'confirmed') {
      throw new AppError(409, 'INVALID_STATUS', `Cannot complete a ${booking.status} booking`);
    }
    await this.repo.updatePtmBookingStatus(bookingId, 'completed');
    await this.repo.writeAuditLog(auth.userId, 'ptm_bookings', bookingId, 'COMPLETED', null);
    return this.repo.getPtmBookingById(bookingId);
  }

  // -------------------------------------------------------------------------
  // Scheduled Reminders
  // -------------------------------------------------------------------------

  async listReminders(
    auth: AuthContext,
    query: {
      page: number;
      limit: number;
      messageType?: MessageType;
      status?: ManualDispatchStatus;
      dueOnly?: 'true' | 'false';
    },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    return this.repo.listQueue(
      {
        allowedBatchIds,
        messageType: query.messageType,
        status: query.status ?? 'SCHEDULED',
        dueOnly: query.dueOnly === 'true',
      },
      { page: query.page, limit: query.limit },
    );
  }

  async createReminder(
    auth: AuthContext,
    input: {
      messageType: 'fee_due' | 'ptm_reminder' | 'homework' | 'exam_reminder' | 'individual';
      enrollmentId: number;
      sourceType: string;
      sourceId?: number;
      scheduledAt: string;
      messageBody?: string;
      templateId?: number;
    },
  ) {
    const body = input.messageBody ?? `Scheduled ${input.messageType.replace('_', ' ')} reminder.`;
    return this.createManualMessage(auth, {
      enrollmentId: input.enrollmentId,
      messageType: input.messageType,
      sourceType: input.sourceType,
      sourceId: input.sourceId ?? input.enrollmentId,
      sourceVersion: 1,
      templateId: input.templateId,
      language: 'en',
      messageBody: body,
      scheduledAt: input.scheduledAt,
    });
  }

  async updateReminder(
    auth: AuthContext,
    reminderId: number,
    fields: { scheduledAt?: string; messageBody?: string },
  ) {
    const dispatch = await this.getManualMessage(auth, reminderId);
    if (!['SCHEDULED', 'READY'].includes(dispatch.dispatchStatus)) {
      throw new AppError(409, 'INVALID_STATUS', `Cannot edit reminder in status ${dispatch.dispatchStatus}`);
    }
    const newStatus: ManualDispatchStatus =
      fields.scheduledAt && !isDueNow(fields.scheduledAt, nowUtcIso()) ? 'SCHEDULED' : dispatch.dispatchStatus;
    await this.repo.updateDispatchStatus(dispatch.id, newStatus, ['SCHEDULED', 'READY'], {
      scheduledAt: fields.scheduledAt,
      renderedMessage: fields.messageBody ? normalizeMessageText(fields.messageBody) : undefined,
    });
    return this.repo.getManualDispatchById(dispatch.id);
  }

  async cancelReminder(auth: AuthContext, reminderId: number, reason: string) {
    return this.cancelManualMessage(auth, reminderId, reason);
  }

  // -------------------------------------------------------------------------
  // History (unified view keeping manual & provider statuses distinct)
  // -------------------------------------------------------------------------

  async listHistory(
    auth: AuthContext,
    query: {
      page: number;
      limit: number;
      recordSource: 'all' | 'manual_dispatch' | 'provider_event';
      messageType?: string;
      batchId?: number;
      enrollmentId?: number;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
    },
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    if (query.batchId) this.assertBatchAllowed(allowedBatchIds, query.batchId);
    return this.repo.listHistory({ ...query, allowedBatchIds }, { page: query.page, limit: query.limit });
  }

  async getHistoryItem(auth: AuthContext, notificationId: number, recordSource: 'manual_dispatch' | 'provider_event') {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const allowedBatchIds = await this.resolveAllowedBatchIds(auth);
    if (recordSource === 'manual_dispatch') {
      return this.getManualMessage(auth, notificationId);
    }
    const ev = await this.repo.getProviderEventById(notificationId);
    if (!ev) throw new AppError(404, 'EVENT_NOT_FOUND', `Notification event ${notificationId} not found`);
    this.assertBatchAllowed(allowedBatchIds, ev.batch_id);
    return { recordSource: 'provider_event', ...ev };
  }

  // -------------------------------------------------------------------------
  // In-App Notification Inbox
  // -------------------------------------------------------------------------

  async listInbox(auth: AuthContext, query: { page: number; limit: number; unreadOnly?: 'true' | 'false' }) {
    return this.repo.listInbox(auth.userId, query.unreadOnly === 'true', {
      page: query.page,
      limit: query.limit,
    });
  }

  async getUnreadInboxCount(auth: AuthContext) {
    const unreadCount = await this.repo.countUnreadInbox(auth.userId);
    return { unreadCount };
  }

  async markInboxRead(auth: AuthContext, notificationId: number) {
    const updated = await this.repo.markInboxRead(auth.userId, notificationId);
    if (!updated) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'In-app notification not found');
    const unreadCount = await this.repo.countUnreadInbox(auth.userId);
    return { notificationId, isRead: true, unreadCount };
  }

  async markAllInboxRead(auth: AuthContext) {
    const markedCount = await this.repo.markAllInboxRead(auth.userId);
    return { markedCount, unreadCount: 0 };
  }
}
