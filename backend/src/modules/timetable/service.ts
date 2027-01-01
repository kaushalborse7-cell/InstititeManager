import {
  AppError,
  isoToKolkataDateString,
  nowUtcIso,
  requireRole,
  type AuthContext,
  type Env,
} from '../../core';
import type { z } from 'zod';
import { TimetableRepository } from './repository';
import type {
  cancelLectureSchema,
  checkConflictsSchema,
  createCalendarEventSchema,
  createLectureSchema,
  createRecurringLecturesSchema,
  dailyTimetableQuerySchema,
  listCalendarQuerySchema,
  listExamScheduleQuerySchema,
  listLecturesQuerySchema,
  rescheduleLectureSchema,
  resourceScheduleQuerySchema,
  updateLectureSchema,
  weeklyTimetableQuerySchema,
} from './schemas';
import type { ConflictCheckResult, ScheduleConflict } from './types';

function paginationMeta(total: number, page: number, limit: number) {
  return { total, page, limit, totalPages: Math.ceil(total / limit) };
}

const kolkataTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function isoToKolkataTimeString(isoTimestamp: string): string {
  return kolkataTimeFormatter.format(new Date(Date.parse(isoTimestamp)));
}

function getIsoWeekday(dateStr: string): number {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function addDays(dateStr: string, days: number): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function localDateTimeToUtcIso(dateStr: string, timeHHMM: string, offsetMinutes: number): string {
  const [hh, mm] = timeHHMM.split(':').map(Number);
  const utcMs = Date.parse(`${dateStr}T00:00:00Z`) + (hh * 60 + mm - offsetMinutes) * 60_000;
  return new Date(utcMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function normalizeUtcIso(iso: string): string {
  return new Date(Date.parse(iso)).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export class TimetableService {
  private readonly repo: TimetableRepository;

  constructor(env: Env) {
    this.repo = new TimetableRepository(env.DB);
  }

  // -------------------------------------------------------------------------
  // Pure Conflict Checker (also exposed at POST /conflicts/check)
  // -------------------------------------------------------------------------

  async evaluateConflicts(input: {
    batchSubjectId: number;
    teacherId: number;
    roomId: number;
    startsAt: string;
    endsAt: string;
    excludeLectureId?: number;
    enforceAvailability?: boolean;
    allowHoliday?: boolean;
  }): Promise<{
    result: ConflictCheckResult;
    batchId: number;
    localStartDate: string;
    localEndDate: string;
  }> {
    const startUtc = normalizeUtcIso(input.startsAt);
    const endUtc = normalizeUtcIso(input.endsAt);

    if (Date.parse(endUtc) <= Date.parse(startUtc)) {
      throw new AppError(400, 'INVALID_TIME_RANGE', 'endsAt must be later than startsAt');
    }

    const [batchSubject, room, teacher] = await Promise.all([
      this.repo.getBatchSubjectLookup(input.batchSubjectId),
      this.repo.getRoomLookup(input.roomId),
      this.repo.getTeacherLookup(input.teacherId),
    ]);

    if (!batchSubject) {
      throw new AppError(404, 'BATCH_SUBJECT_NOT_FOUND', `Batch subject ${input.batchSubjectId} not found`);
    }
    if (batchSubject.batch_status !== 'active') {
      throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${batchSubject.batch_name} is archived`);
    }
    if (!room) {
      throw new AppError(404, 'ROOM_NOT_FOUND', `Room ${input.roomId} not found`);
    }
    if (!teacher) {
      throw new AppError(404, 'TEACHER_NOT_FOUND', `Teacher ${input.teacherId} not found`);
    }
    if (teacher.user_status === 'inactive') {
      throw new AppError(409, 'TEACHER_INACTIVE', `Teacher ${teacher.full_name} account is inactive`);
    }
    if (room.branch_id !== batchSubject.branch_id) {
      throw new AppError(409, 'ROOM_BRANCH_MISMATCH', 'Room and batch must belong to the same branch');
    }
    if (room.capacity < batchSubject.batch_capacity) {
      throw new AppError(
        409,
        'ROOM_CAPACITY_TOO_SMALL',
        `Room ${room.name} capacity (${room.capacity}) is smaller than batch capacity (${batchSubject.batch_capacity})`,
      );
    }

    const isAssigned = await this.repo.isTeacherAssignedToBatchSubject(input.teacherId, input.batchSubjectId);
    if (!isAssigned) {
      throw new AppError(
        409,
        'TEACHER_NOT_ASSIGNED',
        `Teacher ${teacher.full_name} is not assigned to ${batchSubject.subject_name} in ${batchSubject.batch_name}`,
      );
    }

    const localStartDate = isoToKolkataDateString(startUtc);
    const localEndDate = isoToKolkataDateString(endUtc);

    if (
      localStartDate < batchSubject.academic_year_start ||
      localEndDate > batchSubject.academic_year_end
    ) {
      throw new AppError(
        400,
        'OUTSIDE_ACADEMIC_YEAR',
        `Lecture date must fall within academic year (${batchSubject.academic_year_start} to ${batchSubject.academic_year_end})`,
      );
    }

    const conflicts: ScheduleConflict[] = [];
    const warnings: ScheduleConflict[] = [];

    const [teacherOverlap, roomOverlap, batchOverlap, leave, examBatchOverlap, examRoomOverlap, holiday] =
      await Promise.all([
        this.repo.findTeacherOverlap(input.teacherId, startUtc, endUtc, input.excludeLectureId),
        this.repo.findRoomOverlap(input.roomId, startUtc, endUtc, input.excludeLectureId),
        this.repo.findBatchOverlap(batchSubject.batch_id, startUtc, endUtc, input.excludeLectureId),
        this.repo.isTeacherOnApprovedLeave(input.teacherId, localStartDate, localEndDate),
        this.repo.findExamBatchOverlap(batchSubject.batch_id, startUtc, endUtc),
        this.repo.findExamRoomOverlap(input.roomId, startUtc, endUtc),
        this.repo.findHolidayOnDate(batchSubject.branch_id, localStartDate),
      ]);

    if (teacherOverlap) {
      conflicts.push({
        type: 'TEACHER_CONFLICT',
        message: `Teacher ${teacher.full_name} already has a lecture for ${teacherOverlap.batch_name} during this time`,
        conflictingId: teacherOverlap.id,
        startsAt: teacherOverlap.starts_at,
        endsAt: teacherOverlap.ends_at,
      });
    }
    if (roomOverlap) {
      conflicts.push({
        type: 'ROOM_CONFLICT',
        message: `Room ${room.name} is already booked for ${roomOverlap.batch_name} during this time`,
        conflictingId: roomOverlap.id,
        startsAt: roomOverlap.starts_at,
        endsAt: roomOverlap.ends_at,
      });
    }
    if (batchOverlap) {
      conflicts.push({
        type: 'BATCH_CONFLICT',
        message: `Batch ${batchSubject.batch_name} already has a ${batchOverlap.subject_name} lecture during this time`,
        conflictingId: batchOverlap.id,
        startsAt: batchOverlap.starts_at,
        endsAt: batchOverlap.ends_at,
      });
    }
    if (leave) {
      conflicts.push({
        type: 'TEACHER_ON_LEAVE',
        message: `Teacher ${teacher.full_name} has approved leave from ${leave.start_date} to ${leave.end_date}`,
        conflictingId: leave.id,
      });
    }
    if (examBatchOverlap) {
      conflicts.push({
        type: 'EXAM_BATCH_CONFLICT',
        message: `Batch ${batchSubject.batch_name} has examination "${examBatchOverlap.exam_title}" during this time`,
        conflictingId: examBatchOverlap.exam_subject_id,
        startsAt: examBatchOverlap.starts_at,
        endsAt: examBatchOverlap.computed_ends_at,
      });
    }
    if (examRoomOverlap) {
      conflicts.push({
        type: 'EXAM_ROOM_CONFLICT',
        message: `Room ${room.name} is reserved for examination "${examRoomOverlap.exam_title}" during this time`,
        conflictingId: examRoomOverlap.exam_subject_id,
        startsAt: examRoomOverlap.starts_at,
        endsAt: examRoomOverlap.computed_ends_at,
      });
    }

    if (input.enforceAvailability !== false && localStartDate === localEndDate) {
      const anyAvailCount = await this.repo.getTeacherAnyAvailabilityCount(input.teacherId);
      if (anyAvailCount > 0) {
        const weekday = getIsoWeekday(localStartDate);
        const windows = await this.repo.getTeacherAvailabilityWindows(input.teacherId, weekday);
        const startHHMM = isoToKolkataTimeString(startUtc);
        const endHHMM = isoToKolkataTimeString(endUtc);
        const fits = windows.some((w) => w.start_time <= startHHMM && w.end_time >= endHHMM);
        if (!fits) {
          conflicts.push({
            type: 'TEACHER_UNAVAILABLE',
            message: `Teacher ${teacher.full_name} is not marked available on weekday ${weekday} for ${startHHMM}-${endHHMM}`,
          });
        }
      }
    }

    if (holiday) {
      const holidayEntry: ScheduleConflict = {
        type: 'HOLIDAY_CONFLICT',
        message: `${localStartDate} is marked as a holiday: ${holiday.title}`,
        conflictingId: holiday.id,
      };
      if (input.allowHoliday) {
        warnings.push(holidayEntry);
      } else {
        conflicts.push(holidayEntry);
      }
    }

    return {
      result: {
        hasConflicts: conflicts.length > 0,
        conflicts,
        warnings,
      },
      batchId: batchSubject.batch_id,
      localStartDate,
      localEndDate,
    };
  }

  async checkConflicts(input: z.infer<typeof checkConflictsSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const evaluation = await this.evaluateConflicts({
      ...input,
      allowHoliday: true,
    });
    return evaluation.result;
  }

  // -------------------------------------------------------------------------
  // 1. Lecture CRUD, Reschedule, Cancel & Recurring
  // -------------------------------------------------------------------------

  async listLectures(query: z.infer<typeof listLecturesQuerySchema>, auth: AuthContext) {
    const result = await this.repo.listLectures(query, auth);
    return {
      items: result.rows,
      meta: paginationMeta(result.total, query.page, query.limit),
    };
  }

  async getLecture(lectureId: number, auth: AuthContext) {
    const lecture = await this.repo.getLectureById(lectureId);
    if (!lecture) throw new AppError(404, 'LECTURE_NOT_FOUND', `Lecture ${lectureId} not found`);

    if (auth.role === 'TEACHER' && auth.teacherId !== lecture.teacher_id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own scheduled lectures');
    }
    if (
      auth.role === 'STUDENT' &&
      (!auth.studentId || !(await this.repo.isStudentEnrolledInBatch(auth.studentId, lecture.batch_id)))
    ) {
      throw new AppError(403, 'FORBIDDEN', 'You are not enrolled in this batch');
    }
    return lecture;
  }

  async createLecture(input: z.infer<typeof createLectureSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const evaluation = await this.evaluateConflicts(input);
    if (evaluation.result.hasConflicts) {
      throw new AppError(
        409,
        evaluation.result.conflicts[0].type,
        evaluation.result.conflicts[0].message,
        { conflicts: evaluation.result.conflicts },
      );
    }

    const lectureId = await this.repo.createLectureAtomic({
      batchSubjectId: input.batchSubjectId,
      batchId: evaluation.batchId,
      teacherId: input.teacherId,
      roomId: input.roomId,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      localStartDate: evaluation.localStartDate,
      localEndDate: evaluation.localEndDate,
      actorId: auth.userId,
      now: nowUtcIso(),
    });
    if (lectureId === null) {
      throw new AppError(
        409,
        'SCHEDULE_CONFLICT_RACE',
        'A conflicting lecture or teacher leave was created concurrently; please retry',
      );
    }

    return {
      lecture: await this.repo.getLectureById(lectureId),
      warnings: evaluation.result.warnings,
    };
  }

  async updateLecture(
    lectureId: number,
    input: z.infer<typeof updateLectureSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getLectureById(lectureId);
    if (!existing) throw new AppError(404, 'LECTURE_NOT_FOUND', `Lecture ${lectureId} not found`);

    const nextStatus = input.status ?? existing.status;
    if (nextStatus === 'cancelled') {
      await this.repo.updateLectureAtomic({
        lectureId,
        batchSubjectId: existing.batch_subject_id,
        batchId: existing.batch_id,
        teacherId: existing.teacher_id,
        roomId: existing.room_id,
        startsAt: existing.starts_at,
        endsAt: existing.ends_at,
        status: 'cancelled',
        localStartDate: isoToKolkataDateString(existing.starts_at),
        localEndDate: isoToKolkataDateString(existing.ends_at),
        actorId: auth.userId,
        action: 'cancelled',
        reason: null,
        now: nowUtcIso(),
      });
      return this.repo.getLectureById(lectureId);
    }

    const nextBatchSubjectId = input.batchSubjectId ?? existing.batch_subject_id;
    const nextTeacherId = input.teacherId ?? existing.teacher_id;
    const nextRoomId = input.roomId ?? existing.room_id;
    const nextStartsAt = input.startsAt ?? existing.starts_at;
    const nextEndsAt = input.endsAt ?? existing.ends_at;

    const evaluation = await this.evaluateConflicts({
      batchSubjectId: nextBatchSubjectId,
      teacherId: nextTeacherId,
      roomId: nextRoomId,
      startsAt: nextStartsAt,
      endsAt: nextEndsAt,
      excludeLectureId: lectureId,
      enforceAvailability: input.enforceAvailability,
      allowHoliday: input.allowHoliday,
    });
    if (evaluation.result.hasConflicts) {
      throw new AppError(
        409,
        evaluation.result.conflicts[0].type,
        evaluation.result.conflicts[0].message,
        { conflicts: evaluation.result.conflicts },
      );
    }

    const ok = await this.repo.updateLectureAtomic({
      lectureId,
      batchSubjectId: nextBatchSubjectId,
      batchId: evaluation.batchId,
      teacherId: nextTeacherId,
      roomId: nextRoomId,
      startsAt: nextStartsAt,
      endsAt: nextEndsAt,
      status: nextStatus,
      localStartDate: evaluation.localStartDate,
      localEndDate: evaluation.localEndDate,
      actorId: auth.userId,
      action: 'updated',
      reason: null,
      now: nowUtcIso(),
    });
    if (!ok) {
      throw new AppError(409, 'SCHEDULE_CONFLICT_RACE', 'Schedule changed concurrently; please retry');
    }

    return this.repo.getLectureById(lectureId);
  }

  async rescheduleLecture(
    lectureId: number,
    input: z.infer<typeof rescheduleLectureSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getLectureById(lectureId);
    if (!existing) throw new AppError(404, 'LECTURE_NOT_FOUND', `Lecture ${lectureId} not found`);
    if (existing.status === 'completed') {
      throw new AppError(409, 'LECTURE_COMPLETED', 'Completed lectures cannot be rescheduled');
    }

    const nextTeacherId = input.teacherId ?? existing.teacher_id;
    const nextRoomId = input.roomId ?? existing.room_id;

    const evaluation = await this.evaluateConflicts({
      batchSubjectId: existing.batch_subject_id,
      teacherId: nextTeacherId,
      roomId: nextRoomId,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      excludeLectureId: lectureId,
      enforceAvailability: input.enforceAvailability,
      allowHoliday: input.allowHoliday,
    });
    if (evaluation.result.hasConflicts) {
      throw new AppError(
        409,
        evaluation.result.conflicts[0].type,
        evaluation.result.conflicts[0].message,
        { conflicts: evaluation.result.conflicts },
      );
    }

    const ok = await this.repo.updateLectureAtomic({
      lectureId,
      batchSubjectId: existing.batch_subject_id,
      batchId: evaluation.batchId,
      teacherId: nextTeacherId,
      roomId: nextRoomId,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      status: 'scheduled',
      localStartDate: evaluation.localStartDate,
      localEndDate: evaluation.localEndDate,
      actorId: auth.userId,
      action: 'rescheduled',
      reason: input.reason ?? `${existing.starts_at} -> ${input.startsAt}`,
      now: nowUtcIso(),
    });
    if (!ok) {
      throw new AppError(409, 'SCHEDULE_CONFLICT_RACE', 'Schedule changed concurrently; please retry');
    }
    return this.repo.getLectureById(lectureId);
  }

  async cancelLecture(
    lectureId: number,
    input: z.infer<typeof cancelLectureSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getLectureById(lectureId);
    if (!existing) throw new AppError(404, 'LECTURE_NOT_FOUND', `Lecture ${lectureId} not found`);
    if (existing.status === 'cancelled') {
      throw new AppError(409, 'LECTURE_ALREADY_CANCELLED', 'Lecture is already cancelled');
    }
    if (existing.status === 'completed') {
      throw new AppError(409, 'LECTURE_COMPLETED', 'Completed lectures cannot be cancelled');
    }
    await this.repo.updateLectureAtomic({
      lectureId,
      batchSubjectId: existing.batch_subject_id,
      batchId: existing.batch_id,
      teacherId: existing.teacher_id,
      roomId: existing.room_id,
      startsAt: existing.starts_at,
      endsAt: existing.ends_at,
      status: 'cancelled',
      localStartDate: isoToKolkataDateString(existing.starts_at),
      localEndDate: isoToKolkataDateString(existing.ends_at),
      actorId: auth.userId,
      action: 'cancelled',
      reason: input?.reason ?? null,
      now: nowUtcIso(),
    });
    return this.repo.getLectureById(lectureId);
  }

  async createRecurringLectures(
    input: z.infer<typeof createRecurringLecturesSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const weekdaySet = new Set(input.weekdays);
    const created: number[] = [];
    const skipped: Array<{ date: string; reason: string }> = [];

    let cursor = input.startDate;
    let guard = 0;
    while (cursor <= input.endDate && guard < 366) {
      guard += 1;
      if (weekdaySet.has(getIsoWeekday(cursor))) {
        const startsAt = localDateTimeToUtcIso(cursor, input.startTime, input.timezoneOffsetMinutes);
        const endsAt = localDateTimeToUtcIso(cursor, input.endTime, input.timezoneOffsetMinutes);
        const evaluation = await this.evaluateConflicts({
          batchSubjectId: input.batchSubjectId,
          teacherId: input.teacherId,
          roomId: input.roomId,
          startsAt,
          endsAt,
          enforceAvailability: input.enforceAvailability,
          allowHoliday: !input.skipHolidays,
        });
        if (evaluation.result.hasConflicts) {
          skipped.push({
            date: cursor,
            reason: evaluation.result.conflicts.map((c) => c.type).join(', '),
          });
        } else {
          const id = await this.repo.createLectureAtomic({
            batchSubjectId: input.batchSubjectId,
            batchId: evaluation.batchId,
            teacherId: input.teacherId,
            roomId: input.roomId,
            startsAt,
            endsAt,
            localStartDate: evaluation.localStartDate,
            localEndDate: evaluation.localEndDate,
            actorId: auth.userId,
            now: nowUtcIso(),
          });
          if (id !== null) created.push(id);
          else skipped.push({ date: cursor, reason: 'SCHEDULE_CONFLICT_RACE' });
        }
      }
      cursor = addDays(cursor, 1);
    }

    return {
      createdCount: created.length,
      createdLectureIds: created,
      skippedCount: skipped.length,
      skipped,
    };
  }

  // -------------------------------------------------------------------------
  // 2. Daily, Weekly, Teacher, Room & Exam Views
  // -------------------------------------------------------------------------

  async getDailyTimetable(query: z.infer<typeof dailyTimetableQuerySchema>, auth: AuthContext) {
    const rangeStartUtc = localDateTimeToUtcIso(query.date, '00:00', 330);
    const rangeEndUtc = localDateTimeToUtcIso(addDays(query.date, 1), '00:00', 330);
    const [lectures, exams] = await Promise.all([
      this.repo.listLecturesInRange(
        {
          rangeStartUtc,
          rangeEndUtc,
          batchId: query.batchId,
          teacherId: query.teacherId,
          roomId: query.roomId,
          branchId: query.branchId,
          includeCancelled: query.includeCancelled,
        },
        auth,
      ),
      this.repo.listExamSchedule(
        { batchId: query.batchId, roomId: query.roomId, fromDate: query.date, toDate: query.date },
        auth,
      ),
    ]);
    return { date: query.date, lectures, exams };
  }

  async getWeeklyTimetable(query: z.infer<typeof weeklyTimetableQuerySchema>, auth: AuthContext) {
    const weekEnd = addDays(query.weekStart, 6);
    const rangeStartUtc = localDateTimeToUtcIso(query.weekStart, '00:00', 330);
    const rangeEndUtc = localDateTimeToUtcIso(addDays(query.weekStart, 7), '00:00', 330);
    const [lectures, exams] = await Promise.all([
      this.repo.listLecturesInRange(
        {
          rangeStartUtc,
          rangeEndUtc,
          batchId: query.batchId,
          teacherId: query.teacherId,
          roomId: query.roomId,
          branchId: query.branchId,
          includeCancelled: query.includeCancelled,
        },
        auth,
      ),
      this.repo.listExamSchedule(
        { batchId: query.batchId, roomId: query.roomId, fromDate: query.weekStart, toDate: weekEnd },
        auth,
      ),
    ]);

    const days: Record<string, { lectures: typeof lectures; exams: typeof exams }> = {};
    for (let i = 0; i < 7; i += 1) {
      days[addDays(query.weekStart, i)] = { lectures: [], exams: [] };
    }
    for (const lec of lectures) {
      const key = isoToKolkataDateString(lec.starts_at);
      if (days[key]) days[key].lectures.push(lec);
    }
    for (const ex of exams) {
      const key = isoToKolkataDateString(ex.starts_at);
      if (days[key]) days[key].exams.push(ex);
    }
    return { weekStart: query.weekStart, weekEnd, days };
  }

  async getTeacherSchedule(
    teacherId: number,
    query: z.infer<typeof resourceScheduleQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (auth.role === 'TEACHER' && auth.teacherId !== teacherId) {
      throw new AppError(403, 'FORBIDDEN', 'Teachers can only view their own schedule');
    }
    const teacher = await this.repo.getTeacherLookup(teacherId);
    if (!teacher) throw new AppError(404, 'TEACHER_NOT_FOUND', `Teacher ${teacherId} not found`);
    const result = await this.repo.listLectures(
      {
        teacherId,
        fromDate: query.fromDate,
        toDate: query.toDate,
        includeCancelled: query.includeCancelled ?? false,
        page: 1,
        limit: 100,
      },
      auth,
    );
    return { teacher, lectures: result.rows };
  }

  async getRoomSchedule(
    roomId: number,
    query: z.infer<typeof resourceScheduleQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const room = await this.repo.getRoomLookup(roomId);
    if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', `Room ${roomId} not found`);
    const [lectures, exams] = await Promise.all([
      this.repo.listLectures(
        {
          roomId,
          fromDate: query.fromDate,
          toDate: query.toDate,
          includeCancelled: query.includeCancelled ?? false,
          page: 1,
          limit: 100,
        },
        auth,
      ),
      this.repo.listExamSchedule(
        { roomId, fromDate: query.fromDate, toDate: query.toDate },
        auth,
      ),
    ]);
    return { room, lectures: lectures.rows, exams };
  }

  async listExamSchedule(query: z.infer<typeof listExamScheduleQuerySchema>, auth: AuthContext) {
    return this.repo.listExamSchedule(query, auth);
  }

  // -------------------------------------------------------------------------
  // 3. Academic Calendar
  // -------------------------------------------------------------------------

  async listCalendarEvents(query: z.infer<typeof listCalendarQuerySchema>) {
    return this.repo.listCalendarEvents(query);
  }

  async createCalendarEvent(input: z.infer<typeof createCalendarEventSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.branchExists(input.branchId))) {
      throw new AppError(404, 'BRANCH_NOT_FOUND', `Branch ${input.branchId} not found`);
    }
    const id = await this.repo.createCalendarEvent(input);
    return this.repo.getCalendarEvent(id);
  }

  async deleteCalendarEvent(eventId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getCalendarEvent(eventId);
    if (!existing) throw new AppError(404, 'CALENDAR_EVENT_NOT_FOUND', `Calendar event ${eventId} not found`);
    await this.repo.deleteCalendarEvent(eventId);
    return { deleted: true, id: eventId };
  }
}
