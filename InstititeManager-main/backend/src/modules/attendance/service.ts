import {
  addMinutesUtcIso,
  AppError,
  getKolkataDateString,
  isoToKolkataDateString,
  minutesBetween,
  nowUtcIso,
  requireRole,
  type AuthContext,
  type Env,
} from '../../core';
import { AttendanceRepository } from './repository';
import type { z } from 'zod';
import type {
  correctRecordSchema,
  createLeaveSchema,
  createSessionSchema,
  decideLeaveSchema,
  lateEntrySchema,
  listAlertsQuerySchema,
  listLeavesQuerySchema,
  listSessionsQuerySchema,
  registerQuerySchema,
  saveDraftSchema,
  updateRulesSchema,
  finalizeSessionSchema,
  lateSummaryQuerySchema,
} from './schemas';

function mapApiMarkStatusToDb(status: string): string {
  return status === 'excused' ? 'leave' : status;
}

function isOutboundEnabled(env: Env, settings: Record<string, string>): boolean {
  return env.WHATSAPP_OUTBOUND_ENABLED === 'true' && settings.outbound_enabled === 'true';
}

function parseIntSetting(settings: Record<string, string>, key: string, fallback: number): number {
  const raw = settings[key];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : fallback;
}

function parseWorkingDays(settings: Record<string, string>): string[] {
  const raw = settings.working_days;
  if (!raw) return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    // Fallback to comma-separated if stored as CSV
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
}

export class AttendanceService {
  private readonly repo: AttendanceRepository;

  constructor(
    private readonly env: Env,
  ) {
    this.repo = new AttendanceRepository(env.DB);
  }

  private async assertTeacherCanAccessBatch(auth: AuthContext, batchId: number): Promise<void> {
    if (auth.role !== 'TEACHER') return;
    if (!auth.teacherId) {
      throw new AppError(403, 'TEACHER_PROFILE_MISSING', 'No teacher profile linked to this user');
    }
    const ok = await this.repo.isTeacherAssignedToBatch(auth.teacherId, batchId);
    if (!ok) {
      throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
    }
  }

  private async assertTeacherCanAccessLecture(auth: AuthContext, batchSubjectId: number): Promise<void> {
    if (auth.role !== 'TEACHER') return;
    if (!auth.teacherId) {
      throw new AppError(403, 'TEACHER_PROFILE_MISSING', 'No teacher profile linked to this user');
    }
    const ok = await this.repo.isTeacherAssignedToBatchSubject(auth.teacherId, batchSubjectId);
    if (!ok) {
      throw new AppError(
        403,
        'FORBIDDEN_SUBJECT',
        'You are not assigned to this batch subject',
      );
    }
  }

  private async assertSessionWriteAccess(auth: AuthContext, sessionId: number) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const session = await this.repo.getSessionById(sessionId);
    if (!session) {
      throw new AppError(404, 'SESSION_NOT_FOUND', `Attendance session ${sessionId} not found`);
    }
    if (session.status === 'cancelled') {
      throw new AppError(409, 'SESSION_CANCELLED', 'Cannot modify a cancelled attendance session');
    }
    if (auth.role === 'TEACHER') {
      if (session.lecture_id !== null) {
        const lecture = await this.repo.getLectureInfo(session.lecture_id);
        if (!lecture) {
          throw new AppError(404, 'LECTURE_NOT_FOUND', 'Linked lecture schedule not found');
        }
        await this.assertTeacherCanAccessLecture(auth, lecture.batch_subject_id);
      } else {
        await this.assertTeacherCanAccessBatch(auth, session.batch_id);
      }
    }
    return session;
  }

  async listSessions(
    query: z.infer<typeof listSessionsQuerySchema>,
    auth: AuthContext,
  ) {
    const { rows, total } = await this.repo.listSessions(query, auth);
    return {
      items: rows.map((r) => ({
        ...r,
        is_finalized: r.status === 'submitted',
        local_date: r.attendance_date ?? (r.starts_at ? isoToKolkataDateString(r.starts_at) : null),
      })),
      meta: {
        total,
        limit: query.limit,
        offset: query.offset,
      },
    };
  }

  async getSessionRoster(sessionId: number, auth: AuthContext) {
    const session = await this.repo.getSessionById(sessionId);
    if (!session) {
      throw new AppError(404, 'SESSION_NOT_FOUND', `Attendance session ${sessionId} not found`);
    }

    if (auth.role === 'TEACHER') {
      if (session.lecture_id !== null) {
        const lecture = await this.repo.getLectureInfo(session.lecture_id);
        if (!lecture) {
          throw new AppError(404, 'LECTURE_NOT_FOUND', 'Linked lecture schedule not found');
        }
        await this.assertTeacherCanAccessLecture(auth, lecture.batch_subject_id);
      } else {
        await this.assertTeacherCanAccessBatch(auth, session.batch_id);
      }
    } else if (auth.role === 'STUDENT') {
      if (!auth.studentId) {
        throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked to this user');
      }
      const enrollments = await this.repo.getStudentActiveEnrollments(auth.studentId);
      const inBatch = enrollments.some((e) => e.batch_id === session.batch_id);
      if (!inBatch) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not enrolled in this batch');
      }
    }

    const sessionDate =
      session.attendance_date ??
      (session.starts_at ? isoToKolkataDateString(session.starts_at) : getKolkataDateString());

    const roster = await this.repo.getSessionRoster(session.id, session.batch_id, sessionDate);
    const filteredRoster =
      auth.role === 'STUDENT'
        ? roster.filter((r) => r.student_id === auth.studentId)
        : roster;

    return {
      session: {
        ...session,
        is_finalized: session.status === 'submitted',
        local_date: sessionDate,
      },
      roster: filteredRoster.map((r) => ({
        enrollmentId: r.enrollment_id,
        studentId: r.student_id,
        admissionNumber: r.admission_number,
        studentName: r.student_name,
        recordId: r.record_id,
        status: r.status,
        arrivalAt: r.arrival_at,
        remarks: r.remarks,
        version: r.record_version,
        hasApprovedLeave: r.approved_leave_id !== null,
        approvedLeaveId: r.approved_leave_id,
        approvedLeaveReason: r.approved_leave_reason,
      })),
    };
  }

  async createSession(input: z.infer<typeof createSessionSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');

    if (input.lectureId !== undefined) {
      const lecture = await this.repo.getLectureInfo(input.lectureId);
      if (!lecture) {
        throw new AppError(404, 'LECTURE_NOT_FOUND', `Lecture ${input.lectureId} not found`);
      }
      if (lecture.status === 'cancelled') {
        throw new AppError(409, 'LECTURE_CANCELLED', 'Cannot create attendance for a cancelled lecture');
      }
      await this.assertTeacherCanAccessLecture(auth, lecture.batch_subject_id);

      const existingId = await this.repo.findDuplicateSession({ lectureId: input.lectureId });
      if (existingId !== null) {
        throw new AppError(
          409,
          'DUPLICATE_SESSION',
          `An attendance session (${existingId}) already exists for lecture ${input.lectureId}`,
          { existingSessionId: existingId },
        );
      }

      const id = await this.repo.createDraftSession({
        lectureId: input.lectureId,
        batchId: null,
        attendanceDate: null,
        submittedBy: auth.userId,
        submittedAt: nowUtcIso(),
      });
      return this.repo.getSessionById(id);
    }

    const batchId = input.batchId!;
    const attendanceDate = input.attendanceDate!;
    const batchOk = await this.repo.batchExists(batchId);
    if (!batchOk) {
      throw new AppError(404, 'BATCH_NOT_FOUND', `Active batch ${batchId} not found`);
    }
    await this.assertTeacherCanAccessBatch(auth, batchId);

    const existingId = await this.repo.findDuplicateSession({ batchId, attendanceDate });
    if (existingId !== null) {
      throw new AppError(
        409,
        'DUPLICATE_SESSION',
        `A daily attendance session (${existingId}) already exists for batch ${batchId} on ${attendanceDate}`,
        { existingSessionId: existingId },
      );
    }

    const id = await this.repo.createDraftSession({
      lectureId: null,
      batchId,
      attendanceDate,
      submittedBy: auth.userId,
      submittedAt: nowUtcIso(),
    });
    return this.repo.getSessionById(id);
  }

  async saveDraft(
    sessionId: number,
    input: z.infer<typeof saveDraftSchema>,
    auth: AuthContext,
  ) {
    const session = await this.assertSessionWriteAccess(auth, sessionId);
    if (session.status !== 'draft') {
      throw new AppError(
        409,
        'SESSION_ALREADY_FINALIZED',
        'Session is already finalized. Use the correction endpoint to modify records.',
      );
    }

    const validEnrollments = await this.repo.getActiveEnrollmentIdsForBatch(session.batch_id);
    const invalidIds = input.records
      .map((r) => r.enrollmentId)
      .filter((id) => !validEnrollments.has(id));

    if (invalidIds.length > 0) {
      throw new AppError(
        400,
        'INVALID_ENROLLMENT_FOR_BATCH',
        'One or more enrollments are not active in this session batch',
        { invalidEnrollmentIds: invalidIds },
      );
    }

    const now = nowUtcIso();
    await this.repo.saveDraftRecordsBatch(
      sessionId,
      auth.userId,
      now,
      input.records.map((r) => ({
        enrollmentId: r.enrollmentId,
        status: mapApiMarkStatusToDb(r.status),
        arrivalAt: r.arrivalAt ?? null,
        remarks: r.remarks ?? null,
      })),
    );

    return this.getSessionRoster(sessionId, auth);
  }

  async finalizeSession(
    sessionId: number,
    input: z.infer<typeof finalizeSessionSchema>,
    auth: AuthContext,
  ) {
    const session = await this.assertSessionWriteAccess(auth, sessionId);
    if (session.status === 'submitted') {
      throw new AppError(409, 'SESSION_ALREADY_FINALIZED', 'Attendance session is already finalized');
    }

    let mappedRecords:
      | Array<{
          enrollmentId: number;
          status: string;
          arrivalAt: string | null;
          remarks: string | null;
        }>
      | undefined;

    if (input?.records && input.records.length > 0) {
      const validEnrollments = await this.repo.getActiveEnrollmentIdsForBatch(session.batch_id);
      const invalidIds = input.records
        .map((r) => r.enrollmentId)
        .filter((id) => !validEnrollments.has(id));

      if (invalidIds.length > 0) {
        throw new AppError(
          400,
          'INVALID_ENROLLMENT_FOR_BATCH',
          'One or more enrollments are not active in this session batch',
          { invalidEnrollmentIds: invalidIds },
        );
      }

      mappedRecords = input.records.map((r) => ({
        enrollmentId: r.enrollmentId,
        status: mapApiMarkStatusToDb(r.status),
        arrivalAt: r.arrivalAt ?? null,
        remarks: r.remarks ?? null,
      }));
    }

    const settings = await this.repo.getInstituteSettings();
    const delayMinutes = parseIntSetting(settings, 'absence_delay_minutes', 15);
    const outbound = isOutboundEnabled(this.env, settings);

    const now = nowUtcIso();
    const dueAt = addMinutesUtcIso(now, delayMinutes);

    await this.repo.finalizeSessionBatch({
      sessionId,
      submittedBy: auth.userId,
      submittedAt: now,
      dueAt,
      notificationStatus: outbound ? 'pending' : 'suppressed',
      records: mappedRecords,
    });

    const updated = await this.repo.getSessionById(sessionId);
    return {
      session: {
        ...updated,
        is_finalized: true,
      },
      absenceAlertDelayMinutes: delayMinutes,
      outboundMessagingEnabled: outbound,
    };
  }

  async getRegister(query: z.infer<typeof registerQuerySchema>, auth: AuthContext) {
    if (auth.role === 'STUDENT' && query.studentId && query.studentId !== auth.studentId) {
      throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own attendance');
    }

    const mappedQuery = {
      ...query,
      status: query.status ? mapApiMarkStatusToDb(query.status) : undefined,
    };

    const result = await this.repo.getRegister(mappedQuery, auth);
    return {
      items: result.rows,
      summary: {
        students: result.studentSummary,
        batches: result.batchSummary,
      },
      meta: {
        total: result.total,
        limit: query.limit,
        offset: query.offset,
      },
    };
  }

  async correctRecord(
    recordId: number,
    input: z.infer<typeof correctRecordSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');

    const record = await this.repo.getRecordDetail(recordId);
    if (!record) {
      throw new AppError(404, 'RECORD_NOT_FOUND', `Attendance record ${recordId} not found`);
    }

    if (auth.role === 'TEACHER') {
      await this.assertTeacherCanAccessBatch(auth, record.batch_id);
    }

    const settings = await this.repo.getInstituteSettings();
    const correctionWindowMinutes = parseIntSetting(settings, 'correction_window_minutes', 15);
    const now = nowUtcIso();

    if (record.session_status === 'submitted' && auth.role !== 'ADMIN') {
      const elapsed = minutesBetween(record.submitted_at, now);
      if (elapsed > correctionWindowMinutes) {
        throw new AppError(
          403,
          'CORRECTION_WINDOW_EXPIRED',
          `Correction window of ${correctionWindowMinutes} minutes has expired; ADMIN override is required`,
          {
            submittedAt: record.submitted_at,
            correctionWindowMinutes,
          },
        );
      }
    }

    const newStatusDb = mapApiMarkStatusToDb(input.newStatus);
    const newVersion = record.version + 1;
    const delayMinutes = parseIntSetting(settings, 'absence_delay_minutes', 15);
    const outbound = isOutboundEnabled(this.env, settings);
    const dueAt = addMinutesUtcIso(now, delayMinutes);

    await this.repo.correctRecordBatch({
      recordId: record.id,
      enrollmentId: record.enrollment_id,
      actorId: auth.userId,
      oldStatus: record.status,
      newStatus: newStatusDb,
      arrivalAt: input.arrivalAt !== undefined ? input.arrivalAt : record.arrival_at,
      remarks: input.remarks !== undefined ? input.remarks : record.remarks,
      reason: input.reason,
      changedAt: now,
      newVersion,
      scheduleNewAbsenceEvent: record.session_status === 'submitted' && newStatusDb === 'absent',
      dueAt,
      notificationStatus: outbound ? 'pending' : 'suppressed',
    });

    return this.repo.getRecordDetail(record.id);
  }

  async listLeaves(query: z.infer<typeof listLeavesQuerySchema>, auth: AuthContext) {
    if (auth.role === 'STUDENT' && query.studentId && query.studentId !== auth.studentId) {
      throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own leaves');
    }
    const { rows, total } = await this.repo.listLeaves(query, auth);
    return {
      items: rows,
      meta: {
        total,
        limit: query.limit,
        offset: query.offset,
      },
    };
  }

  async createLeave(input: z.infer<typeof createLeaveSchema>, auth: AuthContext) {
    let targetEnrollmentId = input.enrollmentId;

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) {
        throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked to this user');
      }
      const activeEnrollments = await this.repo.getStudentActiveEnrollments(auth.studentId);
      if (activeEnrollments.length === 0) {
        throw new AppError(403, 'NO_ACTIVE_ENROLLMENT', 'Student has no active enrollment');
      }
      if (targetEnrollmentId === undefined) {
        targetEnrollmentId = activeEnrollments[0].id;
      } else if (!activeEnrollments.some((e) => e.id === targetEnrollmentId)) {
        throw new AppError(
          403,
          'FORBIDDEN_ENROLLMENT',
          'Students can only submit leave requests for their own active enrollment',
        );
      }
    } else {
      if (targetEnrollmentId === undefined) {
        throw new AppError(400, 'ENROLLMENT_ID_REQUIRED', 'enrollmentId is required');
      }
      const enrollment = await this.repo.getEnrollmentById(targetEnrollmentId);
      if (!enrollment) {
        throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${targetEnrollmentId} not found`);
      }
      if (enrollment.status !== 'active') {
        throw new AppError(409, 'ENROLLMENT_INACTIVE', 'Leave can only be submitted for active enrollments');
      }
      if (auth.role === 'TEACHER') {
        await this.assertTeacherCanAccessBatch(auth, enrollment.batch_id);
      }
    }

    const overlap = await this.repo.hasOverlappingApprovedLeave(
      targetEnrollmentId,
      input.fromDate,
      input.toDate,
    );
    if (overlap) {
      throw new AppError(
        409,
        'OVERLAPPING_APPROVED_LEAVE',
        'An approved leave already exists overlapping this date range',
      );
    }

    const leaveId = await this.repo.createLeaveRequest({
      enrollmentId: targetEnrollmentId,
      fromDate: input.fromDate,
      toDate: input.toDate,
      reason: input.reason,
    });

    return this.repo.getLeaveById(leaveId);
  }

  async decideLeave(
    leaveId: number,
    input: z.infer<typeof decideLeaveSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');

    const leave = await this.repo.getLeaveById(leaveId);
    if (!leave) {
      throw new AppError(404, 'LEAVE_NOT_FOUND', `Leave request ${leaveId} not found`);
    }

    if (auth.role === 'TEACHER') {
      await this.assertTeacherCanAccessBatch(auth, leave.batch_id);
    }

    if (leave.status !== 'pending') {
      throw new AppError(
        409,
        'LEAVE_ALREADY_DECIDED',
        `Leave request ${leaveId} is already ${leave.status}`,
      );
    }

    if (input.decision === 'approved') {
      const overlap = await this.repo.hasOverlappingApprovedLeave(
        leave.enrollment_id,
        leave.from_date,
        leave.to_date,
        leave.id,
      );
      if (overlap) {
        throw new AppError(
          409,
          'OVERLAPPING_APPROVED_LEAVE',
          'Cannot approve: another approved leave overlaps this date range',
        );
      }
    }

    await this.repo.decideLeaveBatch({
      leaveId,
      decision: input.decision,
      actorId: auth.userId,
      reason: input.decisionNote ?? `Leave ${input.decision}`,
      decidedAt: nowUtcIso(),
    });

    return this.repo.getLeaveById(leaveId);
  }

  async recordLateEntry(
    recordId: number,
    input: z.infer<typeof lateEntrySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');

    const record = await this.repo.getRecordDetail(recordId);
    if (!record) {
      throw new AppError(404, 'RECORD_NOT_FOUND', `Attendance record ${recordId} not found`);
    }

    if (auth.role === 'TEACHER') {
      await this.assertTeacherCanAccessBatch(auth, record.batch_id);
    }

    const settings = await this.repo.getInstituteSettings();
    const gracePeriodMinutes = parseIntSetting(settings, 'late_grace_period_minutes', 10);

    let referenceStartIso = record.lecture_starts_at;
    if (!referenceStartIso && record.attendance_date) {
      // Default 09:00 IST (03:30 UTC) for standalone daily register when no lecture start exists
      const [y, m, d] = record.attendance_date.split('-').map(Number);
      const ms = Date.UTC(y, m - 1, d, 3, 30, 0);
      referenceStartIso = new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
    }

    const minutesLate = referenceStartIso
      ? Math.max(0, Math.round(minutesBetween(referenceStartIso, input.arrivalAt)))
      : 0;
    const withinGracePeriod = minutesLate <= gracePeriodMinutes;
    const newVersion = record.version + 1;

    await this.repo.recordLateEntryBatch({
      recordId: record.id,
      actorId: auth.userId,
      oldStatus: record.status,
      newStatus: 'late',
      arrivalAt: input.arrivalAt,
      reason: input.reason,
      changedAt: nowUtcIso(),
      newVersion,
    });

    const updated = await this.repo.getRecordDetail(record.id);
    return {
      record: updated,
      evaluation: {
        minutesLate,
        gracePeriodMinutes,
        withinGracePeriod,
      },
    };
  }

  async getLateSummary(query: z.infer<typeof lateSummaryQuerySchema>, auth: AuthContext) {
    const rows = await this.repo.getLateSummary(query, auth);
    return {
      items: rows,
      meta: {
        total: rows.length,
      },
    };
  }

  async listAlerts(query: z.infer<typeof listAlertsQuerySchema>, auth: AuthContext) {
    if (auth.role === 'STUDENT' && query.studentId && query.studentId !== auth.studentId) {
      throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own alerts');
    }
    const { rows, total } = await this.repo.listAlerts(query, auth);
    return {
      items: rows,
      meta: {
        total,
        limit: query.limit,
        offset: query.offset,
      },
    };
  }

  async retryAlert(eventId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');

    const settings = await this.repo.getInstituteSettings();
    if (!isOutboundEnabled(this.env, settings)) {
      throw new AppError(
        409,
        'OUTBOUND_DISABLED',
        'Live outbound WhatsApp messaging is disabled; cannot re-queue alert',
      );
    }

    const event = await this.repo.getAlertEventForRetry(eventId);
    if (!event) {
      throw new AppError(404, 'ALERT_EVENT_NOT_FOUND', `Notification event ${eventId} not found`);
    }

    if (event.status !== 'failed' && event.status !== 'suppressed') {
      throw new AppError(
        409,
        'INVALID_ALERT_STATE',
        `Only failed or suppressed alerts can be retried (current status: ${event.status})`,
      );
    }

    if (
      event.source_type === 'attendance_records' &&
      (event.record_status !== 'absent' || event.record_version !== event.source_version)
    ) {
      throw new AppError(
        409,
        'STALE_ALERT_SOURCE',
        'Student is no longer marked absent on this version of the attendance record',
      );
    }

    const now = nowUtcIso();
    await this.repo.requeueAlertEventBatch(eventId, now, auth.userId, now);

    return {
      eventId,
      status: 'pending',
      dueAt: now,
    };
  }

  async getRules(branchId?: number) {
    const settings = await this.repo.getInstituteSettings();
    const calendar = await this.repo.getAcademicCalendarEvents(branchId);

    return {
      minimumAttendancePercent: parseIntSetting(settings, 'minimum_attendance_percent', 75),
      absenceDelayMinutes: parseIntSetting(settings, 'absence_delay_minutes', 15),
      correctionWindowMinutes: parseIntSetting(settings, 'correction_window_minutes', 15),
      lateGracePeriodMinutes: parseIntSetting(settings, 'late_grace_period_minutes', 10),
      workingDays: parseWorkingDays(settings),
      outboundEnabled: isOutboundEnabled(this.env, settings),
      academicCalendar: calendar,
    };
  }

  async updateRules(input: z.infer<typeof updateRulesSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');

    const entries: Array<{ key: string; value: string }> = [];
    if (input.minimumAttendancePercent !== undefined) {
      entries.push({
        key: 'minimum_attendance_percent',
        value: String(input.minimumAttendancePercent),
      });
    }
    if (input.absenceDelayMinutes !== undefined) {
      entries.push({
        key: 'absence_delay_minutes',
        value: String(input.absenceDelayMinutes),
      });
    }
    if (input.correctionWindowMinutes !== undefined) {
      entries.push({
        key: 'correction_window_minutes',
        value: String(input.correctionWindowMinutes),
      });
    }
    if (input.lateGracePeriodMinutes !== undefined) {
      entries.push({
        key: 'late_grace_period_minutes',
        value: String(input.lateGracePeriodMinutes),
      });
    }
    if (input.workingDays !== undefined) {
      entries.push({
        key: 'working_days',
        value: JSON.stringify(input.workingDays),
      });
    }

    if (entries.length === 0) {
      throw new AppError(400, 'NO_RULES_PROVIDED', 'At least one attendance rule field must be provided');
    }

    await this.repo.upsertRulesBatch(
      entries,
      auth.userId,
      `Updated attendance rules: ${entries.map((e) => e.key).join(', ')}`,
      nowUtcIso(),
    );

    return this.getRules();
  }
}
