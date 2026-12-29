import type { AuthContext } from '../../core';

export interface SessionRow {
  id: number;
  lecture_id: number | null;
  batch_id: number;
  batch_name: string;
  branch_id: number;
  attendance_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  subject_id: number | null;
  subject_name: string | null;
  subject_code: string | null;
  teacher_id: number | null;
  submitted_by: number;
  submitted_at: string;
  status: string;
  version: number;
  session_type: 'lecture' | 'daily';
}

export interface RosterStudentRow {
  enrollment_id: number;
  student_id: number;
  admission_number: string;
  student_name: string;
  record_id: number | null;
  status: string | null;
  arrival_at: string | null;
  remarks: string | null;
  record_version: number | null;
  approved_leave_id: number | null;
  approved_leave_reason: string | null;
}

export interface AttendanceRecordDetailRow {
  id: number;
  session_id: number;
  enrollment_id: number;
  student_id: number;
  batch_id: number;
  subject_id: number | null;
  teacher_id: number | null;
  lecture_id: number | null;
  lecture_starts_at: string | null;
  attendance_date: string | null;
  session_status: string;
  submitted_at: string;
  status: string;
  arrival_at: string | null;
  remarks: string | null;
  version: number;
}

export interface LeaveRequestRow {
  id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  from_date: string;
  to_date: string;
  reason: string;
  status: string;
}

export interface AlertRow {
  event_id: number;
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
  session_id: number | null;
  attendance_date: string | null;
  lecture_starts_at: string | null;
  delivery_id: number | null;
  delivery_status: string | null;
  guardian_id: number | null;
  guardian_name: string | null;
  attempts: number | null;
  delivery_updated_at: string | null;
}

/**
 * Converts a YYYY-MM-DD Asia/Kolkata date into UTC ISO bounds [startUtc, endUtc).
 */
export function kolkataDateToUtcRange(dateStr: string): { startUtc: string; endUtc: string } {
  // IST is UTC+05:30 (330 minutes ahead of UTC)
  const [y, m, d] = dateStr.split('-').map(Number);
  const startMs = Date.UTC(y, m - 1, d, 0, 0, 0) - 330 * 60_000;
  const endMs = startMs + 24 * 60 * 60_000;
  return {
    startUtc: new Date(startMs).toISOString().replace(/\.\d{3}Z$/, 'Z'),
    endUtc: new Date(endMs).toISOString().replace(/\.\d{3}Z$/, 'Z'),
  };
}

export class AttendanceRepository {
  constructor(private readonly db: D1Database) {}

  async isTeacherAssignedToBatch(teacherId: number, batchId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `SELECT 1 AS ok
         FROM teacher_assignments ta
         JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
         WHERE ta.teacher_id = ? AND bs.batch_id = ?
         LIMIT 1`,
      )
      .bind(teacherId, batchId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async isTeacherAssignedToBatchSubject(teacherId: number, batchSubjectId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `SELECT 1 AS ok
         FROM teacher_assignments
         WHERE teacher_id = ? AND batch_subject_id = ?
         LIMIT 1`,
      )
      .bind(teacherId, batchSubjectId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async getStudentActiveEnrollments(studentId: number): Promise<Array<{ id: number; batch_id: number }>> {
    const res = await this.db
      .prepare(`SELECT id, batch_id FROM enrollments WHERE student_id = ? AND status = 'active'`)
      .bind(studentId)
      .all<{ id: number; batch_id: number }>();
    return res.results;
  }

  async listSessions(
    filters: {
      date?: string;
      batchId?: number;
      subjectId?: number;
      status?: string;
      type?: 'lecture' | 'daily';
      limit: number;
      offset: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: SessionRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.type === 'lecture') {
      conditions.push('s.lecture_id IS NOT NULL');
    } else if (filters.type === 'daily') {
      conditions.push('s.lecture_id IS NULL');
    }

    if (filters.date) {
      const { startUtc, endUtc } = kolkataDateToUtcRange(filters.date);
      conditions.push(
        `((s.lecture_id IS NULL AND s.attendance_date = ?) OR (s.lecture_id IS NOT NULL AND l.starts_at >= ? AND l.starts_at < ?))`,
      );
      params.push(filters.date, startUtc, endUtc);
    }

    if (filters.batchId !== undefined) {
      conditions.push('COALESCE(bs.batch_id, s.batch_id) = ?');
      params.push(filters.batchId);
    }

    if (filters.subjectId !== undefined) {
      conditions.push('bs.subject_id = ?');
      params.push(filters.subjectId);
    }

    if (filters.status) {
      const dbStatus = filters.status === 'finalized' ? 'submitted' : filters.status;
      conditions.push('s.status = ?');
      params.push(dbStatus);
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) {
        return { rows: [], total: 0 };
      }
      conditions.push(
        `EXISTS (
          SELECT 1
          FROM teacher_assignments ta
          JOIN batch_subjects tbs ON tbs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ?
            AND tbs.batch_id = COALESCE(bs.batch_id, s.batch_id)
            AND (bs.id IS NULL OR tbs.id = bs.id)
        )`,
      );
      params.push(auth.teacherId);
    } else if (auth.role === 'STUDENT') {
      if (!auth.studentId) {
        return { rows: [], total: 0 };
      }
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.student_id = ? AND e.batch_id = COALESCE(bs.batch_id, s.batch_id)
        )`,
      );
      params.push(auth.studentId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM attendance_sessions s
      LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
      LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
      LEFT JOIN subjects sub ON sub.id = bs.subject_id
      JOIN batches b ON b.id = COALESCE(bs.batch_id, s.batch_id)
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const dataRes = await this.db
      .prepare(
        `SELECT
           s.id,
           s.lecture_id,
           b.id AS batch_id,
           b.name AS batch_name,
           b.branch_id,
           s.attendance_date,
           l.starts_at,
           l.ends_at,
           sub.id AS subject_id,
           sub.name AS subject_name,
           sub.code AS subject_code,
           l.teacher_id,
           s.submitted_by,
           s.submitted_at,
           s.status,
           s.version,
           CASE WHEN s.lecture_id IS NOT NULL THEN 'lecture' ELSE 'daily' END AS session_type
         ${baseFrom}
         ${whereSql}
         ORDER BY COALESCE(l.starts_at, s.attendance_date || 'T00:00:00Z') DESC, s.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, filters.offset)
      .all<SessionRow>();

    return {
      rows: dataRes.results,
      total: countRow?.total ?? 0,
    };
  }

  async getSessionById(sessionId: number): Promise<SessionRow | null> {
    return this.db
      .prepare(
        `SELECT
           s.id,
           s.lecture_id,
           b.id AS batch_id,
           b.name AS batch_name,
           b.branch_id,
           s.attendance_date,
           l.starts_at,
           l.ends_at,
           sub.id AS subject_id,
           sub.name AS subject_name,
           sub.code AS subject_code,
           l.teacher_id,
           s.submitted_by,
           s.submitted_at,
           s.status,
           s.version,
           CASE WHEN s.lecture_id IS NOT NULL THEN 'lecture' ELSE 'daily' END AS session_type
         FROM attendance_sessions s
         LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
         LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         LEFT JOIN subjects sub ON sub.id = bs.subject_id
         JOIN batches b ON b.id = COALESCE(bs.batch_id, s.batch_id)
         WHERE s.id = ?
         LIMIT 1`,
      )
      .bind(sessionId)
      .first<SessionRow>();
  }

  async getLectureInfo(lectureId: number): Promise<{
    id: number;
    batch_subject_id: number;
    batch_id: number;
    teacher_id: number;
    starts_at: string;
    status: string;
  } | null> {
    return this.db
      .prepare(
        `SELECT l.id, l.batch_subject_id, bs.batch_id, l.teacher_id, l.starts_at, l.status
         FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         WHERE l.id = ?
         LIMIT 1`,
      )
      .bind(lectureId)
      .first();
  }

  async batchExists(batchId: number): Promise<boolean> {
    const row = await this.db
      .prepare(`SELECT 1 AS ok FROM batches WHERE id = ? AND status = 'active' LIMIT 1`)
      .bind(batchId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async findDuplicateSession(input: {
    lectureId?: number;
    batchId?: number;
    attendanceDate?: string;
  }): Promise<number | null> {
    if (input.lectureId !== undefined) {
      const row = await this.db
        .prepare('SELECT id FROM attendance_sessions WHERE lecture_id = ? LIMIT 1')
        .bind(input.lectureId)
        .first<{ id: number }>();
      return row?.id ?? null;
    }
    const row = await this.db
      .prepare(
        'SELECT id FROM attendance_sessions WHERE lecture_id IS NULL AND batch_id = ? AND attendance_date = ? LIMIT 1',
      )
      .bind(input.batchId, input.attendanceDate)
      .first<{ id: number }>();
    return row?.id ?? null;
  }

  async createDraftSession(input: {
    lectureId: number | null;
    batchId: number | null;
    attendanceDate: string | null;
    submittedBy: number;
    submittedAt: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO attendance_sessions (lecture_id, batch_id, attendance_date, submitted_by, submitted_at, status, version)
         VALUES (?, ?, ?, ?, ?, 'draft', 1)`,
      )
      .bind(
        input.lectureId,
        input.batchId,
        input.attendanceDate,
        input.submittedBy,
        input.submittedAt,
      )
      .run();
    return Number(res.meta.last_row_id);
  }

  async getSessionRoster(
    sessionId: number,
    batchId: number,
    sessionDate: string,
  ): Promise<RosterStudentRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           e.id AS enrollment_id,
           st.id AS student_id,
           st.admission_number,
           st.name AS student_name,
           ar.id AS record_id,
           ar.status,
           ar.arrival_at,
           ar.remarks,
           ar.version AS record_version,
           slr.id AS approved_leave_id,
           slr.reason AS approved_leave_reason
         FROM enrollments e
         JOIN students st ON st.id = e.student_id
         LEFT JOIN attendance_records ar ON ar.session_id = ? AND ar.enrollment_id = e.id
         LEFT JOIN student_leave_requests slr
           ON slr.enrollment_id = e.id
          AND slr.status = 'approved'
          AND slr.from_date <= ?
          AND slr.to_date >= ?
         WHERE e.batch_id = ?
           AND e.status = 'active'
           AND st.status = 'active'
         ORDER BY st.name ASC, st.id ASC`,
      )
      .bind(sessionId, sessionDate, sessionDate, batchId)
      .all<RosterStudentRow>();
    return res.results;
  }

  async getActiveEnrollmentIdsForBatch(batchId: number): Promise<Set<number>> {
    const res = await this.db
      .prepare(`SELECT id FROM enrollments WHERE batch_id = ? AND status = 'active'`)
      .bind(batchId)
      .all<{ id: number }>();
    return new Set(res.results.map((r) => r.id));
  }

  async saveDraftRecordsBatch(
    sessionId: number,
    submittedBy: number,
    submittedAt: string,
    records: Array<{
      enrollmentId: number;
      status: string;
      arrivalAt: string | null;
      remarks: string | null;
    }>,
  ): Promise<void> {
    const stmts: D1PreparedStatement[] = [
      this.db
        .prepare(
          `UPDATE attendance_sessions
           SET submitted_by = ?, submitted_at = ?
           WHERE id = ? AND status = 'draft'`,
        )
        .bind(submittedBy, submittedAt, sessionId),
    ];

    for (const rec of records) {
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO attendance_records (session_id, enrollment_id, status, arrival_at, remarks, version)
             VALUES (?, ?, ?, ?, ?, 1)
             ON CONFLICT(session_id, enrollment_id) DO UPDATE SET
               status = excluded.status,
               arrival_at = excluded.arrival_at,
               remarks = excluded.remarks,
               version = attendance_records.version + 1`,
          )
          .bind(sessionId, rec.enrollmentId, rec.status, rec.arrivalAt, rec.remarks),
      );
    }

    await this.db.batch(stmts);
  }

  async finalizeSessionBatch(params: {
    sessionId: number;
    submittedBy: number;
    submittedAt: string;
    dueAt: string;
    notificationStatus: 'pending' | 'suppressed';
    records?: Array<{
      enrollmentId: number;
      status: string;
      arrivalAt: string | null;
      remarks: string | null;
    }>;
  }): Promise<void> {
    const stmts: D1PreparedStatement[] = [];

    if (params.records && params.records.length > 0) {
      for (const rec of params.records) {
        stmts.push(
          this.db
            .prepare(
              `INSERT INTO attendance_records (session_id, enrollment_id, status, arrival_at, remarks, version)
               VALUES (?, ?, ?, ?, ?, 1)
               ON CONFLICT(session_id, enrollment_id) DO UPDATE SET
                 status = excluded.status,
                 arrival_at = excluded.arrival_at,
                 remarks = excluded.remarks,
                 version = attendance_records.version + 1`,
            )
            .bind(params.sessionId, rec.enrollmentId, rec.status, rec.arrivalAt, rec.remarks),
        );
      }
    }

    stmts.push(
      this.db
        .prepare(
          `UPDATE attendance_sessions
           SET status = 'submitted',
               submitted_by = ?,
               submitted_at = ?,
               version = version + 1
           WHERE id = ?`,
        )
        .bind(params.submittedBy, params.submittedAt, params.sessionId),
    );

    // Schedule versioned absence notification events for eligible absent students
    // who have a verified primary guardian with WhatsApp opt-in.
    stmts.push(
      this.db
        .prepare(
          `INSERT INTO notification_events (
             enrollment_id,
             event_type,
             source_type,
             source_id,
             source_version,
             due_at,
             status
           )
           SELECT
             r.enrollment_id,
             'absence',
             'attendance_records',
             r.id,
             r.version,
             ?,
             ?
           FROM attendance_records r
           JOIN enrollments e ON e.id = r.enrollment_id
           JOIN student_guardians sg ON sg.student_id = e.student_id AND sg.is_primary = 1
           JOIN guardians g ON g.id = sg.guardian_id
           WHERE r.session_id = ?
             AND r.status = 'absent'
             AND g.verified_at IS NOT NULL
             AND g.whatsapp_opt_in = 1
           ON CONFLICT(event_type, source_type, source_id, source_version, enrollment_id) DO NOTHING`,
        )
        .bind(params.dueAt, params.notificationStatus, params.sessionId),
    );

    stmts.push(
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'attendance_sessions', ?, 'finalize', 'Session finalized', ?)`,
        )
        .bind(params.submittedBy, params.sessionId, params.submittedAt),
    );

    await this.db.batch(stmts);
  }

  async getRegister(
    filters: {
      dateFrom?: string;
      dateTo?: string;
      batchId?: number;
      subjectId?: number;
      studentId?: number;
      status?: string;
      type?: 'lecture' | 'daily';
      limit: number;
      offset: number;
    },
    auth: AuthContext,
  ): Promise<{
    rows: Array<{
      record_id: number;
      session_id: number;
      session_type: 'lecture' | 'daily';
      session_status: string;
      attendance_date: string | null;
      starts_at: string | null;
      batch_id: number;
      batch_name: string;
      subject_id: number | null;
      subject_name: string | null;
      enrollment_id: number;
      student_id: number;
      student_name: string;
      admission_number: string;
      status: string;
      arrival_at: string | null;
      remarks: string | null;
      version: number;
    }>;
    total: number;
    studentSummary: Array<Record<string, unknown>>;
    batchSummary: Array<Record<string, unknown>>;
  }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.type === 'lecture') {
      conditions.push('s.lecture_id IS NOT NULL');
    } else if (filters.type === 'daily') {
      conditions.push('s.lecture_id IS NULL');
    }

    if (filters.dateFrom) {
      const { startUtc } = kolkataDateToUtcRange(filters.dateFrom);
      conditions.push(
        `((s.lecture_id IS NULL AND s.attendance_date >= ?) OR (s.lecture_id IS NOT NULL AND l.starts_at >= ?))`,
      );
      params.push(filters.dateFrom, startUtc);
    }

    if (filters.dateTo) {
      const { endUtc } = kolkataDateToUtcRange(filters.dateTo);
      conditions.push(
        `((s.lecture_id IS NULL AND s.attendance_date <= ?) OR (s.lecture_id IS NOT NULL AND l.starts_at < ?))`,
      );
      params.push(filters.dateTo, endUtc);
    }

    if (filters.batchId !== undefined) {
      conditions.push('e.batch_id = ?');
      params.push(filters.batchId);
    }

    if (filters.subjectId !== undefined) {
      conditions.push('bs.subject_id = ?');
      params.push(filters.subjectId);
    }

    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }

    if (filters.status) {
      conditions.push('r.status = ?');
      params.push(filters.status);
    }

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) {
        return { rows: [], total: 0, studentSummary: [], batchSummary: [] };
      }
      conditions.push('e.student_id = ?');
      params.push(auth.studentId);
    } else if (auth.role === 'TEACHER') {
      if (!auth.teacherId) {
        return { rows: [], total: 0, studentSummary: [], batchSummary: [] };
      }
      conditions.push(
        `EXISTS (
          SELECT 1
          FROM teacher_assignments ta
          JOIN batch_subjects tbs ON tbs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ?
            AND tbs.batch_id = e.batch_id
            AND (bs.id IS NULL OR tbs.id = bs.id)
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM attendance_records r
      JOIN attendance_sessions s ON s.id = r.session_id
      JOIN enrollments e ON e.id = r.enrollment_id
      JOIN students st ON st.id = e.student_id
      JOIN batches b ON b.id = e.batch_id
      LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
      LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
      LEFT JOIN subjects sub ON sub.id = bs.subject_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const rowsRes = await this.db
      .prepare(
        `SELECT
           r.id AS record_id,
           r.session_id,
           CASE WHEN s.lecture_id IS NOT NULL THEN 'lecture' ELSE 'daily' END AS session_type,
           s.status AS session_status,
           s.attendance_date,
           l.starts_at,
           b.id AS batch_id,
           b.name AS batch_name,
           sub.id AS subject_id,
           sub.name AS subject_name,
           r.enrollment_id,
           st.id AS student_id,
           st.name AS student_name,
           st.admission_number,
           r.status,
           r.arrival_at,
           r.remarks,
           r.version
         ${baseFrom}
         ${whereSql}
         ORDER BY COALESCE(l.starts_at, s.attendance_date || 'T00:00:00Z') DESC, r.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, filters.offset)
      .all<{
        record_id: number;
        session_id: number;
        session_type: 'lecture' | 'daily';
        session_status: string;
        attendance_date: string | null;
        starts_at: string | null;
        batch_id: number;
        batch_name: string;
        subject_id: number | null;
        subject_name: string | null;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        admission_number: string;
        status: string;
        arrival_at: string | null;
        remarks: string | null;
        version: number;
      }>();

    // Summary stats from reporting views (scoped by role)
    const studentConds: string[] = [];
    const studentParams: unknown[] = [];
    if (auth.role === 'STUDENT' && auth.studentId) {
      studentConds.push('student_id = ?');
      studentParams.push(auth.studentId);
    } else if (filters.studentId !== undefined) {
      studentConds.push('student_id = ?');
      studentParams.push(filters.studentId);
    }
    if (filters.batchId !== undefined) {
      studentConds.push('batch_id = ?');
      studentParams.push(filters.batchId);
    }
    if (auth.role === 'TEACHER' && auth.teacherId) {
      studentConds.push(
        `batch_id IN (SELECT bs.batch_id FROM teacher_assignments ta JOIN batch_subjects bs ON bs.id = ta.batch_subject_id WHERE ta.teacher_id = ?)`,
      );
      studentParams.push(auth.teacherId);
    }

    const studentWhere = studentConds.length > 0 ? `WHERE ${studentConds.join(' AND ')}` : '';
    const studentSummaryRes = await this.db
      .prepare(`SELECT * FROM v_student_attendance ${studentWhere} LIMIT 100`)
      .bind(...studentParams)
      .all<Record<string, unknown>>();

    let batchSummary: Array<Record<string, unknown>> = [];
    if (auth.role !== 'STUDENT') {
      const batchConds: string[] = [];
      const batchParams: unknown[] = [];
      if (filters.batchId !== undefined) {
        batchConds.push('batch_id = ?');
        batchParams.push(filters.batchId);
      }
      if (auth.role === 'TEACHER' && auth.teacherId) {
        batchConds.push(
          `batch_id IN (SELECT bs.batch_id FROM teacher_assignments ta JOIN batch_subjects bs ON bs.id = ta.batch_subject_id WHERE ta.teacher_id = ?)`,
        );
        batchParams.push(auth.teacherId);
      }
      const batchWhere = batchConds.length > 0 ? `WHERE ${batchConds.join(' AND ')}` : '';
      const batchSummaryRes = await this.db
        .prepare(`SELECT * FROM v_batch_attendance ${batchWhere} LIMIT 50`)
        .bind(...batchParams)
        .all<Record<string, unknown>>();
      batchSummary = batchSummaryRes.results;
    }

    return {
      rows: rowsRes.results,
      total: countRow?.total ?? 0,
      studentSummary: studentSummaryRes.results,
      batchSummary,
    };
  }

  async getRecordDetail(recordId: number): Promise<AttendanceRecordDetailRow | null> {
    return this.db
      .prepare(
        `SELECT
           r.id,
           r.session_id,
           r.enrollment_id,
           e.student_id,
           e.batch_id,
           bs.subject_id,
           l.teacher_id,
           s.lecture_id,
           l.starts_at AS lecture_starts_at,
           s.attendance_date,
           s.status AS session_status,
           s.submitted_at,
           r.status,
           r.arrival_at,
           r.remarks,
           r.version
         FROM attendance_records r
         JOIN attendance_sessions s ON s.id = r.session_id
         JOIN enrollments e ON e.id = r.enrollment_id
         LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
         LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         WHERE r.id = ?
         LIMIT 1`,
      )
      .bind(recordId)
      .first<AttendanceRecordDetailRow>();
  }

  async correctRecordBatch(params: {
    recordId: number;
    enrollmentId: number;
    actorId: number;
    oldStatus: string;
    newStatus: string;
    arrivalAt: string | null;
    remarks: string | null;
    reason: string;
    changedAt: string;
    newVersion: number;
    scheduleNewAbsenceEvent: boolean;
    dueAt: string;
    notificationStatus: 'pending' | 'suppressed';
  }): Promise<void> {
    const stmts: D1PreparedStatement[] = [
      this.db
        .prepare(
          `UPDATE attendance_records
           SET status = ?,
               arrival_at = ?,
               remarks = ?,
               version = ?
           WHERE id = ?`,
        )
        .bind(params.newStatus, params.arrivalAt, params.remarks, params.newVersion, params.recordId),
      this.db
        .prepare(
          `INSERT INTO attendance_corrections (record_id, changed_by, old_status, new_status, reason, changed_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          params.recordId,
          params.actorId,
          params.oldStatus,
          params.newStatus,
          params.reason,
          params.changedAt,
        ),
      // Invalidate any pending notification_events for this record by cancelling older versions
      this.db
        .prepare(
          `UPDATE notification_events
           SET status = 'cancelled'
           WHERE source_type = 'attendance_records'
             AND source_id = ?
             AND source_version < ?
             AND status = 'pending'`,
        )
        .bind(params.recordId, params.newVersion),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'attendance_records', ?, 'correct', ?, ?)`,
        )
        .bind(params.actorId, params.recordId, params.reason, params.changedAt),
    ];

    if (params.scheduleNewAbsenceEvent) {
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO notification_events (
               enrollment_id,
               event_type,
               source_type,
               source_id,
               source_version,
               due_at,
               status
             )
             SELECT
               e.id,
               'absence',
               'attendance_records',
               ?,
               ?,
               ?,
               ?
             FROM enrollments e
             JOIN student_guardians sg ON sg.student_id = e.student_id AND sg.is_primary = 1
             JOIN guardians g ON g.id = sg.guardian_id
             WHERE e.id = ?
               AND g.verified_at IS NOT NULL
               AND g.whatsapp_opt_in = 1
             ON CONFLICT(event_type, source_type, source_id, source_version, enrollment_id) DO NOTHING`,
          )
          .bind(
            params.recordId,
            params.newVersion,
            params.dueAt,
            params.notificationStatus,
            params.enrollmentId,
          ),
      );
    }

    await this.db.batch(stmts);
  }

  async listLeaves(
    filters: {
      status?: string;
      batchId?: number;
      studentId?: number;
      dateFrom?: string;
      dateTo?: string;
      limit: number;
      offset: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: LeaveRequestRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.status) {
      conditions.push('lr.status = ?');
      params.push(filters.status);
    }
    if (filters.batchId !== undefined) {
      conditions.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.dateFrom) {
      conditions.push('lr.to_date >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      conditions.push('lr.from_date <= ?');
      params.push(filters.dateTo);
    }

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push('e.student_id = ?');
      params.push(auth.studentId);
    } else if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return { rows: [], total: 0 };
      conditions.push(
        `EXISTS (
          SELECT 1
          FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.batch_id = e.batch_id
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM student_leave_requests lr
      JOIN enrollments e ON e.id = lr.enrollment_id
      JOIN students st ON st.id = e.student_id
      JOIN batches b ON b.id = e.batch_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const rowsRes = await this.db
      .prepare(
        `SELECT
           lr.id,
           lr.enrollment_id,
           st.id AS student_id,
           st.name AS student_name,
           st.admission_number,
           b.id AS batch_id,
           b.name AS batch_name,
           lr.from_date,
           lr.to_date,
           lr.reason,
           lr.status
         ${baseFrom}
         ${whereSql}
         ORDER BY lr.from_date DESC, lr.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, filters.offset)
      .all<LeaveRequestRow>();

    return {
      rows: rowsRes.results,
      total: countRow?.total ?? 0,
    };
  }

  async getEnrollmentById(enrollmentId: number): Promise<{
    id: number;
    student_id: number;
    batch_id: number;
    status: string;
  } | null> {
    return this.db
      .prepare('SELECT id, student_id, batch_id, status FROM enrollments WHERE id = ? LIMIT 1')
      .bind(enrollmentId)
      .first();
  }

  async hasOverlappingApprovedLeave(
    enrollmentId: number,
    fromDate: string,
    toDate: string,
    excludeLeaveId?: number,
  ): Promise<boolean> {
    const sql = excludeLeaveId
      ? `SELECT 1 AS ok FROM student_leave_requests
         WHERE enrollment_id = ? AND status = 'approved' AND id <> ?
           AND from_date <= ? AND to_date >= ? LIMIT 1`
      : `SELECT 1 AS ok FROM student_leave_requests
         WHERE enrollment_id = ? AND status = 'approved'
           AND from_date <= ? AND to_date >= ? LIMIT 1`;

    const row = excludeLeaveId
      ? await this.db.prepare(sql).bind(enrollmentId, excludeLeaveId, toDate, fromDate).first<{ ok: number }>()
      : await this.db.prepare(sql).bind(enrollmentId, toDate, fromDate).first<{ ok: number }>();

    return Boolean(row);
  }

  async createLeaveRequest(input: {
    enrollmentId: number;
    fromDate: string;
    toDate: string;
    reason: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO student_leave_requests (enrollment_id, from_date, to_date, reason, status)
         VALUES (?, ?, ?, ?, 'pending')`,
      )
      .bind(input.enrollmentId, input.fromDate, input.toDate, input.reason)
      .run();
    return Number(res.meta.last_row_id);
  }

  async getLeaveById(leaveId: number): Promise<LeaveRequestRow | null> {
    return this.db
      .prepare(
        `SELECT
           lr.id,
           lr.enrollment_id,
           st.id AS student_id,
           st.name AS student_name,
           st.admission_number,
           b.id AS batch_id,
           b.name AS batch_name,
           lr.from_date,
           lr.to_date,
           lr.reason,
           lr.status
         FROM student_leave_requests lr
         JOIN enrollments e ON e.id = lr.enrollment_id
         JOIN students st ON st.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         WHERE lr.id = ?
         LIMIT 1`,
      )
      .bind(leaveId)
      .first<LeaveRequestRow>();
  }

  async decideLeaveBatch(params: {
    leaveId: number;
    decision: 'approved' | 'rejected';
    actorId: number;
    reason: string;
    decidedAt: string;
  }): Promise<void> {
    await this.db.batch([
      this.db
        .prepare('UPDATE student_leave_requests SET status = ? WHERE id = ?')
        .bind(params.decision, params.leaveId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'student_leave_requests', ?, ?, ?, ?)`,
        )
        .bind(params.actorId, params.leaveId, params.decision, params.reason, params.decidedAt),
    ]);
  }

  async recordLateEntryBatch(params: {
    recordId: number;
    actorId: number;
    oldStatus: string;
    newStatus: string;
    arrivalAt: string;
    reason: string;
    changedAt: string;
    newVersion: number;
  }): Promise<void> {
    await this.db.batch([
      this.db
        .prepare(
          `UPDATE attendance_records
           SET status = ?,
               arrival_at = ?,
               remarks = ?,
               version = ?
           WHERE id = ?`,
        )
        .bind(params.newStatus, params.arrivalAt, params.reason, params.newVersion, params.recordId),
      this.db
        .prepare(
          `INSERT INTO attendance_corrections (record_id, changed_by, old_status, new_status, reason, changed_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          params.recordId,
          params.actorId,
          params.oldStatus,
          params.newStatus,
          params.reason,
          params.changedAt,
        ),
      this.db
        .prepare(
          `UPDATE notification_events
           SET status = 'cancelled'
           WHERE source_type = 'attendance_records'
             AND source_id = ?
             AND source_version < ?
             AND status = 'pending'`,
        )
        .bind(params.recordId, params.newVersion),
    ]);
  }

  async getLateSummary(
    filters: {
      dateFrom?: string;
      dateTo?: string;
      batchId?: number;
      minCount: number;
    },
    auth: AuthContext,
  ): Promise<
    Array<{
      enrollment_id: number;
      student_id: number;
      student_name: string;
      admission_number: string;
      batch_id: number;
      batch_name: string;
      late_count: number;
      last_arrival_at: string | null;
    }>
  > {
    const conditions: string[] = [`r.status = 'late'`];
    const params: unknown[] = [];

    if (filters.dateFrom) {
      const { startUtc } = kolkataDateToUtcRange(filters.dateFrom);
      conditions.push(
        `((s.lecture_id IS NULL AND s.attendance_date >= ?) OR (s.lecture_id IS NOT NULL AND l.starts_at >= ?))`,
      );
      params.push(filters.dateFrom, startUtc);
    }

    if (filters.dateTo) {
      const { endUtc } = kolkataDateToUtcRange(filters.dateTo);
      conditions.push(
        `((s.lecture_id IS NULL AND s.attendance_date <= ?) OR (s.lecture_id IS NOT NULL AND l.starts_at < ?))`,
      );
      params.push(filters.dateTo, endUtc);
    }

    if (filters.batchId !== undefined) {
      conditions.push('e.batch_id = ?');
      params.push(filters.batchId);
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return [];
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.batch_id = e.batch_id
        )`,
      );
      params.push(auth.teacherId);
    } else if (auth.role === 'STUDENT') {
      if (!auth.studentId) return [];
      conditions.push('e.student_id = ?');
      params.push(auth.studentId);
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;

    const res = await this.db
      .prepare(
        `SELECT
           e.id AS enrollment_id,
           st.id AS student_id,
           st.name AS student_name,
           st.admission_number,
           b.id AS batch_id,
           b.name AS batch_name,
           COUNT(*) AS late_count,
           MAX(r.arrival_at) AS last_arrival_at
         FROM attendance_records r
         JOIN attendance_sessions s ON s.id = r.session_id
         LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
         JOIN enrollments e ON e.id = r.enrollment_id
         JOIN students st ON st.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         ${whereSql}
         GROUP BY e.id, st.id, st.name, st.admission_number, b.id, b.name
         HAVING COUNT(*) >= ?
         ORDER BY late_count DESC, st.name ASC`,
      )
      .bind(...params, filters.minCount)
      .all<{
        enrollment_id: number;
        student_id: number;
        student_name: string;
        admission_number: string;
        batch_id: number;
        batch_name: string;
        late_count: number;
        last_arrival_at: string | null;
      }>();

    return res.results;
  }

  async listAlerts(
    filters: {
      status?: string;
      batchId?: number;
      studentId?: number;
      dateFrom?: string;
      dateTo?: string;
      limit: number;
      offset: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: AlertRow[]; total: number }> {
    const conditions: string[] = [
      `ne.event_type = 'absence'`,
      `ne.source_type IN ('attendance_records', 'attendance_sessions')`,
    ];
    const params: unknown[] = [];

    if (filters.status) {
      if (filters.status === 'sent' || filters.status === 'delivered') {
        const mapped = filters.status === 'sent' ? 'accepted' : 'delivered';
        conditions.push('nd.status = ?');
        params.push(mapped);
      } else {
        conditions.push('(ne.status = ? OR nd.status = ?)');
        params.push(filters.status, filters.status);
      }
    }

    if (filters.batchId !== undefined) {
      conditions.push('e.batch_id = ?');
      params.push(filters.batchId);
    }

    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }

    if (filters.dateFrom) {
      const { startUtc } = kolkataDateToUtcRange(filters.dateFrom);
      conditions.push('ne.due_at >= ?');
      params.push(startUtc);
    }

    if (filters.dateTo) {
      const { endUtc } = kolkataDateToUtcRange(filters.dateTo);
      conditions.push('ne.due_at < ?');
      params.push(endUtc);
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return { rows: [], total: 0 };
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.batch_id = e.batch_id
        )`,
      );
      params.push(auth.teacherId);
    } else if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push('e.student_id = ?');
      params.push(auth.studentId);
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const baseFrom = `
      FROM notification_events ne
      JOIN enrollments e ON e.id = ne.enrollment_id
      JOIN students st ON st.id = e.student_id
      JOIN batches b ON b.id = e.batch_id
      LEFT JOIN attendance_records ar ON ne.source_type = 'attendance_records' AND ar.id = ne.source_id
      LEFT JOIN attendance_sessions s ON s.id = COALESCE(ar.session_id, CASE WHEN ne.source_type = 'attendance_sessions' THEN ne.source_id END)
      LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
      LEFT JOIN notification_deliveries nd ON nd.event_id = ne.id
      LEFT JOIN guardians g ON g.id = nd.guardian_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const rowsRes = await this.db
      .prepare(
        `SELECT
           ne.id AS event_id,
           ne.enrollment_id,
           st.id AS student_id,
           st.name AS student_name,
           b.id AS batch_id,
           b.name AS batch_name,
           ne.event_type,
           ne.source_type,
           ne.source_id,
           ne.source_version,
           ne.due_at,
           ne.status AS event_status,
           s.id AS session_id,
           s.attendance_date,
           l.starts_at AS lecture_starts_at,
           nd.id AS delivery_id,
           nd.status AS delivery_status,
           nd.guardian_id,
           g.name AS guardian_name,
           nd.attempts,
           nd.updated_at AS delivery_updated_at
         ${baseFrom}
         ${whereSql}
         ORDER BY ne.due_at DESC, ne.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, filters.offset)
      .all<AlertRow>();

    return {
      rows: rowsRes.results,
      total: countRow?.total ?? 0,
    };
  }

  async getAlertEventForRetry(eventId: number): Promise<{
    id: number;
    enrollment_id: number;
    event_type: string;
    source_type: string;
    source_id: number;
    source_version: number;
    status: string;
    record_status: string | null;
    record_version: number | null;
  } | null> {
    return this.db
      .prepare(
        `SELECT
           ne.id,
           ne.enrollment_id,
           ne.event_type,
           ne.source_type,
           ne.source_id,
           ne.source_version,
           ne.status,
           ar.status AS record_status,
           ar.version AS record_version
         FROM notification_events ne
         LEFT JOIN attendance_records ar ON ne.source_type = 'attendance_records' AND ar.id = ne.source_id
         WHERE ne.id = ?
         LIMIT 1`,
      )
      .bind(eventId)
      .first();
  }

  async requeueAlertEventBatch(
    eventId: number,
    dueAt: string,
    actorId: number,
    nowIso: string,
  ): Promise<void> {
    await this.db.batch([
      this.db
        .prepare(`UPDATE notification_events SET status = 'pending', due_at = ? WHERE id = ?`)
        .bind(dueAt, eventId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'notification_events', ?, 'retry', 'Admin re-queued failed absence alert', ?)`,
        )
        .bind(actorId, eventId, nowIso),
    ]);
  }

  async getInstituteSettings(): Promise<Record<string, string>> {
    const res = await this.db
      .prepare('SELECT key, value FROM institute_settings')
      .all<{ key: string; value: string }>();
    const map: Record<string, string> = {};
    for (const row of res.results) {
      map[row.key] = row.value;
    }
    return map;
  }

  async getAcademicCalendarEvents(branchId?: number): Promise<
    Array<{ id: number; branch_id: number; event_date: string; title: string; kind: string }>
  > {
    const sql = branchId
      ? 'SELECT id, branch_id, event_date, title, kind FROM academic_calendar WHERE branch_id = ? ORDER BY event_date ASC'
      : 'SELECT id, branch_id, event_date, title, kind FROM academic_calendar ORDER BY event_date ASC';

    const res = branchId
      ? await this.db.prepare(sql).bind(branchId).all<{
          id: number;
          branch_id: number;
          event_date: string;
          title: string;
          kind: string;
        }>()
      : await this.db.prepare(sql).all<{
          id: number;
          branch_id: number;
          event_date: string;
          title: string;
          kind: string;
        }>();

    return res.results;
  }

  async upsertRulesBatch(
    entries: Array<{ key: string; value: string }>,
    actorId: number,
    reason: string,
    nowIso: string,
  ): Promise<void> {
    const stmts: D1PreparedStatement[] = entries.map((entry) =>
      this.db
        .prepare(
          `INSERT INTO institute_settings (key, value)
           VALUES (?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        )
        .bind(entry.key, entry.value),
    );

    stmts.push(
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'institute_settings', 0, 'update_attendance_rules', ?, ?)`,
        )
        .bind(actorId, reason, nowIso),
    );

    await this.db.batch(stmts);
  }
}
