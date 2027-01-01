// Parameterised Cloudflare D1 repository for Module 11 — Communication Management.
// Strictly read-only on other modules' business records; owns notices, notice_recipients,
// notification_templates, manual_whatsapp_dispatches, ptm_*, in_app_notifications, and audit entries.

import { nowUtcIso } from '../../core';
import type {
  CommunicationSettings,
  FeeReminderCandidateDto,
  GuardianRecipientInfo,
  InAppNotificationDto,
  ManualDispatchRecord,
  ManualDispatchStatus,
  MessageType,
  NoticeAudienceType,
  NoticeProgress,
  NoticeStatus,
  NoticeSummaryItem,
  NotificationTemplateDto,
  PaginatedResult,
  PtmBookingDto,
  PtmBookingStatus,
  PtmEventDto,
  PtmEventStatus,
  PtmSlotDto,
  QueueSummary,
  RecipientEligibilityStatus,
  SourceAttendanceAlertDto,
  SourceResultNotificationDto,
  TemplateStatus,
  UnifiedHistoryItemDto,
} from './types';
import { getAllowedVariables } from './templates';
import { maskPhoneNumber } from './whatsapp';

export interface PaginationParams {
  page: number;
  limit: number;
}

function buildMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

interface RawManualDispatchRow {
  id: number;
  event_id: number | null;
  notice_id: number | null;
  ptm_booking_id: number | null;
  enrollment_id: number;
  guardian_id: number | null;
  template_id: number | null;
  message_type: MessageType;
  language: string;
  source_type: string;
  source_id: number;
  source_version: number;
  rendered_message: string;
  recipient_masked: string | null;
  eligibility_status: RecipientEligibilityStatus;
  dispatch_status: ManualDispatchStatus;
  scheduled_at: string | null;
  link_generated_at: string | null;
  link_generated_by: number | null;
  link_generation_count: number;
  confirmed_sent_at: string | null;
  confirmed_sent_by: number | null;
  failure_reason: string | null;
  cancellation_reason: string | null;
  skip_reason: string | null;
  claimed_by: number | null;
  claimed_at: string | null;
  created_by: number | null;
  version: number;
  created_at: string;
  updated_at: string;
  student_id: number;
  student_name: string;
  batch_id: number;
  batch_name: string;
  guardian_name: string | null;
}

function mapManualDispatchRow(r: RawManualDispatchRow): ManualDispatchRecord {
  return {
    id: r.id,
    eventId: r.event_id,
    noticeId: r.notice_id,
    ptmBookingId: r.ptm_booking_id,
    enrollmentId: r.enrollment_id,
    guardianId: r.guardian_id,
    templateId: r.template_id,
    messageType: r.message_type,
    language: r.language,
    sourceType: r.source_type,
    sourceId: r.source_id,
    sourceVersion: r.source_version,
    renderedMessage: r.rendered_message,
    recipientMasked: r.recipient_masked,
    eligibilityStatus: r.eligibility_status,
    dispatchStatus: r.dispatch_status,
    deliveryStatus: null,
    scheduledAt: r.scheduled_at,
    linkGeneratedAt: r.link_generated_at,
    linkGeneratedBy: r.link_generated_by,
    linkGenerationCount: r.link_generation_count,
    confirmedSentAt: r.confirmed_sent_at,
    confirmedSentBy: r.confirmed_sent_by,
    failureReason: r.failure_reason,
    cancellationReason: r.cancellation_reason,
    skipReason: r.skip_reason,
    claimedBy: r.claimed_by,
    claimedAt: r.claimed_at,
    createdBy: r.created_by,
    version: r.version,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    studentId: r.student_id,
    studentName: r.student_name,
    batchId: r.batch_id,
    batchName: r.batch_name,
    guardianName: r.guardian_name,
  };
}

const DISPATCH_SELECT_FROM = `
  SELECT
    m.id, m.event_id, m.notice_id, m.ptm_booking_id, m.enrollment_id, m.guardian_id,
    m.template_id, m.message_type, m.language, m.source_type, m.source_id, m.source_version,
    m.rendered_message, m.recipient_masked, m.eligibility_status, m.dispatch_status,
    m.scheduled_at, m.link_generated_at, m.link_generated_by, m.link_generation_count,
    m.confirmed_sent_at, m.confirmed_sent_by, m.failure_reason, m.cancellation_reason,
    m.skip_reason, m.claimed_by, m.claimed_at, m.created_by, m.version, m.created_at, m.updated_at,
    e.student_id, s.name AS student_name, e.batch_id, b.name AS batch_name,
    g.name AS guardian_name
  FROM manual_whatsapp_dispatches m
  JOIN enrollments e ON e.id = m.enrollment_id
  JOIN students s ON s.id = e.student_id
  JOIN batches b ON b.id = e.batch_id
  LEFT JOIN guardians g ON g.id = m.guardian_id
`;

export class CommunicationRepository {
  constructor(private readonly db: D1Database) {}

  // -------------------------------------------------------------------------
  // Settings, Institute Name & Audit Logs
  // -------------------------------------------------------------------------

  async getSettings(): Promise<CommunicationSettings> {
    const res = await this.db.prepare('SELECT key, value FROM institute_settings').all<{ key: string; value: string }>();
    const map = new Map<string, string>();
    for (const row of res.results ?? []) map.set(row.key, row.value);

    const num = (key: string, fallback: number) => {
      const v = Number(map.get(key));
      return Number.isFinite(v) && v >= 0 ? v : fallback;
    };
    const bool = (key: string, fallback: boolean) => {
      const v = map.get(key)?.toLowerCase();
      if (v === 'true' || v === '1') return true;
      if (v === 'false' || v === '0') return false;
      return fallback;
    };

    return {
      countryCode: (map.get('country_code') ?? '91').replace(/\D/g, '') || '91',
      absenceDelayMinutes: num('absence_delay_minutes', 15),
      resultReleaseDelayMinutes: num('result_release_delay_minutes', 10),
      resultIncludeMarks: bool('result_include_marks', true),
      outboundEnabled: bool('outbound_enabled', false),
      manualWhatsAppEnabled: bool('manual_whatsapp_enabled', true),
      feeReminderEnabled: bool('fee_reminder_enabled', true),
      ptmReminderMinutesBefore: num('ptm_reminder_minutes_before', 60),
    };
  }

  async getInstituteNameForBatch(batchId: number): Promise<string> {
    const row = await this.db
      .prepare(
        `SELECT i.name
         FROM batches b
         JOIN branches br ON br.id = b.branch_id
         JOIN institutes i ON i.id = br.institute_id
         WHERE b.id = ? LIMIT 1`,
      )
      .bind(batchId)
      .first<{ name: string }>();
    return row?.name ?? 'Institute Management System';
  }

  async writeAuditLog(
    actorId: number | null,
    entityType: string,
    entityId: number,
    action: string,
    reason?: string | null,
  ): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(actorId, entityType, entityId, action, reason ?? null, nowUtcIso())
      .run();
  }

  // -------------------------------------------------------------------------
  // Authorisation Scopes
  // -------------------------------------------------------------------------

  async getTeacherBatchIds(teacherId: number): Promise<number[]> {
    const res = await this.db
      .prepare(
        `SELECT DISTINCT bs.batch_id
         FROM teacher_assignments ta
         JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
         WHERE ta.teacher_id = ?`,
      )
      .bind(teacherId)
      .all<{ batch_id: number }>();
    return (res.results ?? []).map((r) => r.batch_id);
  }

  async getStudentBatchIds(studentId: number): Promise<number[]> {
    const res = await this.db
      .prepare(
        `SELECT DISTINCT batch_id
         FROM enrollments
         WHERE student_id = ? AND status = 'active'`,
      )
      .bind(studentId)
      .all<{ batch_id: number }>();
    return (res.results ?? []).map((r) => r.batch_id);
  }

  // -------------------------------------------------------------------------
  // Guardian & Enrollment Resolution (primary guardian only; no silent fallback)
  // -------------------------------------------------------------------------

  async getPrimaryGuardianForEnrollment(enrollmentId: number): Promise<GuardianRecipientInfo | null> {
    const row = await this.db
      .prepare(
        `SELECT
           e.id AS enrollment_id, e.student_id, s.name AS student_name,
           e.batch_id, b.name AS batch_name,
           g.id AS guardian_id, g.name AS guardian_name, sg.relationship,
           g.phone, g.verified_at, g.whatsapp_opt_in
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         LEFT JOIN student_guardians sg ON sg.student_id = e.student_id AND sg.is_primary = 1
         LEFT JOIN guardians g ON g.id = sg.guardian_id
         WHERE e.id = ? LIMIT 1`,
      )
      .bind(enrollmentId)
      .first<{
        enrollment_id: number;
        student_id: number;
        student_name: string;
        batch_id: number;
        batch_name: string;
        guardian_id: number | null;
        guardian_name: string | null;
        relationship: string | null;
        phone: string | null;
        verified_at: string | null;
        whatsapp_opt_in: number | null;
      }>();

    if (!row) return null;
    return {
      enrollmentId: row.enrollment_id,
      studentId: row.student_id,
      studentName: row.student_name,
      batchId: row.batch_id,
      batchName: row.batch_name,
      guardianId: row.guardian_id,
      guardianName: row.guardian_name,
      relationship: row.relationship,
      phone: row.phone,
      verifiedAt: row.verified_at,
      whatsappOptIn: row.whatsapp_opt_in === 1,
    };
  }

  async getActiveEnrollmentsForBatches(batchIds: number[] | null): Promise<GuardianRecipientInfo[]> {
    if (batchIds !== null && batchIds.length === 0) return [];
    const filter = batchIds === null ? '' : `AND e.batch_id IN (${batchIds.map(() => '?').join(',')})`;
    const params = batchIds === null ? [] : batchIds;
    const res = await this.db
      .prepare(
        `SELECT
           e.id AS enrollment_id, e.student_id, s.name AS student_name,
           e.batch_id, b.name AS batch_name,
           g.id AS guardian_id, g.name AS guardian_name, sg.relationship,
           g.phone, g.verified_at, g.whatsapp_opt_in
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         LEFT JOIN student_guardians sg ON sg.student_id = e.student_id AND sg.is_primary = 1
         LEFT JOIN guardians g ON g.id = sg.guardian_id
         WHERE e.status = 'active' ${filter}
         ORDER BY e.batch_id, s.name`,
      )
      .bind(...params)
      .all<{
        enrollment_id: number;
        student_id: number;
        student_name: string;
        batch_id: number;
        batch_name: string;
        guardian_id: number | null;
        guardian_name: string | null;
        relationship: string | null;
        phone: string | null;
        verified_at: string | null;
        whatsapp_opt_in: number | null;
      }>();

    return (res.results ?? []).map((row) => ({
      enrollmentId: row.enrollment_id,
      studentId: row.student_id,
      studentName: row.student_name,
      batchId: row.batch_id,
      batchName: row.batch_name,
      guardianId: row.guardian_id,
      guardianName: row.guardian_name,
      relationship: row.relationship,
      phone: row.phone,
      verifiedAt: row.verified_at,
      whatsappOptIn: row.whatsapp_opt_in === 1,
    }));
  }

  // -------------------------------------------------------------------------
  // Manual WhatsApp Dispatches & Queue
  // -------------------------------------------------------------------------

  async getManualDispatchById(id: number): Promise<ManualDispatchRecord | null> {
    const row = await this.db
      .prepare(`${DISPATCH_SELECT_FROM} WHERE m.id = ? LIMIT 1`)
      .bind(id)
      .first<RawManualDispatchRow>();
    return row ? mapManualDispatchRow(row) : null;
  }

  async findExistingManualDispatch(
    messageType: MessageType,
    sourceType: string,
    sourceId: number,
    sourceVersion: number,
    enrollmentId: number,
  ): Promise<ManualDispatchRecord | null> {
    const row = await this.db
      .prepare(
        `${DISPATCH_SELECT_FROM}
         WHERE m.message_type = ? AND m.source_type = ? AND m.source_id = ?
           AND m.source_version = ? AND m.enrollment_id = ?
         LIMIT 1`,
      )
      .bind(messageType, sourceType, sourceId, sourceVersion, enrollmentId)
      .first<RawManualDispatchRow>();
    return row ? mapManualDispatchRow(row) : null;
  }

  async insertManualDispatch(input: {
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
    scheduledAt: string | null;
    createdBy: number | null;
  }): Promise<number> {
    const ts = nowUtcIso();
    const res = await this.db
      .prepare(
        `INSERT INTO manual_whatsapp_dispatches (
           event_id, notice_id, ptm_booking_id, enrollment_id, guardian_id, template_id,
           message_type, language, source_type, source_id, source_version,
           rendered_message, recipient_masked, eligibility_status, dispatch_status,
           scheduled_at, created_by, version, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .bind(
        input.eventId,
        input.noticeId,
        input.ptmBookingId,
        input.enrollmentId,
        input.guardianId,
        input.templateId,
        input.messageType,
        input.language,
        input.sourceType,
        input.sourceId,
        input.sourceVersion,
        input.renderedMessage,
        input.recipientMasked,
        input.eligibilityStatus,
        input.dispatchStatus,
        input.scheduledAt,
        input.createdBy,
        ts,
        ts,
      )
      .run();
    return Number(res.meta.last_row_id);
  }

  async listQueue(
    filters: {
      allowedBatchIds: number[] | null;
      status?: ManualDispatchStatus;
      messageType?: MessageType;
      batchId?: number;
      enrollmentId?: number;
      noticeId?: number;
      dueOnly?: boolean;
      search?: string;
    },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<ManualDispatchRecord>> {
    if (filters.allowedBatchIds !== null && filters.allowedBatchIds.length === 0) {
      return { items: [], meta: buildMeta(pagination.page, pagination.limit, 0) };
    }
    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    if (filters.allowedBatchIds !== null) {
      where.push(`e.batch_id IN (${filters.allowedBatchIds.map(() => '?').join(',')})`);
      params.push(...filters.allowedBatchIds);
    }
    if (filters.status) {
      where.push('m.dispatch_status = ?');
      params.push(filters.status);
    }
    if (filters.messageType) {
      where.push('m.message_type = ?');
      params.push(filters.messageType);
    }
    if (filters.batchId) {
      where.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.enrollmentId) {
      where.push('m.enrollment_id = ?');
      params.push(filters.enrollmentId);
    }
    if (filters.noticeId) {
      where.push('m.notice_id = ?');
      params.push(filters.noticeId);
    }
    if (filters.dueOnly) {
      where.push('(m.scheduled_at IS NULL OR m.scheduled_at <= ?)');
      params.push(nowUtcIso());
    }
    if (filters.search) {
      where.push('(s.name LIKE ? OR b.name LIKE ? OR COALESCE(g.name, \'\') LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like);
    }

    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM manual_whatsapp_dispatches m
         JOIN enrollments e ON e.id = m.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         LEFT JOIN guardians g ON g.id = m.guardian_id
         WHERE ${whereSql}`,
      )
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `${DISPATCH_SELECT_FROM}
         WHERE ${whereSql}
         ORDER BY
           CASE m.dispatch_status WHEN 'READY' THEN 1 WHEN 'LINK_GENERATED' THEN 2 WHEN 'SCHEDULED' THEN 3 ELSE 4 END,
           COALESCE(m.scheduled_at, m.created_at) ASC, m.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<RawManualDispatchRow>();

    return {
      items: (rows.results ?? []).map(mapManualDispatchRow),
      meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0),
    };
  }

  async getQueueSummary(allowedBatchIds: number[] | null): Promise<QueueSummary> {
    const empty: QueueSummary = {
      total: 0,
      scheduled: 0,
      ready: 0,
      linkGenerated: 0,
      manuallySent: 0,
      cancelled: 0,
      failed: 0,
      suppressed: 0,
      skipped: 0,
      byType: {},
    };
    if (allowedBatchIds !== null && allowedBatchIds.length === 0) return empty;
    const filter =
      allowedBatchIds === null ? '' : `WHERE e.batch_id IN (${allowedBatchIds.map(() => '?').join(',')})`;
    const params = allowedBatchIds === null ? [] : allowedBatchIds;

    const statusRows = await this.db
      .prepare(
        `SELECT m.dispatch_status AS status, COUNT(*) AS cnt
         FROM manual_whatsapp_dispatches m
         JOIN enrollments e ON e.id = m.enrollment_id
         ${filter}
         GROUP BY m.dispatch_status`,
      )
      .bind(...params)
      .all<{ status: ManualDispatchStatus; cnt: number }>();

    const typeRows = await this.db
      .prepare(
        `SELECT m.message_type AS message_type, COUNT(*) AS cnt
         FROM manual_whatsapp_dispatches m
         JOIN enrollments e ON e.id = m.enrollment_id
         ${filter}
         GROUP BY m.message_type`,
      )
      .bind(...params)
      .all<{ message_type: string; cnt: number }>();

    for (const r of statusRows.results ?? []) {
      empty.total += r.cnt;
      if (r.status === 'SCHEDULED') empty.scheduled = r.cnt;
      else if (r.status === 'READY') empty.ready = r.cnt;
      else if (r.status === 'LINK_GENERATED') empty.linkGenerated = r.cnt;
      else if (r.status === 'MANUALLY_SENT') empty.manuallySent = r.cnt;
      else if (r.status === 'CANCELLED') empty.cancelled = r.cnt;
      else if (r.status === 'FAILED') empty.failed = r.cnt;
      else if (r.status === 'SUPPRESSED') empty.suppressed = r.cnt;
      else if (r.status === 'SKIPPED') empty.skipped = r.cnt;
    }
    for (const r of typeRows.results ?? []) {
      empty.byType[r.message_type] = r.cnt;
    }
    return empty;
  }

  async recordLinkGenerated(
    id: number,
    actorId: number,
    renderedMessage: string,
    recipientMasked: string,
  ): Promise<boolean> {
    const ts = nowUtcIso();
    const res = await this.db
      .prepare(
        `UPDATE manual_whatsapp_dispatches
         SET dispatch_status = 'LINK_GENERATED',
             rendered_message = ?,
             recipient_masked = ?,
             link_generated_at = ?,
             link_generated_by = ?,
             link_generation_count = link_generation_count + 1,
             claimed_by = ?,
             claimed_at = ?,
             version = version + 1,
             updated_at = ?
         WHERE id = ? AND dispatch_status IN ('READY', 'SCHEDULED', 'LINK_GENERATED')`,
      )
      .bind(renderedMessage, recipientMasked, ts, actorId, actorId, ts, ts, id)
      .run();
    return (res.meta.changes ?? 0) > 0;
  }

  async upsertPrimaryGuardianWhatsAppPhone(input: {
    studentId: number;
    guardianId: number | null;
    phone: string;
    guardianName?: string;
  }): Promise<number> {
    const ts = nowUtcIso();
    if (input.guardianId) {
      await this.db
        .prepare(
          `UPDATE guardians
           SET phone = ?,
               verified_at = COALESCE(verified_at, ?),
               whatsapp_opt_in = 1,
               name = COALESCE(?, name)
           WHERE id = ?`,
        )
        .bind(input.phone, ts, input.guardianName?.trim() || null, input.guardianId)
        .run();
      return input.guardianId;
    }

    const insertGuardian = await this.db
      .prepare(
        `INSERT INTO guardians (name, phone, verified_at, whatsapp_opt_in)
         VALUES (?, ?, ?, 1)`,
      )
      .bind(input.guardianName?.trim() || 'Parent/Guardian', input.phone, ts)
      .run();
    const newGuardianId = Number(insertGuardian.meta.last_row_id);

    await this.db
      .prepare(
        `INSERT INTO student_guardians (student_id, guardian_id, relationship, is_primary)
         VALUES (?, ?, 'guardian', 1)
         ON CONFLICT(student_id, guardian_id) DO UPDATE SET is_primary = 1`,
      )
      .bind(input.studentId, newGuardianId)
      .run();

    return newGuardianId;
  }

  async markDispatchEligibleWithGuardian(
    id: number,
    guardianId: number,
    recipientMasked: string,
  ): Promise<void> {
    const ts = nowUtcIso();
    await this.db
      .prepare(
        `UPDATE manual_whatsapp_dispatches
         SET guardian_id = ?,
             recipient_masked = ?,
             eligibility_status = 'eligible',
             dispatch_status = CASE
               WHEN dispatch_status IN ('SUPPRESSED', 'FAILED', 'SKIPPED') THEN 'READY'
               ELSE dispatch_status
             END,
             failure_reason = NULL,
             skip_reason = NULL,
             version = version + 1,
             updated_at = ?
         WHERE id = ?`,
      )
      .bind(guardianId, recipientMasked, ts, id)
      .run();
  }

  async confirmManualSent(
    id: number,
    actorId: number,
    expectedVersion?: number,
  ): Promise<boolean> {
    const ts = nowUtcIso();
    const versionClause = expectedVersion !== undefined ? 'AND version = ?' : '';
    const params: unknown[] = [ts, actorId, ts, id];
    if (expectedVersion !== undefined) params.push(expectedVersion);

    const res = await this.db
      .prepare(
        `UPDATE manual_whatsapp_dispatches
         SET dispatch_status = 'MANUALLY_SENT',
             confirmed_sent_at = ?,
             confirmed_sent_by = ?,
             version = version + 1,
             updated_at = ?
         WHERE id = ? AND dispatch_status IN ('READY', 'LINK_GENERATED') ${versionClause}`,
      )
      .bind(...params)
      .run();
    return (res.meta.changes ?? 0) > 0;
  }

  async updateDispatchStatus(
    id: number,
    toStatus: ManualDispatchStatus,
    allowedFrom: ManualDispatchStatus[],
    fields: {
      failureReason?: string | null;
      cancellationReason?: string | null;
      skipReason?: string | null;
      scheduledAt?: string | null;
      renderedMessage?: string;
    },
  ): Promise<boolean> {
    const ts = nowUtcIso();
    const sets = ['dispatch_status = ?', 'version = version + 1', 'updated_at = ?'];
    const params: unknown[] = [toStatus, ts];
    if (fields.failureReason !== undefined) {
      sets.push('failure_reason = ?');
      params.push(fields.failureReason);
    }
    if (fields.cancellationReason !== undefined) {
      sets.push('cancellation_reason = ?');
      params.push(fields.cancellationReason);
    }
    if (fields.skipReason !== undefined) {
      sets.push('skip_reason = ?');
      params.push(fields.skipReason);
    }
    if (fields.scheduledAt !== undefined) {
      sets.push('scheduled_at = ?');
      params.push(fields.scheduledAt);
    }
    if (fields.renderedMessage !== undefined) {
      sets.push('rendered_message = ?');
      params.push(fields.renderedMessage);
    }
    params.push(id, ...allowedFrom);
    const res = await this.db
      .prepare(
        `UPDATE manual_whatsapp_dispatches
         SET ${sets.join(', ')}
         WHERE id = ? AND dispatch_status IN (${allowedFrom.map(() => '?').join(',')})`,
      )
      .bind(...params)
      .run();
    return (res.meta.changes ?? 0) > 0;
  }

  async cancelOpenDispatchesForSource(
    sourceType: string,
    sourceId: number,
    reason: string,
  ): Promise<number> {
    const ts = nowUtcIso();
    const res = await this.db
      .prepare(
        `UPDATE manual_whatsapp_dispatches
         SET dispatch_status = 'CANCELLED',
             cancellation_reason = ?,
             version = version + 1,
             updated_at = ?
         WHERE source_type = ? AND source_id = ?
           AND dispatch_status IN ('SCHEDULED', 'READY', 'LINK_GENERATED')`,
      )
      .bind(reason, ts, sourceType, sourceId)
      .run();
    return res.meta.changes ?? 0;
  }

  // -------------------------------------------------------------------------
  // Source Revalidation Queries (read-only on Modules 07, 09, Fees)
  // -------------------------------------------------------------------------

  async getAttendanceSourceDetails(recordId: number) {
    return this.db
      .prepare(
        `SELECT
           ar.id, ar.enrollment_id, ar.status, ar.version,
           s.status AS session_status, s.lecture_id, s.attendance_date AS daily_date,
           l.starts_at AS lecture_starts_at, l.ends_at AS lecture_ends_at,
           sub.name AS subject_name,
           EXISTS (
             SELECT 1 FROM student_leave_requests lr
             WHERE lr.enrollment_id = ar.enrollment_id AND lr.status = 'approved'
               AND COALESCE(s.attendance_date, substr(l.starts_at, 1, 10)) BETWEEN lr.from_date AND lr.to_date
           ) AS has_approved_leave
         FROM attendance_records ar
         JOIN attendance_sessions s ON s.id = ar.session_id
         LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
         LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         LEFT JOIN subjects sub ON sub.id = bs.subject_id
         WHERE ar.id = ? LIMIT 1`,
      )
      .bind(recordId)
      .first<{
        id: number;
        enrollment_id: number;
        status: string;
        version: number;
        session_status: string;
        lecture_id: number | null;
        daily_date: string | null;
        lecture_starts_at: string | null;
        lecture_ends_at: string | null;
        subject_name: string | null;
        has_approved_leave: number;
      }>();
  }

  async getResultSourceDetails(examSubjectId: number, enrollmentId: number) {
    const pub = await this.db
      .prepare(
        `SELECT rp.id, rp.status, rp.version, rp.release_at,
                x.title AS exam_title, sub.name AS subject_name, es.max_marks, es.pass_marks
         FROM result_publications rp
         JOIN exam_subjects es ON es.id = rp.exam_subject_id
         JOIN examinations x ON x.id = es.exam_id
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN subjects sub ON sub.id = bs.subject_id
         WHERE rp.exam_subject_id = ?
         ORDER BY rp.version DESC LIMIT 1`,
      )
      .bind(examSubjectId)
      .first<{
        id: number;
        status: string;
        version: number;
        release_at: string;
        exam_title: string;
        subject_name: string;
        max_marks: number;
        pass_marks: number;
      }>();

    const mark = await this.db
      .prepare(
        `SELECT m.status, m.marks
         FROM exam_marks m
         JOIN exam_candidates c ON c.id = m.candidate_id
         WHERE m.exam_subject_id = ? AND c.enrollment_id = ? LIMIT 1`,
      )
      .bind(examSubjectId, enrollmentId)
      .first<{ status: string; marks: number | null }>();

    return { pub, mark };
  }

  async getFeeInstallmentDetails(installmentId: number) {
    return this.db
      .prepare(
        `SELECT
           vb.installment_id, vb.student_fee_plan_id, vb.sequence, vb.due_date,
           vb.amount_paise, vb.paid_paise, vb.outstanding_paise, vb.status AS installment_status,
           sfp.enrollment_id, sfp.status AS fee_plan_status,
           COALESCE(vs.outstanding_paise, vb.outstanding_paise) AS total_outstanding_paise
         FROM v_installment_balance vb
         JOIN student_fee_plans sfp ON sfp.id = vb.student_fee_plan_id
         LEFT JOIN v_fee_summary vs ON vs.student_fee_plan_id = vb.student_fee_plan_id
         WHERE vb.installment_id = ? LIMIT 1`,
      )
      .bind(installmentId)
      .first<{
        installment_id: number;
        student_fee_plan_id: number;
        sequence: number;
        due_date: string;
        amount_paise: number;
        paid_paise: number;
        outstanding_paise: number;
        installment_status: string;
        enrollment_id: number;
        fee_plan_status: string;
        total_outstanding_paise: number;
      }>();
  }

  // -------------------------------------------------------------------------
  // Source Views (Attendance Alerts, Result Notifications, Fee Reminders)
  // -------------------------------------------------------------------------

  async listAttendanceAlerts(
    filters: {
      allowedBatchIds: number[] | null;
      batchId?: number;
      enrollmentId?: number;
      eventStatus?: string;
      dateFrom?: string;
      dateTo?: string;
    },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<SourceAttendanceAlertDto>> {
    if (filters.allowedBatchIds !== null && filters.allowedBatchIds.length === 0) {
      return { items: [], meta: buildMeta(pagination.page, pagination.limit, 0) };
    }
    const where: string[] = ["ne.event_type = 'absence'"];
    const params: unknown[] = [];
    if (filters.allowedBatchIds !== null) {
      where.push(`e.batch_id IN (${filters.allowedBatchIds.map(() => '?').join(',')})`);
      params.push(...filters.allowedBatchIds);
    }
    if (filters.batchId) {
      where.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.enrollmentId) {
      where.push('ne.enrollment_id = ?');
      params.push(filters.enrollmentId);
    }
    if (filters.eventStatus) {
      where.push('ne.status = ?');
      params.push(filters.eventStatus);
    }
    if (filters.dateFrom) {
      where.push('substr(ne.due_at, 1, 10) >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      where.push('substr(ne.due_at, 1, 10) <= ?');
      params.push(filters.dateTo);
    }

    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM notification_events ne
         JOIN enrollments e ON e.id = ne.enrollment_id
         WHERE ${whereSql}`,
      )
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT
           ne.id AS event_id, ne.enrollment_id, e.student_id, s.name AS student_name,
           e.batch_id, b.name AS batch_name, ne.source_id, ne.source_version, ne.due_at,
           ne.status AS event_status,
           (SELECT nd.status FROM notification_deliveries nd WHERE nd.event_id = ne.id ORDER BY nd.id DESC LIMIT 1) AS provider_delivery_status,
           m.id AS manual_dispatch_id, m.dispatch_status AS manual_dispatch_status,
           ar.status AS attendance_status,
           COALESCE(ses.attendance_date, substr(l.starts_at, 1, 10)) AS attendance_date,
           sub.name AS subject_name,
           CASE WHEN ses.lecture_id IS NULL THEN 1 ELSE 0 END AS is_standalone_daily,
           g.phone, g.verified_at, g.whatsapp_opt_in, g.id AS guardian_id
         FROM notification_events ne
         JOIN enrollments e ON e.id = ne.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         LEFT JOIN attendance_records ar ON ne.source_type = 'attendance_records' AND ar.id = ne.source_id
         LEFT JOIN attendance_sessions ses ON ses.id = ar.session_id
         LEFT JOIN lecture_schedules l ON l.id = ses.lecture_id
         LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         LEFT JOIN subjects sub ON sub.id = bs.subject_id
         LEFT JOIN student_guardians sg ON sg.student_id = e.student_id AND sg.is_primary = 1
         LEFT JOIN guardians g ON g.id = sg.guardian_id
         LEFT JOIN manual_whatsapp_dispatches m ON m.event_id = ne.id
         WHERE ${whereSql}
         ORDER BY ne.due_at DESC, ne.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<{
        event_id: number;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        batch_id: number;
        batch_name: string;
        source_id: number;
        source_version: number;
        due_at: string;
        event_status: string;
        provider_delivery_status: string | null;
        manual_dispatch_id: number | null;
        manual_dispatch_status: ManualDispatchStatus | null;
        attendance_status: string | null;
        attendance_date: string | null;
        subject_name: string | null;
        is_standalone_daily: number;
        phone: string | null;
        verified_at: string | null;
        whatsapp_opt_in: number | null;
        guardian_id: number | null;
      }>();

    const items: SourceAttendanceAlertDto[] = (rows.results ?? []).map((r) => ({
      eventId: r.event_id,
      enrollmentId: r.enrollment_id,
      studentId: r.student_id,
      studentName: r.student_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      sourceId: r.source_id,
      sourceVersion: r.source_version,
      dueAt: r.due_at,
      eventStatus: r.event_status,
      providerDeliveryStatus: r.provider_delivery_status,
      manualDispatchId: r.manual_dispatch_id,
      manualDispatchStatus: r.manual_dispatch_status,
      attendanceStatus: r.attendance_status,
      attendanceDate: r.attendance_date,
      subjectName: r.subject_name,
      isStandaloneDaily: r.is_standalone_daily === 1,
      recipientMasked: maskPhoneNumber(r.phone),
      eligibilityStatus: !r.guardian_id
        ? 'missing_guardian'
        : !r.phone
          ? 'missing_phone'
          : r.whatsapp_opt_in !== 1
            ? 'missing_consent'
            : !r.verified_at
              ? 'unverified_phone'
              : r.event_status === 'suppressed'
                ? 'suppressed'
                : 'eligible',
    }));

    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  async listResultNotifications(
    filters: {
      allowedBatchIds: number[] | null;
      batchId?: number;
      examId?: number;
      enrollmentId?: number;
      eventStatus?: string;
    },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<SourceResultNotificationDto>> {
    if (filters.allowedBatchIds !== null && filters.allowedBatchIds.length === 0) {
      return { items: [], meta: buildMeta(pagination.page, pagination.limit, 0) };
    }
    const where: string[] = ["ne.event_type = 'result'"];
    const params: unknown[] = [];
    if (filters.allowedBatchIds !== null) {
      where.push(`e.batch_id IN (${filters.allowedBatchIds.map(() => '?').join(',')})`);
      params.push(...filters.allowedBatchIds);
    }
    if (filters.batchId) {
      where.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.enrollmentId) {
      where.push('ne.enrollment_id = ?');
      params.push(filters.enrollmentId);
    }
    if (filters.examId) {
      where.push('es.exam_id = ?');
      params.push(filters.examId);
    }
    if (filters.eventStatus) {
      where.push('ne.status = ?');
      params.push(filters.eventStatus);
    }

    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM notification_events ne
         JOIN enrollments e ON e.id = ne.enrollment_id
         LEFT JOIN result_publications rp ON ne.source_type = 'result_publications' AND rp.id = ne.source_id
         LEFT JOIN exam_subjects es ON es.id = rp.exam_subject_id
         WHERE ${whereSql}`,
      )
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT
           ne.id AS event_id, ne.enrollment_id, e.student_id, s.name AS student_name,
           e.batch_id, b.name AS batch_name, ne.source_id, ne.source_version, ne.due_at,
           ne.status AS event_status,
           (SELECT nd.status FROM notification_deliveries nd WHERE nd.event_id = ne.id ORDER BY nd.id DESC LIMIT 1) AS provider_delivery_status,
           m.id AS manual_dispatch_id, m.dispatch_status AS manual_dispatch_status,
           x.title AS exam_title, sub.name AS subject_name, rp.status AS publication_status, rp.release_at,
           g.phone, g.verified_at, g.whatsapp_opt_in, g.id AS guardian_id
         FROM notification_events ne
         JOIN enrollments e ON e.id = ne.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         LEFT JOIN result_publications rp ON ne.source_type = 'result_publications' AND rp.id = ne.source_id
         LEFT JOIN exam_subjects es ON es.id = rp.exam_subject_id
         LEFT JOIN examinations x ON x.id = es.exam_id
         LEFT JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         LEFT JOIN subjects sub ON sub.id = bs.subject_id
         LEFT JOIN student_guardians sg ON sg.student_id = e.student_id AND sg.is_primary = 1
         LEFT JOIN guardians g ON g.id = sg.guardian_id
         LEFT JOIN manual_whatsapp_dispatches m ON m.event_id = ne.id
         WHERE ${whereSql}
         ORDER BY ne.due_at DESC, ne.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<{
        event_id: number;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        batch_id: number;
        batch_name: string;
        source_id: number;
        source_version: number;
        due_at: string;
        event_status: string;
        provider_delivery_status: string | null;
        manual_dispatch_id: number | null;
        manual_dispatch_status: ManualDispatchStatus | null;
        exam_title: string | null;
        subject_name: string | null;
        publication_status: string | null;
        release_at: string | null;
        phone: string | null;
        verified_at: string | null;
        whatsapp_opt_in: number | null;
        guardian_id: number | null;
      }>();

    const items: SourceResultNotificationDto[] = (rows.results ?? []).map((r) => ({
      eventId: r.event_id,
      enrollmentId: r.enrollment_id,
      studentId: r.student_id,
      studentName: r.student_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      sourceId: r.source_id,
      sourceVersion: r.source_version,
      dueAt: r.due_at,
      eventStatus: r.event_status,
      providerDeliveryStatus: r.provider_delivery_status,
      manualDispatchId: r.manual_dispatch_id,
      manualDispatchStatus: r.manual_dispatch_status,
      examTitle: r.exam_title,
      subjectName: r.subject_name,
      publicationStatus: r.publication_status,
      releaseAt: r.release_at,
      recipientMasked: maskPhoneNumber(r.phone),
      eligibilityStatus: !r.guardian_id
        ? 'missing_guardian'
        : !r.phone
          ? 'missing_phone'
          : r.whatsapp_opt_in !== 1
            ? 'missing_consent'
            : !r.verified_at
              ? 'unverified_phone'
              : r.event_status === 'suppressed'
                ? 'suppressed'
                : 'eligible',
    }));

    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  async listFeeReminderCandidates(
    filters: {
      batchId?: number;
      enrollmentId?: number;
      installmentStatus?: string;
      dueBefore?: string;
      installmentIds?: number[];
    },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<FeeReminderCandidateDto>> {
    const where: string[] = ["sfp.status = 'active'", 'vb.outstanding_paise > 0'];
    const params: unknown[] = [];
    if (filters.batchId) {
      where.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.enrollmentId) {
      where.push('sfp.enrollment_id = ?');
      params.push(filters.enrollmentId);
    }
    if (filters.installmentStatus) {
      where.push('vb.status = ?');
      params.push(filters.installmentStatus);
    }
    if (filters.dueBefore) {
      where.push('vb.due_date <= ?');
      params.push(filters.dueBefore);
    }
    if (filters.installmentIds && filters.installmentIds.length > 0) {
      where.push(`vb.installment_id IN (${filters.installmentIds.map(() => '?').join(',')})`);
      params.push(...filters.installmentIds);
    }

    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM v_installment_balance vb
         JOIN student_fee_plans sfp ON sfp.id = vb.student_fee_plan_id
         JOIN enrollments e ON e.id = sfp.enrollment_id
         WHERE ${whereSql}`,
      )
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT
           vb.installment_id, vb.student_fee_plan_id, sfp.enrollment_id,
           e.student_id, s.name AS student_name, e.batch_id, b.name AS batch_name,
           vb.sequence, vb.due_date, vb.amount_paise, vb.paid_paise, vb.outstanding_paise,
           vb.status AS installment_status,
           g.id AS guardian_id, g.name AS guardian_name, g.phone, g.verified_at, g.whatsapp_opt_in,
           (SELECT m.id FROM manual_whatsapp_dispatches m
            WHERE m.message_type = 'fee_due' AND m.source_type = 'fee_installments'
              AND m.source_id = vb.installment_id AND m.enrollment_id = sfp.enrollment_id
            ORDER BY m.id DESC LIMIT 1) AS latest_dispatch_id,
           (SELECT m.dispatch_status FROM manual_whatsapp_dispatches m
            WHERE m.message_type = 'fee_due' AND m.source_type = 'fee_installments'
              AND m.source_id = vb.installment_id AND m.enrollment_id = sfp.enrollment_id
            ORDER BY m.id DESC LIMIT 1) AS latest_dispatch_status
         FROM v_installment_balance vb
         JOIN student_fee_plans sfp ON sfp.id = vb.student_fee_plan_id
         JOIN enrollments e ON e.id = sfp.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         LEFT JOIN student_guardians sg ON sg.student_id = e.student_id AND sg.is_primary = 1
         LEFT JOIN guardians g ON g.id = sg.guardian_id
         WHERE ${whereSql}
         ORDER BY vb.due_date ASC, vb.outstanding_paise DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<{
        installment_id: number;
        student_fee_plan_id: number;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        batch_id: number;
        batch_name: string;
        sequence: number;
        due_date: string;
        amount_paise: number;
        paid_paise: number;
        outstanding_paise: number;
        installment_status: string;
        guardian_id: number | null;
        guardian_name: string | null;
        phone: string | null;
        verified_at: string | null;
        whatsapp_opt_in: number | null;
        latest_dispatch_id: number | null;
        latest_dispatch_status: ManualDispatchStatus | null;
      }>();

    const items: FeeReminderCandidateDto[] = (rows.results ?? []).map((r) => ({
      installmentId: r.installment_id,
      studentFeePlanId: r.student_fee_plan_id,
      enrollmentId: r.enrollment_id,
      studentId: r.student_id,
      studentName: r.student_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      sequence: r.sequence,
      dueDate: r.due_date,
      amountPaise: r.amount_paise,
      paidPaise: r.paid_paise,
      outstandingPaise: r.outstanding_paise,
      installmentStatus: r.installment_status,
      guardianId: r.guardian_id,
      guardianName: r.guardian_name,
      recipientMasked: maskPhoneNumber(r.phone),
      eligibilityStatus: !r.guardian_id
        ? 'missing_guardian'
        : !r.phone
          ? 'missing_phone'
          : r.whatsapp_opt_in !== 1
            ? 'missing_consent'
            : !r.verified_at
              ? 'unverified_phone'
              : 'eligible',
      latestManualDispatchId: r.latest_dispatch_id,
      latestManualDispatchStatus: r.latest_dispatch_status,
    }));

    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  // -------------------------------------------------------------------------
  // Notices & Batch Broadcast Queue
  // -------------------------------------------------------------------------

  async listNotices(
    filters: {
      allowedBatchIds: number[] | null;
      onlyPublished: boolean;
      status?: NoticeStatus;
      batchId?: number;
      search?: string;
    },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<NoticeSummaryItem>> {
    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    if (filters.onlyPublished) {
      where.push("n.status = 'published'");
    } else if (filters.status) {
      where.push('n.status = ?');
      params.push(filters.status);
    }
    if (filters.allowedBatchIds !== null) {
      if (filters.allowedBatchIds.length === 0) {
        where.push("n.audience_type = 'all_active'");
      } else {
        where.push(
          `(n.audience_type = 'all_active' OR EXISTS (SELECT 1 FROM notice_recipients nr WHERE nr.notice_id = n.id AND nr.batch_id IN (${filters.allowedBatchIds.map(() => '?').join(',')})))`,
        );
        params.push(...filters.allowedBatchIds);
      }
    }
    if (filters.batchId) {
      where.push(
        "(n.audience_type = 'all_active' OR EXISTS (SELECT 1 FROM notice_recipients nr WHERE nr.notice_id = n.id AND nr.batch_id = ?))",
      );
      params.push(filters.batchId);
    }
    if (filters.search) {
      where.push('(n.title LIKE ? OR n.body LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like);
    }

    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total FROM notices n WHERE ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT n.id, n.author_id, u.full_name AS author_name, n.title, n.body,
                n.status, n.audience_type, n.scheduled_at, n.published_at, n.created_at
         FROM notices n
         JOIN users u ON u.id = n.author_id
         WHERE ${whereSql}
         ORDER BY COALESCE(n.published_at, n.created_at) DESC, n.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<{
        id: number;
        author_id: number;
        author_name: string;
        title: string;
        body: string;
        status: NoticeStatus;
        audience_type: NoticeAudienceType;
        scheduled_at: string | null;
        published_at: string | null;
        created_at: string | null;
      }>();

    const items = await this.attachNoticeBatches(rows.results ?? []);
    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  private async attachNoticeBatches(
    rows: Array<{
      id: number;
      author_id: number;
      author_name: string;
      title: string;
      body: string;
      status: NoticeStatus;
      audience_type: NoticeAudienceType;
      scheduled_at: string | null;
      published_at: string | null;
      created_at: string | null;
    }>,
  ): Promise<NoticeSummaryItem[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const recRes = await this.db
      .prepare(
        `SELECT nr.notice_id, nr.batch_id, b.name AS batch_name
         FROM notice_recipients nr
         JOIN batches b ON b.id = nr.batch_id
         WHERE nr.notice_id IN (${ids.map(() => '?').join(',')})
         ORDER BY b.name`,
      )
      .bind(...ids)
      .all<{ notice_id: number; batch_id: number; batch_name: string }>();

    const map = new Map<number, { ids: number[]; names: string[] }>();
    for (const rec of recRes.results ?? []) {
      const bucket = map.get(rec.notice_id) ?? { ids: [], names: [] };
      bucket.ids.push(rec.batch_id);
      bucket.names.push(rec.batch_name);
      map.set(rec.notice_id, bucket);
    }

    return rows.map((r) => ({
      id: r.id,
      authorId: r.author_id,
      authorName: r.author_name,
      title: r.title,
      body: r.body,
      status: r.status,
      audienceType: r.audience_type,
      scheduledAt: r.scheduled_at,
      publishedAt: r.published_at,
      createdAt: r.created_at,
      batchIds: map.get(r.id)?.ids ?? [],
      batchNames: map.get(r.id)?.names ?? [],
    }));
  }

  async getNoticeById(noticeId: number): Promise<NoticeSummaryItem | null> {
    const row = await this.db
      .prepare(
        `SELECT n.id, n.author_id, u.full_name AS author_name, n.title, n.body,
                n.status, n.audience_type, n.scheduled_at, n.published_at, n.created_at
         FROM notices n
         JOIN users u ON u.id = n.author_id
         WHERE n.id = ? LIMIT 1`,
      )
      .bind(noticeId)
      .first<{
        id: number;
        author_id: number;
        author_name: string;
        title: string;
        body: string;
        status: NoticeStatus;
        audience_type: NoticeAudienceType;
        scheduled_at: string | null;
        published_at: string | null;
        created_at: string | null;
      }>();
    if (!row) return null;
    const [enriched] = await this.attachNoticeBatches([row]);
    return enriched;
  }

  async createNotice(input: {
    authorId: number;
    title: string;
    body: string;
    audienceType: NoticeAudienceType;
    batchIds: number[];
    scheduledAt: string | null;
  }): Promise<number> {
    const ts = nowUtcIso();
    const res = await this.db
      .prepare(
        `INSERT INTO notices (author_id, title, body, status, audience_type, scheduled_at, published_at, created_at)
         VALUES (?, ?, ?, 'draft', ?, ?, NULL, ?)`,
      )
      .bind(input.authorId, input.title, input.body, input.audienceType, input.scheduledAt, ts)
      .run();
    const noticeId = Number(res.meta.last_row_id);
    if (input.audienceType === 'batch' && input.batchIds.length > 0) {
      const uniqueBatches = Array.from(new Set(input.batchIds));
      await this.db.batch(
        uniqueBatches.map((bid) =>
          this.db.prepare('INSERT OR IGNORE INTO notice_recipients (notice_id, batch_id) VALUES (?, ?)').bind(noticeId, bid),
        ),
      );
    }
    return noticeId;
  }

  async updateNotice(
    noticeId: number,
    fields: {
      title?: string;
      body?: string;
      audienceType?: NoticeAudienceType;
      scheduledAt?: string | null;
      batchIds?: number[];
    },
  ): Promise<void> {
    const sets: string[] = [];
    const params: unknown[] = [];
    if (fields.title !== undefined) {
      sets.push('title = ?');
      params.push(fields.title);
    }
    if (fields.body !== undefined) {
      sets.push('body = ?');
      params.push(fields.body);
    }
    if (fields.audienceType !== undefined) {
      sets.push('audience_type = ?');
      params.push(fields.audienceType);
    }
    if (fields.scheduledAt !== undefined) {
      sets.push('scheduled_at = ?');
      params.push(fields.scheduledAt);
    }
    if (sets.length > 0) {
      params.push(noticeId);
      await this.db.prepare(`UPDATE notices SET ${sets.join(', ')} WHERE id = ?`).bind(...params).run();
    }
    if (fields.batchIds !== undefined) {
      await this.db.prepare('DELETE FROM notice_recipients WHERE notice_id = ?').bind(noticeId).run();
      const uniqueBatches = Array.from(new Set(fields.batchIds));
      if (uniqueBatches.length > 0) {
        await this.db.batch(
          uniqueBatches.map((bid) =>
            this.db.prepare('INSERT OR IGNORE INTO notice_recipients (notice_id, batch_id) VALUES (?, ?)').bind(noticeId, bid),
          ),
        );
      }
    }
  }

  async setNoticeStatus(noticeId: number, status: NoticeStatus, publishedAt?: string | null): Promise<void> {
    if (publishedAt !== undefined) {
      await this.db
        .prepare('UPDATE notices SET status = ?, published_at = ? WHERE id = ?')
        .bind(status, publishedAt, noticeId)
        .run();
    } else {
      await this.db.prepare('UPDATE notices SET status = ? WHERE id = ?').bind(status, noticeId).run();
    }
  }

  async getNoticeProgress(noticeId: number, status: NoticeStatus): Promise<NoticeProgress> {
    const res = await this.db
      .prepare(
        `SELECT dispatch_status, eligibility_status, COUNT(*) AS cnt
         FROM manual_whatsapp_dispatches
         WHERE notice_id = ?
         GROUP BY dispatch_status, eligibility_status`,
      )
      .bind(noticeId)
      .all<{ dispatch_status: ManualDispatchStatus; eligibility_status: RecipientEligibilityStatus; cnt: number }>();

    const p: NoticeProgress = {
      noticeId,
      status,
      totalRecipients: 0,
      eligibleRecipients: 0,
      ineligibleRecipients: 0,
      ready: 0,
      scheduled: 0,
      linkGenerated: 0,
      manuallySent: 0,
      skipped: 0,
      failed: 0,
      cancelled: 0,
      suppressed: 0,
      pendingCount: 0,
      completionPercent: 0,
    };

    for (const r of res.results ?? []) {
      p.totalRecipients += r.cnt;
      if (r.eligibility_status === 'eligible') p.eligibleRecipients += r.cnt;
      else p.ineligibleRecipients += r.cnt;

      if (r.dispatch_status === 'READY') p.ready += r.cnt;
      else if (r.dispatch_status === 'SCHEDULED') p.scheduled += r.cnt;
      else if (r.dispatch_status === 'LINK_GENERATED') p.linkGenerated += r.cnt;
      else if (r.dispatch_status === 'MANUALLY_SENT') p.manuallySent += r.cnt;
      else if (r.dispatch_status === 'SKIPPED') p.skipped += r.cnt;
      else if (r.dispatch_status === 'FAILED') p.failed += r.cnt;
      else if (r.dispatch_status === 'CANCELLED') p.cancelled += r.cnt;
      else if (r.dispatch_status === 'SUPPRESSED') p.suppressed += r.cnt;
    }

    p.pendingCount = p.ready + p.scheduled + p.linkGenerated;
    const processed = p.manuallySent + p.skipped + p.cancelled + p.suppressed;
    p.completionPercent = p.totalRecipients > 0 ? Math.round((processed / p.totalRecipients) * 1000) / 10 : 0;
    return p;
  }

  async getNextNoticeRecipient(noticeId: number): Promise<ManualDispatchRecord | null> {
    const row = await this.db
      .prepare(
        `${DISPATCH_SELECT_FROM}
         WHERE m.notice_id = ?
           AND m.dispatch_status IN ('READY', 'LINK_GENERATED')
           AND m.eligibility_status = 'eligible'
         ORDER BY CASE m.dispatch_status WHEN 'READY' THEN 1 ELSE 2 END, m.id ASC
         LIMIT 1`,
      )
      .bind(noticeId)
      .first<RawManualDispatchRow>();
    return row ? mapManualDispatchRow(row) : null;
  }

  // -------------------------------------------------------------------------
  // Notification Templates
  // -------------------------------------------------------------------------

  private mapTemplateRow(r: {
    id: number;
    code: string;
    category: string | null;
    title: string | null;
    language: string;
    body: string;
    status: TemplateStatus;
    updated_at: string | null;
  }): NotificationTemplateDto {
    const category = r.category ?? r.code;
    return {
      id: r.id,
      code: r.code,
      category,
      title: r.title,
      language: r.language,
      body: r.body,
      status: r.status,
      updatedAt: r.updated_at,
      allowedVariables: getAllowedVariables(category),
    };
  }

  async listTemplates(
    filters: { category?: string; language?: string; status?: TemplateStatus },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<NotificationTemplateDto>> {
    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    if (filters.category) {
      where.push('COALESCE(category, code) = ?');
      params.push(filters.category);
    }
    if (filters.language) {
      where.push('language = ?');
      params.push(filters.language);
    }
    if (filters.status) {
      where.push('status = ?');
      params.push(filters.status);
    }
    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total FROM notification_templates WHERE ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT id, code, category, title, language, body, status, updated_at
         FROM notification_templates
         WHERE ${whereSql}
         ORDER BY code ASC, language ASC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<{
        id: number;
        code: string;
        category: string | null;
        title: string | null;
        language: string;
        body: string;
        status: TemplateStatus;
        updated_at: string | null;
      }>();

    return {
      items: (rows.results ?? []).map((r) => this.mapTemplateRow(r)),
      meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0),
    };
  }

  async getTemplateById(id: number): Promise<NotificationTemplateDto | null> {
    const row = await this.db
      .prepare(
        `SELECT id, code, category, title, language, body, status, updated_at
         FROM notification_templates WHERE id = ? LIMIT 1`,
      )
      .bind(id)
      .first<{
        id: number;
        code: string;
        category: string | null;
        title: string | null;
        language: string;
        body: string;
        status: TemplateStatus;
        updated_at: string | null;
      }>();
    return row ? this.mapTemplateRow(row) : null;
  }

  async getApprovedTemplate(codeOrCategory: string, language: string): Promise<NotificationTemplateDto | null> {
    const row = await this.db
      .prepare(
        `SELECT id, code, category, title, language, body, status, updated_at
         FROM notification_templates
         WHERE (code = ? OR category = ?) AND language = ? AND status = 'approved'
         ORDER BY id ASC LIMIT 1`,
      )
      .bind(codeOrCategory, codeOrCategory, language)
      .first<{
        id: number;
        code: string;
        category: string | null;
        title: string | null;
        language: string;
        body: string;
        status: TemplateStatus;
        updated_at: string | null;
      }>();
    return row ? this.mapTemplateRow(row) : null;
  }

  async createTemplate(input: {
    code: string;
    category: string;
    title: string | null;
    language: string;
    body: string;
    status: TemplateStatus;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO notification_templates (code, category, title, language, body, status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(input.code, input.category, input.title, input.language, input.body, input.status, nowUtcIso())
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateTemplate(
    id: number,
    fields: { title?: string | null; body?: string; status?: TemplateStatus; category?: string },
  ): Promise<void> {
    const sets = ['updated_at = ?'];
    const params: unknown[] = [nowUtcIso()];
    if (fields.title !== undefined) {
      sets.push('title = ?');
      params.push(fields.title);
    }
    if (fields.body !== undefined) {
      sets.push('body = ?');
      params.push(fields.body);
    }
    if (fields.status !== undefined) {
      sets.push('status = ?');
      params.push(fields.status);
    }
    if (fields.category !== undefined) {
      sets.push('category = ?');
      params.push(fields.category);
    }
    params.push(id);
    await this.db.prepare(`UPDATE notification_templates SET ${sets.join(', ')} WHERE id = ?`).bind(...params).run();
  }

  // -------------------------------------------------------------------------
  // PTM Events, Slots & Bookings
  // -------------------------------------------------------------------------

  async listPtmEvents(
    filters: {
      allowedBatchIds: number[] | null;
      batchId?: number;
      status?: PtmEventStatus;
      dateFrom?: string;
      dateTo?: string;
    },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<PtmEventDto>> {
    if (filters.allowedBatchIds !== null && filters.allowedBatchIds.length === 0) {
      return { items: [], meta: buildMeta(pagination.page, pagination.limit, 0) };
    }
    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    if (filters.allowedBatchIds !== null) {
      where.push(`p.batch_id IN (${filters.allowedBatchIds.map(() => '?').join(',')})`);
      params.push(...filters.allowedBatchIds);
    }
    if (filters.batchId) {
      where.push('p.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.status) {
      where.push('p.status = ?');
      params.push(filters.status);
    }
    if (filters.dateFrom) {
      where.push('p.event_date >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      where.push('p.event_date <= ?');
      params.push(filters.dateTo);
    }

    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total FROM ptm_events p WHERE ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT
           p.id, p.batch_id, b.name AS batch_name, p.title, p.event_date,
           p.location, p.instructions, p.status, p.slot_duration_minutes,
           (SELECT COUNT(*) FROM ptm_slots sl WHERE sl.ptm_id = p.id) AS total_slots,
           (SELECT COUNT(*) FROM ptm_bookings bk
            JOIN ptm_slots sl ON sl.id = bk.slot_id
            WHERE sl.ptm_id = p.id AND bk.status IN ('confirmed','completed')) AS booked_slots
         FROM ptm_events p
         JOIN batches b ON b.id = p.batch_id
         WHERE ${whereSql}
         ORDER BY p.event_date DESC, p.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<{
        id: number;
        batch_id: number;
        batch_name: string;
        title: string;
        event_date: string;
        location: string | null;
        instructions: string | null;
        status: PtmEventStatus;
        slot_duration_minutes: number;
        total_slots: number;
        booked_slots: number;
      }>();

    const items: PtmEventDto[] = (rows.results ?? []).map((r) => ({
      id: r.id,
      batchId: r.batch_id,
      batchName: r.batch_name,
      title: r.title,
      eventDate: r.event_date,
      location: r.location,
      instructions: r.instructions,
      status: r.status,
      slotDurationMinutes: r.slot_duration_minutes,
      totalSlots: r.total_slots,
      bookedSlots: r.booked_slots,
      availableSlots: Math.max(0, r.total_slots - r.booked_slots),
    }));

    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  async getPtmEventById(ptmId: number): Promise<PtmEventDto | null> {
    const r = await this.db
      .prepare(
        `SELECT
           p.id, p.batch_id, b.name AS batch_name, p.title, p.event_date,
           p.location, p.instructions, p.status, p.slot_duration_minutes,
           (SELECT COUNT(*) FROM ptm_slots sl WHERE sl.ptm_id = p.id) AS total_slots,
           (SELECT COUNT(*) FROM ptm_bookings bk
            JOIN ptm_slots sl ON sl.id = bk.slot_id
            WHERE sl.ptm_id = p.id AND bk.status IN ('confirmed','completed')) AS booked_slots
         FROM ptm_events p
         JOIN batches b ON b.id = p.batch_id
         WHERE p.id = ? LIMIT 1`,
      )
      .bind(ptmId)
      .first<{
        id: number;
        batch_id: number;
        batch_name: string;
        title: string;
        event_date: string;
        location: string | null;
        instructions: string | null;
        status: PtmEventStatus;
        slot_duration_minutes: number;
        total_slots: number;
        booked_slots: number;
      }>();
    if (!r) return null;
    return {
      id: r.id,
      batchId: r.batch_id,
      batchName: r.batch_name,
      title: r.title,
      eventDate: r.event_date,
      location: r.location,
      instructions: r.instructions,
      status: r.status,
      slotDurationMinutes: r.slot_duration_minutes,
      totalSlots: r.total_slots,
      bookedSlots: r.booked_slots,
      availableSlots: Math.max(0, r.total_slots - r.booked_slots),
    };
  }

  async createPtmEvent(input: {
    batchId: number;
    title: string;
    eventDate: string;
    location: string | null;
    instructions: string | null;
    slotDurationMinutes: number;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO ptm_events (batch_id, title, event_date, location, instructions, status, slot_duration_minutes)
         VALUES (?, ?, ?, ?, ?, 'scheduled', ?)`,
      )
      .bind(input.batchId, input.title, input.eventDate, input.location, input.instructions, input.slotDurationMinutes)
      .run();
    return Number(res.meta.last_row_id);
  }

  async updatePtmEvent(
    ptmId: number,
    fields: {
      title?: string;
      eventDate?: string;
      location?: string | null;
      instructions?: string | null;
      status?: PtmEventStatus;
      slotDurationMinutes?: number;
    },
  ): Promise<void> {
    const sets: string[] = [];
    const params: unknown[] = [];
    if (fields.title !== undefined) {
      sets.push('title = ?');
      params.push(fields.title);
    }
    if (fields.eventDate !== undefined) {
      sets.push('event_date = ?');
      params.push(fields.eventDate);
    }
    if (fields.location !== undefined) {
      sets.push('location = ?');
      params.push(fields.location);
    }
    if (fields.instructions !== undefined) {
      sets.push('instructions = ?');
      params.push(fields.instructions);
    }
    if (fields.status !== undefined) {
      sets.push('status = ?');
      params.push(fields.status);
    }
    if (fields.slotDurationMinutes !== undefined) {
      sets.push('slot_duration_minutes = ?');
      params.push(fields.slotDurationMinutes);
    }
    if (sets.length === 0) return;
    params.push(ptmId);
    await this.db.prepare(`UPDATE ptm_events SET ${sets.join(', ')} WHERE id = ?`).bind(...params).run();
  }

  async hasTeacherScheduleConflict(teacherId: number, startsAt: string, endsAt: string): Promise<string | null> {
    const lecture = await this.db
      .prepare(
        `SELECT id, starts_at, ends_at FROM lecture_schedules
         WHERE teacher_id = ? AND status = 'scheduled'
           AND starts_at < ? AND ends_at > ?
         LIMIT 1`,
      )
      .bind(teacherId, endsAt, startsAt)
      .first<{ id: number }>();
    if (lecture) return `Teacher has a scheduled lecture (#${lecture.id}) overlapping this slot`;

    const slot = await this.db
      .prepare(
        `SELECT id FROM ptm_slots
         WHERE teacher_id = ? AND starts_at < ? AND ends_at > ?
         LIMIT 1`,
      )
      .bind(teacherId, endsAt, startsAt)
      .first<{ id: number }>();
    if (slot) return `Teacher already has a PTM slot (#${slot.id}) overlapping this time`;
    return null;
  }

  async createPtmSlot(ptmId: number, teacherId: number, startsAt: string, endsAt: string): Promise<number> {
    const res = await this.db
      .prepare('INSERT INTO ptm_slots (ptm_id, teacher_id, starts_at, ends_at) VALUES (?, ?, ?, ?)')
      .bind(ptmId, teacherId, startsAt, endsAt)
      .run();
    return Number(res.meta.last_row_id);
  }

  async listPtmSlots(ptmId: number, teacherId?: number): Promise<PtmSlotDto[]> {
    const tClause = teacherId ? 'AND sl.teacher_id = ?' : '';
    const params: unknown[] = teacherId ? [ptmId, teacherId] : [ptmId];
    const rows = await this.db
      .prepare(
        `SELECT
           sl.id, sl.ptm_id, sl.teacher_id, u.full_name AS teacher_name,
           sl.starts_at, sl.ends_at,
           bk.id AS booking_id, bk.status AS booking_status
         FROM ptm_slots sl
         JOIN teachers t ON t.id = sl.teacher_id
         JOIN users u ON u.id = t.user_id
         LEFT JOIN ptm_bookings bk ON bk.slot_id = sl.id AND bk.status IN ('confirmed', 'completed')
         WHERE sl.ptm_id = ? ${tClause}
         ORDER BY sl.starts_at ASC, sl.id ASC`,
      )
      .bind(...params)
      .all<{
        id: number;
        ptm_id: number;
        teacher_id: number;
        teacher_name: string;
        starts_at: string;
        ends_at: string;
        booking_id: number | null;
        booking_status: PtmBookingStatus | null;
      }>();

    return (rows.results ?? []).map((r) => ({
      id: r.id,
      ptmId: r.ptm_id,
      teacherId: r.teacher_id,
      teacherName: r.teacher_name,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      isBooked: r.booking_id !== null,
      bookingId: r.booking_id,
      bookingStatus: r.booking_status,
    }));
  }

  async getPtmSlotById(slotId: number) {
    return this.db
      .prepare(
        `SELECT sl.id, sl.ptm_id, sl.teacher_id, u.full_name AS teacher_name,
                sl.starts_at, sl.ends_at, p.batch_id, p.title AS ptm_title,
                p.event_date, p.location, p.instructions, p.status AS event_status,
                (SELECT bk.id FROM ptm_bookings bk WHERE bk.slot_id = sl.id AND bk.status IN ('confirmed','completed') LIMIT 1) AS active_booking_id
         FROM ptm_slots sl
         JOIN ptm_events p ON p.id = sl.ptm_id
         JOIN teachers t ON t.id = sl.teacher_id
         JOIN users u ON u.id = t.user_id
         WHERE sl.id = ? LIMIT 1`,
      )
      .bind(slotId)
      .first<{
        id: number;
        ptm_id: number;
        teacher_id: number;
        teacher_name: string;
        starts_at: string;
        ends_at: string;
        batch_id: number;
        ptm_title: string;
        event_date: string;
        location: string | null;
        instructions: string | null;
        event_status: PtmEventStatus;
        active_booking_id: number | null;
      }>();
  }

  async getPtmBookingById(bookingId: number): Promise<PtmBookingDto | null> {
    const r = await this.db
      .prepare(
        `SELECT
           bk.id, bk.slot_id, sl.ptm_id, p.title AS ptm_title, p.event_date,
           sl.starts_at, sl.ends_at, sl.teacher_id, u.full_name AS teacher_name,
           p.batch_id, b.name AS batch_name, bk.enrollment_id,
           e.student_id, s.name AS student_name,
           bk.guardian_id, g.name AS guardian_name, g.phone, bk.status
         FROM ptm_bookings bk
         JOIN ptm_slots sl ON sl.id = bk.slot_id
         JOIN ptm_events p ON p.id = sl.ptm_id
         JOIN batches b ON b.id = p.batch_id
         JOIN teachers t ON t.id = sl.teacher_id
         JOIN users u ON u.id = t.user_id
         JOIN enrollments e ON e.id = bk.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN guardians g ON g.id = bk.guardian_id
         WHERE bk.id = ? LIMIT 1`,
      )
      .bind(bookingId)
      .first<{
        id: number;
        slot_id: number;
        ptm_id: number;
        ptm_title: string;
        event_date: string;
        starts_at: string;
        ends_at: string;
        teacher_id: number;
        teacher_name: string;
        batch_id: number;
        batch_name: string;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        guardian_id: number;
        guardian_name: string;
        phone: string | null;
        status: PtmBookingStatus;
      }>();
    if (!r) return null;
    return {
      id: r.id,
      slotId: r.slot_id,
      ptmId: r.ptm_id,
      ptmTitle: r.ptm_title,
      eventDate: r.event_date,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      teacherId: r.teacher_id,
      teacherName: r.teacher_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      enrollmentId: r.enrollment_id,
      studentId: r.student_id,
      studentName: r.student_name,
      guardianId: r.guardian_id,
      guardianName: r.guardian_name,
      recipientMasked: maskPhoneNumber(r.phone),
      status: r.status,
    };
  }

  async listPtmBookings(
    ptmId: number,
    filters: { status?: PtmBookingStatus; teacherId?: number; studentId?: number },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<PtmBookingDto>> {
    const where: string[] = ['sl.ptm_id = ?'];
    const params: unknown[] = [ptmId];
    if (filters.status) {
      where.push('bk.status = ?');
      params.push(filters.status);
    }
    if (filters.teacherId) {
      where.push('sl.teacher_id = ?');
      params.push(filters.teacherId);
    }
    if (filters.studentId) {
      where.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    const whereSql = where.join(' AND ');
    const countRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM ptm_bookings bk
         JOIN ptm_slots sl ON sl.id = bk.slot_id
         JOIN enrollments e ON e.id = bk.enrollment_id
         WHERE ${whereSql}`,
      )
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT
           bk.id, bk.slot_id, sl.ptm_id, p.title AS ptm_title, p.event_date,
           sl.starts_at, sl.ends_at, sl.teacher_id, u.full_name AS teacher_name,
           p.batch_id, b.name AS batch_name, bk.enrollment_id,
           e.student_id, s.name AS student_name,
           bk.guardian_id, g.name AS guardian_name, g.phone, bk.status
         FROM ptm_bookings bk
         JOIN ptm_slots sl ON sl.id = bk.slot_id
         JOIN ptm_events p ON p.id = sl.ptm_id
         JOIN batches b ON b.id = p.batch_id
         JOIN teachers t ON t.id = sl.teacher_id
         JOIN users u ON u.id = t.user_id
         JOIN enrollments e ON e.id = bk.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN guardians g ON g.id = bk.guardian_id
         WHERE ${whereSql}
         ORDER BY sl.starts_at ASC, bk.id ASC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, pagination.limit, offset)
      .all<{
        id: number;
        slot_id: number;
        ptm_id: number;
        ptm_title: string;
        event_date: string;
        starts_at: string;
        ends_at: string;
        teacher_id: number;
        teacher_name: string;
        batch_id: number;
        batch_name: string;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        guardian_id: number;
        guardian_name: string;
        phone: string | null;
        status: PtmBookingStatus;
      }>();

    const items: PtmBookingDto[] = (rows.results ?? []).map((r) => ({
      id: r.id,
      slotId: r.slot_id,
      ptmId: r.ptm_id,
      ptmTitle: r.ptm_title,
      eventDate: r.event_date,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      teacherId: r.teacher_id,
      teacherName: r.teacher_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      enrollmentId: r.enrollment_id,
      studentId: r.student_id,
      studentName: r.student_name,
      guardianId: r.guardian_id,
      guardianName: r.guardian_name,
      recipientMasked: maskPhoneNumber(r.phone),
      status: r.status,
    }));

    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  async createPtmBooking(slotId: number, enrollmentId: number, guardianId: number): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO ptm_bookings (slot_id, enrollment_id, guardian_id, status)
         VALUES (?, ?, ?, 'confirmed')`,
      )
      .bind(slotId, enrollmentId, guardianId)
      .run();
    return Number(res.meta.last_row_id);
  }

  async updatePtmBookingStatus(bookingId: number, status: PtmBookingStatus): Promise<void> {
    await this.db.prepare('UPDATE ptm_bookings SET status = ? WHERE id = ?').bind(status, bookingId).run();
  }

  async updatePtmBookingSlot(bookingId: number, newSlotId: number): Promise<void> {
    await this.db.prepare('UPDATE ptm_bookings SET slot_id = ? WHERE id = ?').bind(newSlotId, bookingId).run();
  }

  async cancelOpenBookingsForPtmEvent(ptmId: number): Promise<number[]> {
    const existing = await this.db
      .prepare(
        `SELECT bk.id FROM ptm_bookings bk
         JOIN ptm_slots sl ON sl.id = bk.slot_id
         WHERE sl.ptm_id = ? AND bk.status = 'confirmed'`,
      )
      .bind(ptmId)
      .all<{ id: number }>();
    const ids = (existing.results ?? []).map((r) => r.id);
    if (ids.length > 0) {
      await this.db
        .prepare(
          `UPDATE ptm_bookings SET status = 'cancelled'
           WHERE id IN (${ids.map(() => '?').join(',')})`,
        )
        .bind(...ids)
        .run();
    }
    return ids;
  }

  // -------------------------------------------------------------------------
  // Unified History & Provider Event Counts
  // -------------------------------------------------------------------------

  async getProviderEventCounts(allowedBatchIds: number[] | null) {
    const counts = { suppressed: 0, pending: 0, processed: 0, cancelled: 0, failed: 0 };
    if (allowedBatchIds !== null && allowedBatchIds.length === 0) return counts;
    const filter =
      allowedBatchIds === null ? '' : `WHERE e.batch_id IN (${allowedBatchIds.map(() => '?').join(',')})`;
    const params = allowedBatchIds === null ? [] : allowedBatchIds;
    const rows = await this.db
      .prepare(
        `SELECT ne.status, COUNT(*) AS cnt
         FROM notification_events ne
         JOIN enrollments e ON e.id = ne.enrollment_id
         ${filter}
         GROUP BY ne.status`,
      )
      .bind(...params)
      .all<{ status: string; cnt: number }>();
    for (const r of rows.results ?? []) {
      if (r.status in counts) counts[r.status as keyof typeof counts] = r.cnt;
    }
    return counts;
  }

  async getNoticeStatusCounts() {
    const counts = { draft: 0, published: 0, archived: 0 };
    const rows = await this.db
      .prepare('SELECT status, COUNT(*) AS cnt FROM notices GROUP BY status')
      .all<{ status: NoticeStatus; cnt: number }>();
    for (const r of rows.results ?? []) {
      if (r.status in counts) counts[r.status] = r.cnt;
    }
    return counts;
  }

  async getTemplateStatusCounts() {
    const counts = { total: 0, approved: 0, draft: 0, disabled: 0 };
    const rows = await this.db
      .prepare('SELECT status, COUNT(*) AS cnt FROM notification_templates GROUP BY status')
      .all<{ status: TemplateStatus; cnt: number }>();
    for (const r of rows.results ?? []) {
      counts.total += r.cnt;
      if (r.status in counts) counts[r.status] = r.cnt;
    }
    return counts;
  }

  async getUpcomingPtmStats(allowedBatchIds: number[] | null, todayYmd: string) {
    if (allowedBatchIds !== null && allowedBatchIds.length === 0) {
      return { upcomingEvents: 0, confirmedBookings: 0 };
    }
    const filter =
      allowedBatchIds === null ? '' : `AND p.batch_id IN (${allowedBatchIds.map(() => '?').join(',')})`;
    const params = allowedBatchIds === null ? [todayYmd] : [todayYmd, ...allowedBatchIds];
    const eventsRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM ptm_events p
         WHERE p.status = 'scheduled' AND p.event_date >= ? ${filter}`,
      )
      .bind(...params)
      .first<{ cnt: number }>();
    const bookingsRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM ptm_bookings bk
         JOIN ptm_slots sl ON sl.id = bk.slot_id
         JOIN ptm_events p ON p.id = sl.ptm_id
         WHERE bk.status = 'confirmed' AND p.event_date >= ? ${filter}`,
      )
      .bind(...params)
      .first<{ cnt: number }>();
    return { upcomingEvents: eventsRow?.cnt ?? 0, confirmedBookings: bookingsRow?.cnt ?? 0 };
  }

  async listHistory(
    filters: {
      allowedBatchIds: number[] | null;
      recordSource: 'all' | 'manual_dispatch' | 'provider_event';
      messageType?: string;
      batchId?: number;
      enrollmentId?: number;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
    },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<UnifiedHistoryItemDto>> {
    if (filters.allowedBatchIds !== null && filters.allowedBatchIds.length === 0) {
      return { items: [], meta: buildMeta(pagination.page, pagination.limit, 0) };
    }

    const parts: string[] = [];
    const params: unknown[] = [];

    if (filters.recordSource === 'all' || filters.recordSource === 'manual_dispatch') {
      const mw: string[] = ['1=1'];
      if (filters.allowedBatchIds !== null) {
        mw.push(`e.batch_id IN (${filters.allowedBatchIds.map(() => '?').join(',')})`);
        params.push(...filters.allowedBatchIds);
      }
      if (filters.messageType) {
        mw.push('m.message_type = ?');
        params.push(filters.messageType);
      }
      if (filters.batchId) {
        mw.push('e.batch_id = ?');
        params.push(filters.batchId);
      }
      if (filters.enrollmentId) {
        mw.push('m.enrollment_id = ?');
        params.push(filters.enrollmentId);
      }
      if (filters.status) {
        mw.push('m.dispatch_status = ?');
        params.push(filters.status);
      }
      if (filters.dateFrom) {
        mw.push('substr(m.updated_at, 1, 10) >= ?');
        params.push(filters.dateFrom);
      }
      if (filters.dateTo) {
        mw.push('substr(m.updated_at, 1, 10) <= ?');
        params.push(filters.dateTo);
      }
      parts.push(`
        SELECT
          'manual_dispatch' AS record_source, m.id, m.event_id, m.message_type,
          m.enrollment_id, e.student_id, s.name AS student_name, e.batch_id, b.name AS batch_name,
          m.source_type, m.source_id, m.source_version, m.recipient_masked,
          m.dispatch_status AS manual_status, NULL AS provider_delivery_status, NULL AS event_status,
          m.scheduled_at, m.link_generated_at, m.confirmed_sent_at,
          substr(m.rendered_message, 1, 160) AS message_preview, m.updated_at
        FROM manual_whatsapp_dispatches m
        JOIN enrollments e ON e.id = m.enrollment_id
        JOIN students s ON s.id = e.student_id
        JOIN batches b ON b.id = e.batch_id
        WHERE ${mw.join(' AND ')}
      `);
    }

    if (filters.recordSource === 'all' || filters.recordSource === 'provider_event') {
      const pw: string[] = ['1=1'];
      if (filters.allowedBatchIds !== null) {
        pw.push(`e.batch_id IN (${filters.allowedBatchIds.map(() => '?').join(',')})`);
        params.push(...filters.allowedBatchIds);
      }
      if (filters.messageType) {
        pw.push('ne.event_type = ?');
        params.push(filters.messageType);
      }
      if (filters.batchId) {
        pw.push('e.batch_id = ?');
        params.push(filters.batchId);
      }
      if (filters.enrollmentId) {
        pw.push('ne.enrollment_id = ?');
        params.push(filters.enrollmentId);
      }
      if (filters.status) {
        pw.push('(ne.status = ? OR COALESCE(nd.status, \'\') = ?)');
        params.push(filters.status, filters.status);
      }
      if (filters.dateFrom) {
        pw.push('substr(ne.due_at, 1, 10) >= ?');
        params.push(filters.dateFrom);
      }
      if (filters.dateTo) {
        pw.push('substr(ne.due_at, 1, 10) <= ?');
        params.push(filters.dateTo);
      }
      parts.push(`
        SELECT
          'provider_event' AS record_source, ne.id, ne.id AS event_id, ne.event_type AS message_type,
          ne.enrollment_id, e.student_id, s.name AS student_name, e.batch_id, b.name AS batch_name,
          ne.source_type, ne.source_id, ne.source_version, NULL AS recipient_masked,
          NULL AS manual_status, nd.status AS provider_delivery_status, ne.status AS event_status,
          ne.due_at AS scheduled_at, NULL AS link_generated_at, NULL AS confirmed_sent_at,
          NULL AS message_preview, COALESCE(nd.updated_at, ne.due_at) AS updated_at
        FROM notification_events ne
        JOIN enrollments e ON e.id = ne.enrollment_id
        JOIN students s ON s.id = e.student_id
        JOIN batches b ON b.id = e.batch_id
        LEFT JOIN notification_deliveries nd ON nd.id = (
          SELECT d2.id FROM notification_deliveries d2 WHERE d2.event_id = ne.id ORDER BY d2.id DESC LIMIT 1
        )
        WHERE ${pw.join(' AND ')}
      `);
    }

    const unionSql = parts.join(' UNION ALL ');
    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total FROM (${unionSql})`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(`SELECT * FROM (${unionSql}) ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`)
      .bind(...params, pagination.limit, offset)
      .all<{
        record_source: 'manual_dispatch' | 'provider_event';
        id: number;
        event_id: number | null;
        message_type: string;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        batch_id: number;
        batch_name: string;
        source_type: string;
        source_id: number;
        source_version: number;
        recipient_masked: string | null;
        manual_status: ManualDispatchStatus | null;
        provider_delivery_status: string | null;
        event_status: string | null;
        scheduled_at: string | null;
        link_generated_at: string | null;
        confirmed_sent_at: string | null;
        message_preview: string | null;
        updated_at: string;
      }>();

    const items: UnifiedHistoryItemDto[] = (rows.results ?? []).map((r) => ({
      recordSource: r.record_source,
      id: r.id,
      eventId: r.event_id,
      messageType: r.message_type,
      enrollmentId: r.enrollment_id,
      studentId: r.student_id,
      studentName: r.student_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      sourceType: r.source_type,
      sourceId: r.source_id,
      sourceVersion: r.source_version,
      recipientMasked: r.recipient_masked,
      manualStatus: r.manual_status,
      providerDeliveryStatus: r.provider_delivery_status,
      eventStatus: r.event_status,
      scheduledAt: r.scheduled_at,
      linkGeneratedAt: r.link_generated_at,
      confirmedSentAt: r.confirmed_sent_at,
      messagePreview: r.message_preview,
      updatedAt: r.updated_at,
    }));

    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  async getProviderEventById(eventId: number) {
    return this.db
      .prepare(
        `SELECT
           ne.id, ne.enrollment_id, e.student_id, s.name AS student_name,
           e.batch_id, b.name AS batch_name, ne.event_type, ne.source_type,
           ne.source_id, ne.source_version, ne.due_at, ne.status AS event_status,
           (SELECT nd.status FROM notification_deliveries nd WHERE nd.event_id = ne.id ORDER BY nd.id DESC LIMIT 1) AS provider_delivery_status,
           (SELECT nd.attempts FROM notification_deliveries nd WHERE nd.event_id = ne.id ORDER BY nd.id DESC LIMIT 1) AS provider_attempts,
           (SELECT nd.updated_at FROM notification_deliveries nd WHERE nd.event_id = ne.id ORDER BY nd.id DESC LIMIT 1) AS provider_updated_at
         FROM notification_events ne
         JOIN enrollments e ON e.id = ne.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         WHERE ne.id = ? LIMIT 1`,
      )
      .bind(eventId)
      .first<{
        id: number;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        batch_id: number;
        batch_name: string;
        event_type: string;
        source_type: string;
        source_id: number;
        source_version: number;
        due_at: string;
        event_status: string;
        provider_delivery_status: string | null;
        provider_attempts: number | null;
        provider_updated_at: string | null;
      }>();
  }

  // -------------------------------------------------------------------------
  // In-App Notification Inbox
  // -------------------------------------------------------------------------

  async listInbox(
    userId: number,
    unreadOnly: boolean,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<InAppNotificationDto>> {
    const readClause = unreadOnly ? 'AND read_at IS NULL' : '';
    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total FROM in_app_notifications WHERE user_id = ? ${readClause}`)
      .bind(userId)
      .first<{ total: number }>();

    const offset = (pagination.page - 1) * pagination.limit;
    const rows = await this.db
      .prepare(
        `SELECT id, user_id, title, body, created_at, read_at
         FROM in_app_notifications
         WHERE user_id = ? ${readClause}
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(userId, pagination.limit, offset)
      .all<{
        id: number;
        user_id: number;
        title: string;
        body: string;
        created_at: string;
        read_at: string | null;
      }>();

    const items: InAppNotificationDto[] = (rows.results ?? []).map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      body: r.body,
      createdAt: r.created_at,
      readAt: r.read_at,
      isRead: r.read_at !== null,
    }));

    return { items, meta: buildMeta(pagination.page, pagination.limit, countRow?.total ?? 0) };
  }

  async countUnreadInbox(userId: number): Promise<number> {
    const row = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM in_app_notifications WHERE user_id = ? AND read_at IS NULL')
      .bind(userId)
      .first<{ cnt: number }>();
    return row?.cnt ?? 0;
  }

  async markInboxRead(userId: number, notificationId: number): Promise<boolean> {
    const res = await this.db
      .prepare(
        `UPDATE in_app_notifications
         SET read_at = COALESCE(read_at, ?)
         WHERE id = ? AND user_id = ?`,
      )
      .bind(nowUtcIso(), notificationId, userId)
      .run();
    return (res.meta.changes ?? 0) > 0;
  }

  async markAllInboxRead(userId: number): Promise<number> {
    const res = await this.db
      .prepare('UPDATE in_app_notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL')
      .bind(nowUtcIso(), userId)
      .run();
    return res.meta.changes ?? 0;
  }

  async createInAppNotificationsForBatches(batchIds: number[] | null, title: string, body: string): Promise<number> {
    if (batchIds !== null && batchIds.length === 0) return 0;
    const filter =
      batchIds === null ? '' : `AND e.batch_id IN (${batchIds.map(() => '?').join(',')})`;
    const params = batchIds === null ? [] : batchIds;
    const users = await this.db
      .prepare(
        `SELECT DISTINCT s.user_id
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         WHERE e.status = 'active' ${filter}`,
      )
      .bind(...params)
      .all<{ user_id: number }>();
    const list = users.results ?? [];
    if (list.length === 0) return 0;
    const ts = nowUtcIso();
    await this.db.batch(
      list.map((u) =>
        this.db
          .prepare('INSERT INTO in_app_notifications (user_id, title, body, created_at, read_at) VALUES (?, ?, ?, ?, NULL)')
          .bind(u.user_id, title, body, ts),
      ),
    );
    return list.length;
  }

  async checkBatchExists(batchId: number): Promise<boolean> {
    const row = await this.db.prepare('SELECT id FROM batches WHERE id = ? LIMIT 1').bind(batchId).first();
    return Boolean(row);
  }

  async checkTeacherExists(teacherId: number): Promise<boolean> {
    const row = await this.db.prepare('SELECT id FROM teachers WHERE id = ? LIMIT 1').bind(teacherId).first();
    return Boolean(row);
  }
}
