import type { AuthContext } from '../../core';
import type {
  AcademicCalendarRow,
  BatchSubjectLookup,
  ExamScheduleItemRow,
  LectureScheduleRow,
  RoomLookup,
  TeacherLookup,
} from './types';

function toUtcIso(value: string): string {
  return new Date(Date.parse(value)).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export class TimetableRepository {
  constructor(private readonly db: D1Database) {}

  // -------------------------------------------------------------------------
  // Lookups & Ownership
  // -------------------------------------------------------------------------

  async getBatchSubjectLookup(batchSubjectId: number): Promise<BatchSubjectLookup | null> {
    return this.db
      .prepare(
        `SELECT bs.id, bs.batch_id, b.name AS batch_name, b.status AS batch_status,
                b.capacity AS batch_capacity, b.branch_id, b.academic_year_id,
                ay.start_date AS academic_year_start, ay.end_date AS academic_year_end,
                bs.subject_id, s.name AS subject_name
         FROM batch_subjects bs
         JOIN batches b ON b.id = bs.batch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN subjects s ON s.id = bs.subject_id
         WHERE bs.id = ? LIMIT 1`,
      )
      .bind(batchSubjectId)
      .first<BatchSubjectLookup>();
  }

  async getRoomLookup(roomId: number): Promise<RoomLookup | null> {
    return this.db
      .prepare('SELECT id, branch_id, name, capacity FROM rooms WHERE id = ? LIMIT 1')
      .bind(roomId)
      .first<RoomLookup>();
  }

  async getTeacherLookup(teacherId: number): Promise<TeacherLookup | null> {
    return this.db
      .prepare(
        `SELECT t.id, t.user_id, u.full_name, u.status AS user_status
         FROM teachers t JOIN users u ON u.id = t.user_id
         WHERE t.id = ? LIMIT 1`,
      )
      .bind(teacherId)
      .first<TeacherLookup>();
  }

  async isTeacherAssignedToBatchSubject(teacherId: number, batchSubjectId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM teacher_assignments WHERE teacher_id = ? AND batch_subject_id = ? LIMIT 1')
      .bind(teacherId, batchSubjectId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async isTeacherAssignedToBatch(teacherId: number, batchId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `SELECT 1 AS ok FROM teacher_assignments ta
         JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
         WHERE ta.teacher_id = ? AND bs.batch_id = ? LIMIT 1`,
      )
      .bind(teacherId, batchId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async isStudentEnrolledInBatch(studentId: number, batchId: number): Promise<boolean> {
    const row = await this.db
      .prepare("SELECT 1 AS ok FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active' LIMIT 1")
      .bind(studentId, batchId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async branchExists(branchId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM branches WHERE id = ? LIMIT 1')
      .bind(branchId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  // -------------------------------------------------------------------------
  // Lecture Queries
  // -------------------------------------------------------------------------

  private lectureSelectSql(): string {
    return `
      SELECT
        l.id, l.batch_subject_id,
        bs.batch_id, b.name AS batch_name,
        b.academic_year_id, ay.name AS academic_year_name,
        b.branch_id, br.name AS branch_name,
        bs.subject_id, s.name AS subject_name, s.code AS subject_code,
        l.teacher_id, u.full_name AS teacher_name, t.employee_code,
        l.room_id, r.name AS room_name, r.capacity AS room_capacity,
        b.capacity AS batch_capacity,
        l.starts_at, l.ends_at, l.status
      FROM lecture_schedules l
      JOIN batch_subjects bs ON bs.id = l.batch_subject_id
      JOIN batches b ON b.id = bs.batch_id
      JOIN academic_years ay ON ay.id = b.academic_year_id
      JOIN branches br ON br.id = b.branch_id
      JOIN subjects s ON s.id = bs.subject_id
      JOIN teachers t ON t.id = l.teacher_id
      JOIN users u ON u.id = t.user_id
      JOIN rooms r ON r.id = l.room_id
    `;
  }

  async getLectureById(lectureId: number): Promise<LectureScheduleRow | null> {
    return this.db
      .prepare(`${this.lectureSelectSql()} WHERE l.id = ? LIMIT 1`)
      .bind(lectureId)
      .first<LectureScheduleRow>();
  }

  async listLectures(
    filters: {
      batchId?: number;
      teacherId?: number;
      roomId?: number;
      subjectId?: number;
      branchId?: number;
      status?: string;
      fromDate?: string;
      toDate?: string;
      includeCancelled?: boolean;
      sortOrder?: 'asc' | 'desc';
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: LectureScheduleRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.batchId !== undefined) {
      conditions.push('bs.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.teacherId !== undefined) {
      conditions.push('l.teacher_id = ?');
      params.push(filters.teacherId);
    }
    if (filters.roomId !== undefined) {
      conditions.push('l.room_id = ?');
      params.push(filters.roomId);
    }
    if (filters.subjectId !== undefined) {
      conditions.push('bs.subject_id = ?');
      params.push(filters.subjectId);
    }
    if (filters.branchId !== undefined) {
      conditions.push('b.branch_id = ?');
      params.push(filters.branchId);
    }
    if (filters.status) {
      conditions.push('l.status = ?');
      params.push(filters.status);
    } else if (filters.includeCancelled === false) {
      conditions.push("l.status <> 'cancelled'");
    }
    if (filters.fromDate) {
      conditions.push('substr(l.starts_at, 1, 10) >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      conditions.push('substr(l.starts_at, 1, 10) <= ?');
      params.push(filters.toDate);
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return { rows: [], total: 0 };
      conditions.push('l.teacher_id = ?');
      params.push(auth.teacherId);
    } else if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.student_id = ? AND e.batch_id = bs.batch_id AND e.status = 'active'
        )`,
      );
      params.push(auth.studentId);
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = `
      FROM lecture_schedules l
      JOIN batch_subjects bs ON bs.id = l.batch_subject_id
      JOIN batches b ON b.id = bs.batch_id
    `;
    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const dir = filters.sortOrder === 'desc' ? 'DESC' : 'ASC';
    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(`${this.lectureSelectSql()} ${whereSql} ORDER BY l.starts_at ${dir}, l.id ${dir} LIMIT ? OFFSET ?`)
      .bind(...params, filters.limit, offset)
      .all<LectureScheduleRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async listLecturesInRange(
    filters: {
      rangeStartUtc: string;
      rangeEndUtc: string;
      batchId?: number;
      teacherId?: number;
      roomId?: number;
      branchId?: number;
      includeCancelled?: boolean;
    },
    auth: AuthContext,
  ): Promise<LectureScheduleRow[]> {
    const conditions: string[] = ['l.starts_at < ?', 'l.ends_at > ?'];
    const params: unknown[] = [filters.rangeEndUtc, filters.rangeStartUtc];

    if (filters.batchId !== undefined) {
      conditions.push('bs.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.teacherId !== undefined) {
      conditions.push('l.teacher_id = ?');
      params.push(filters.teacherId);
    }
    if (filters.roomId !== undefined) {
      conditions.push('l.room_id = ?');
      params.push(filters.roomId);
    }
    if (filters.branchId !== undefined) {
      conditions.push('b.branch_id = ?');
      params.push(filters.branchId);
    }
    if (!filters.includeCancelled) {
      conditions.push("l.status <> 'cancelled'");
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return [];
      conditions.push('l.teacher_id = ?');
      params.push(auth.teacherId);
    } else if (auth.role === 'STUDENT') {
      if (!auth.studentId) return [];
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.student_id = ? AND e.batch_id = bs.batch_id AND e.status = 'active'
        )`,
      );
      params.push(auth.studentId);
    }

    const res = await this.db
      .prepare(`${this.lectureSelectSql()} WHERE ${conditions.join(' AND ')} ORDER BY l.starts_at ASC, l.id ASC`)
      .bind(...params)
      .all<LectureScheduleRow>();
    return res.results;
  }

  // -------------------------------------------------------------------------
  // Conflict Detection Queries
  // -------------------------------------------------------------------------

  async findTeacherOverlap(teacherId: number, startsAt: string, endsAt: string, excludeLectureId?: number) {
    const ex = excludeLectureId !== undefined ? 'AND l.id <> ?' : '';
    const params: unknown[] = [teacherId, endsAt, startsAt];
    if (excludeLectureId !== undefined) params.push(excludeLectureId);
    return this.db
      .prepare(
        `SELECT l.id, l.starts_at, l.ends_at, b.name AS batch_name
         FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         JOIN batches b ON b.id = bs.batch_id
         WHERE l.teacher_id = ? AND l.status <> 'cancelled'
           AND l.starts_at < ? AND l.ends_at > ? ${ex}
         LIMIT 1`,
      )
      .bind(...params)
      .first<{ id: number; starts_at: string; ends_at: string; batch_name: string }>();
  }

  async findRoomOverlap(roomId: number, startsAt: string, endsAt: string, excludeLectureId?: number) {
    const ex = excludeLectureId !== undefined ? 'AND l.id <> ?' : '';
    const params: unknown[] = [roomId, endsAt, startsAt];
    if (excludeLectureId !== undefined) params.push(excludeLectureId);
    return this.db
      .prepare(
        `SELECT l.id, l.starts_at, l.ends_at, b.name AS batch_name
         FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         JOIN batches b ON b.id = bs.batch_id
         WHERE l.room_id = ? AND l.status <> 'cancelled'
           AND l.starts_at < ? AND l.ends_at > ? ${ex}
         LIMIT 1`,
      )
      .bind(...params)
      .first<{ id: number; starts_at: string; ends_at: string; batch_name: string }>();
  }

  async findBatchOverlap(batchId: number, startsAt: string, endsAt: string, excludeLectureId?: number) {
    const ex = excludeLectureId !== undefined ? 'AND l.id <> ?' : '';
    const params: unknown[] = [batchId, endsAt, startsAt];
    if (excludeLectureId !== undefined) params.push(excludeLectureId);
    return this.db
      .prepare(
        `SELECT l.id, l.starts_at, l.ends_at, s.name AS subject_name
         FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         JOIN subjects s ON s.id = bs.subject_id
         WHERE bs.batch_id = ? AND l.status <> 'cancelled'
           AND l.starts_at < ? AND l.ends_at > ? ${ex}
         LIMIT 1`,
      )
      .bind(...params)
      .first<{ id: number; starts_at: string; ends_at: string; subject_name: string }>();
  }

  async isTeacherOnApprovedLeave(teacherId: number, startDate: string, endDate: string) {
    return this.db
      .prepare(
        `SELECT id, start_date, end_date FROM teacher_leaves
         WHERE teacher_id = ? AND status = 'approved'
           AND start_date <= ? AND end_date >= ?
         LIMIT 1`,
      )
      .bind(teacherId, endDate, startDate)
      .first<{ id: number; start_date: string; end_date: string }>();
  }

  async getTeacherAvailabilityWindows(teacherId: number, weekday: number) {
    const res = await this.db
      .prepare('SELECT start_time, end_time FROM teacher_availability WHERE teacher_id = ? AND weekday = ?')
      .bind(teacherId, weekday)
      .all<{ start_time: string; end_time: string }>();
    return res.results;
  }

  async getTeacherAnyAvailabilityCount(teacherId: number): Promise<number> {
    const row = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM teacher_availability WHERE teacher_id = ?')
      .bind(teacherId)
      .first<{ cnt: number }>();
    return row?.cnt ?? 0;
  }

  async findExamBatchOverlap(batchId: number, startsAt: string, endsAt: string) {
    const res = await this.db
      .prepare(
        `SELECT es.id AS exam_subject_id, ex.id AS exam_id, ex.title AS exam_title,
                es.starts_at, es.ends_at, es.duration_minutes
         FROM exam_subjects es
         JOIN examinations ex ON ex.id = es.exam_id
         WHERE ex.batch_id = ? AND ex.status <> 'cancelled'
           AND es.starts_at < ?`,
      )
      .bind(batchId, endsAt)
      .all<{
        exam_subject_id: number;
        exam_id: number;
        exam_title: string;
        starts_at: string;
        ends_at: string | null;
        duration_minutes: number;
      }>();
    const targetStartMs = Date.parse(startsAt);
    const targetEndMs = Date.parse(endsAt);
    for (const row of res.results) {
      const eStart = Date.parse(row.starts_at);
      const eEnd = row.ends_at ? Date.parse(row.ends_at) : eStart + (row.duration_minutes || 60) * 60_000;
      if (eStart < targetEndMs && eEnd > targetStartMs) {
        return {
          ...row,
          computed_ends_at: new Date(eEnd).toISOString().replace(/\.\d{3}Z$/, 'Z'),
        };
      }
    }
    return null;
  }

  async findExamRoomOverlap(roomId: number, startsAt: string, endsAt: string) {
    const res = await this.db
      .prepare(
        `SELECT es.id AS exam_subject_id, ex.id AS exam_id, ex.title AS exam_title,
                es.starts_at, es.ends_at, es.duration_minutes
         FROM exam_subjects es
         JOIN examinations ex ON ex.id = es.exam_id
         WHERE es.room_id = ? AND ex.status <> 'cancelled'
           AND es.starts_at < ?`,
      )
      .bind(roomId, endsAt)
      .all<{
        exam_subject_id: number;
        exam_id: number;
        exam_title: string;
        starts_at: string;
        ends_at: string | null;
        duration_minutes: number;
      }>();
    const targetStartMs = Date.parse(startsAt);
    const targetEndMs = Date.parse(endsAt);
    for (const row of res.results) {
      const eStart = Date.parse(row.starts_at);
      const eEnd = row.ends_at ? Date.parse(row.ends_at) : eStart + (row.duration_minutes || 60) * 60_000;
      if (eStart < targetEndMs && eEnd > targetStartMs) {
        return {
          ...row,
          computed_ends_at: new Date(eEnd).toISOString().replace(/\.\d{3}Z$/, 'Z'),
        };
      }
    }
    return null;
  }

  async findHolidayOnDate(branchId: number, dateStr: string) {
    return this.db
      .prepare(
        "SELECT id, title, event_date FROM academic_calendar WHERE branch_id = ? AND event_date = ? AND kind = 'holiday' LIMIT 1",
      )
      .bind(branchId, dateStr)
      .first<{ id: number; title: string; event_date: string }>();
  }

  // -------------------------------------------------------------------------
  // Atomic Writes (Race-Safe Conflict Guards Inside SQLite)
  // -------------------------------------------------------------------------

  async createLectureAtomic(input: {
    batchSubjectId: number;
    batchId: number;
    teacherId: number;
    roomId: number;
    startsAt: string;
    endsAt: string;
    localStartDate: string;
    localEndDate: string;
    actorId: number;
    now: string;
  }): Promise<number | null> {
    const startUtc = toUtcIso(input.startsAt);
    const endUtc = toUtcIso(input.endsAt);

    const inserted = await this.db
      .prepare(
        `INSERT INTO lecture_schedules (batch_subject_id, teacher_id, room_id, starts_at, ends_at, status)
         SELECT ?, ?, ?, ?, ?, 'scheduled'
         WHERE NOT EXISTS (
           SELECT 1 FROM lecture_schedules l
           WHERE l.teacher_id = ? AND l.status <> 'cancelled'
             AND l.starts_at < ? AND l.ends_at > ?
         )
         AND NOT EXISTS (
           SELECT 1 FROM lecture_schedules l
           WHERE l.room_id = ? AND l.status <> 'cancelled'
             AND l.starts_at < ? AND l.ends_at > ?
         )
         AND NOT EXISTS (
           SELECT 1 FROM lecture_schedules l
           JOIN batch_subjects bs ON bs.id = l.batch_subject_id
           WHERE bs.batch_id = ? AND l.status <> 'cancelled'
             AND l.starts_at < ? AND l.ends_at > ?
         )
         AND NOT EXISTS (
           SELECT 1 FROM teacher_leaves tl
           WHERE tl.teacher_id = ? AND tl.status = 'approved'
             AND tl.start_date <= ? AND tl.end_date >= ?
         )`,
      )
      .bind(
        input.batchSubjectId,
        input.teacherId,
        input.roomId,
        startUtc,
        endUtc,
        input.teacherId,
        endUtc,
        startUtc,
        input.roomId,
        endUtc,
        startUtc,
        input.batchId,
        endUtc,
        startUtc,
        input.teacherId,
        input.localEndDate,
        input.localStartDate,
      )
      .run();

    if (Number(inserted.meta.changes ?? 0) === 0) return null;
    const lectureId = Number(inserted.meta.last_row_id);
    await this.db
      .prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, 'lecture', ?, 'scheduled', ?, ?)`,
      )
      .bind(input.actorId, lectureId, `Batch ${input.batchId}, Room ${input.roomId}, ${startUtc} - ${endUtc}`, input.now)
      .run();
    return lectureId;
  }

  async updateLectureAtomic(input: {
    lectureId: number;
    batchSubjectId: number;
    batchId: number;
    teacherId: number;
    roomId: number;
    startsAt: string;
    endsAt: string;
    status: string;
    localStartDate: string;
    localEndDate: string;
    actorId: number;
    action: string;
    reason: string | null;
    now: string;
  }): Promise<boolean> {
    const startUtc = toUtcIso(input.startsAt);
    const endUtc = toUtcIso(input.endsAt);

    const res =
      input.status === 'cancelled'
        ? await this.db
            .prepare("UPDATE lecture_schedules SET status = 'cancelled' WHERE id = ?")
            .bind(input.lectureId)
            .run()
        : await this.db
            .prepare(
              `UPDATE lecture_schedules
               SET batch_subject_id = ?, teacher_id = ?, room_id = ?, starts_at = ?, ends_at = ?, status = ?
               WHERE id = ?
                 AND NOT EXISTS (
                   SELECT 1 FROM lecture_schedules l
                   WHERE l.teacher_id = ? AND l.id <> ? AND l.status <> 'cancelled'
                     AND l.starts_at < ? AND l.ends_at > ?
                 )
                 AND NOT EXISTS (
                   SELECT 1 FROM lecture_schedules l
                   WHERE l.room_id = ? AND l.id <> ? AND l.status <> 'cancelled'
                     AND l.starts_at < ? AND l.ends_at > ?
                 )
                 AND NOT EXISTS (
                   SELECT 1 FROM lecture_schedules l
                   JOIN batch_subjects bs ON bs.id = l.batch_subject_id
                   WHERE bs.batch_id = ? AND l.id <> ? AND l.status <> 'cancelled'
                     AND l.starts_at < ? AND l.ends_at > ?
                 )
                 AND NOT EXISTS (
                   SELECT 1 FROM teacher_leaves tl
                   WHERE tl.teacher_id = ? AND tl.status = 'approved'
                     AND tl.start_date <= ? AND tl.end_date >= ?
                 )`,
            )
            .bind(
              input.batchSubjectId,
              input.teacherId,
              input.roomId,
              startUtc,
              endUtc,
              input.status,
              input.lectureId,
              input.teacherId,
              input.lectureId,
              endUtc,
              startUtc,
              input.roomId,
              input.lectureId,
              endUtc,
              startUtc,
              input.batchId,
              input.lectureId,
              endUtc,
              startUtc,
              input.teacherId,
              input.localEndDate,
              input.localStartDate,
            )
            .run();

    if (Number(res.meta.changes ?? 0) === 0) return false;
    await this.db
      .prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, 'lecture', ?, ?, ?, ?)`,
      )
      .bind(input.actorId, input.lectureId, input.action, input.reason, input.now)
      .run();
    return true;
  }

  // -------------------------------------------------------------------------
  // Exam Schedule Integration & Academic Calendar
  // -------------------------------------------------------------------------

  async listExamSchedule(
    filters: { batchId?: number; roomId?: number; fromDate?: string; toDate?: string },
    auth: AuthContext,
  ): Promise<ExamScheduleItemRow[]> {
    const conditions: string[] = ["ex.status <> 'cancelled'"];
    const params: unknown[] = [];

    if (filters.batchId !== undefined) {
      conditions.push('ex.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.roomId !== undefined) {
      conditions.push('es.room_id = ?');
      params.push(filters.roomId);
    }
    if (filters.fromDate) {
      conditions.push('substr(es.starts_at, 1, 10) >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      conditions.push('substr(es.starts_at, 1, 10) <= ?');
      params.push(filters.toDate);
    }
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return [];
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs2 ON bs2.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs2.batch_id = ex.batch_id
        )`,
      );
      params.push(auth.teacherId);
    } else if (auth.role === 'STUDENT') {
      if (!auth.studentId) return [];
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.student_id = ? AND e.batch_id = ex.batch_id AND e.status = 'active'
        )`,
      );
      params.push(auth.studentId);
    }

    const res = await this.db
      .prepare(
        `SELECT es.id AS exam_subject_id, ex.id AS exam_id, ex.title AS exam_title, ex.status AS exam_status,
                ex.batch_id, b.name AS batch_name, bs.subject_id, s.name AS subject_name,
                es.room_id, r.name AS room_name, es.starts_at, es.ends_at, es.duration_minutes
         FROM exam_subjects es
         JOIN examinations ex ON ex.id = es.exam_id
         JOIN batches b ON b.id = ex.batch_id
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN subjects s ON s.id = bs.subject_id
         LEFT JOIN rooms r ON r.id = es.room_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY es.starts_at ASC`,
      )
      .bind(...params)
      .all<ExamScheduleItemRow>();
    return res.results;
  }

  async listCalendarEvents(filters: {
    branchId?: number;
    kind?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<AcademicCalendarRow[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.branchId !== undefined) {
      conditions.push('ac.branch_id = ?');
      params.push(filters.branchId);
    }
    if (filters.kind) {
      conditions.push('ac.kind = ?');
      params.push(filters.kind);
    }
    if (filters.fromDate) {
      conditions.push('ac.event_date >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      conditions.push('ac.event_date <= ?');
      params.push(filters.toDate);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db
      .prepare(
        `SELECT ac.id, ac.branch_id, br.name AS branch_name, ac.event_date, ac.title, ac.kind
         FROM academic_calendar ac JOIN branches br ON br.id = ac.branch_id
         ${whereSql}
         ORDER BY ac.event_date ASC, ac.id ASC`,
      )
      .bind(...params)
      .all<AcademicCalendarRow>();
    return res.results;
  }

  async createCalendarEvent(input: {
    branchId: number;
    eventDate: string;
    title: string;
    kind: string;
  }): Promise<number> {
    const res = await this.db
      .prepare('INSERT INTO academic_calendar (branch_id, event_date, title, kind) VALUES (?, ?, ?, ?)')
      .bind(input.branchId, input.eventDate, input.title, input.kind)
      .run();
    return Number(res.meta.last_row_id);
  }

  async getCalendarEvent(eventId: number): Promise<AcademicCalendarRow | null> {
    return this.db
      .prepare(
        `SELECT ac.id, ac.branch_id, br.name AS branch_name, ac.event_date, ac.title, ac.kind
         FROM academic_calendar ac JOIN branches br ON br.id = ac.branch_id
         WHERE ac.id = ? LIMIT 1`,
      )
      .bind(eventId)
      .first<AcademicCalendarRow>();
  }

  async deleteCalendarEvent(eventId: number): Promise<boolean> {
    const res = await this.db.prepare('DELETE FROM academic_calendar WHERE id = ?').bind(eventId).run();
    return Number(res.meta.changes ?? 0) > 0;
  }
}
