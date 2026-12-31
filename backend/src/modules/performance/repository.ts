import type { AuthContext } from '../../core';
import type {
  AttendanceRecordRow,
  BatchInfoRow,
  GradingRuleRow,
  HomeworkSummaryRow,
  PerformanceRuleRow,
  PublishedExamResultRow,
  StudentEnrollmentRow,
  StudentGoalRow,
  TeacherRemarkRow,
} from './types';

// ---------------------------------------------------------------------------
// Module 10 — Performance Analysis Repository (Strictly Read-Only D1 SQL)
// ---------------------------------------------------------------------------
// Design invariants:
// 1. All queries use bound D1 parameters — never interpolate user values.
// 2. Examinations, attendance, and homework are fetched in separate queries
//    and pre-aggregated independently to prevent Cartesian-product duplication.
// 3. Only authoritative published exam results (latest publication version
//    released on or before `nowIso`) and submitted non-future attendance
//    sessions are included.
// 4. Standalone daily sessions (lecture_id IS NULL) and lecture sessions are
//    always labeled with `session_mode` so service calculations keep them
//    separate and never double-count.
// ---------------------------------------------------------------------------

export interface ExamQueryFilters {
  studentId?: number;
  enrollmentId?: number;
  batchId?: number;
  subjectId?: number;
  examId?: number;
  examTypeId?: number;
  academicYearId?: number;
  dateFrom?: string;
  dateTo?: string;
  nowIso: string;
  /** Restricts rows to subjects/batches assigned to the authenticated teacher. */
  teacherIdScope?: number;
  /** Optional explicit allowlist of exam IDs (used for two-exam comparisons). */
  examIds?: number[];
}

export interface AttendanceQueryFilters {
  studentId?: number;
  enrollmentId?: number;
  batchId?: number;
  subjectId?: number;
  academicYearId?: number;
  dateFrom?: string;
  dateTo?: string;
  /** Today in Asia/Kolkata (YYYY-MM-DD) to exclude future sessions. */
  todayKolkata: string;
  teacherIdScope?: number;
}

export interface HomeworkQueryFilters {
  studentId?: number;
  enrollmentId?: number;
  batchId?: number;
  subjectId?: number;
  academicYearId?: number;
  nowIso: string;
  teacherIdScope?: number;
}

export class PerformanceRepository {
  constructor(private readonly db: D1Database) {}

  // -------------------------------------------------------------------------
  // Identity, Existence & Authorisation Checks
  // -------------------------------------------------------------------------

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

  async isTeacherAssignedToSubject(teacherId: number, subjectId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `SELECT 1 AS ok
         FROM teacher_assignments ta
         JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
         WHERE ta.teacher_id = ? AND bs.subject_id = ?
         LIMIT 1`,
      )
      .bind(teacherId, subjectId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async isTeacherAssignedToStudent(teacherId: number, studentId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `SELECT 1 AS ok
         FROM enrollments e
         JOIN batch_subjects bs ON bs.batch_id = e.batch_id
         JOIN teacher_assignments ta ON ta.batch_subject_id = bs.id
         WHERE ta.teacher_id = ? AND e.student_id = ?
         LIMIT 1`,
      )
      .bind(teacherId, studentId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async studentExists(studentId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT id FROM students WHERE id = ? LIMIT 1')
      .bind(studentId)
      .first<{ id: number }>();
    return Boolean(row);
  }

  async subjectExists(subjectId: number): Promise<{ id: number; name: string; code: string } | null> {
    return this.db
      .prepare('SELECT id, name, code FROM subjects WHERE id = ? LIMIT 1')
      .bind(subjectId)
      .first<{ id: number; name: string; code: string }>();
  }

  async getBatchById(batchId: number): Promise<BatchInfoRow | null> {
    return this.db
      .prepare(
        `SELECT b.id, b.name, b.academic_year_id, ay.name AS academic_year_name,
                b.course_id, c.name AS course_name, b.capacity, b.status
         FROM batches b
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN courses c ON c.id = b.course_id
         WHERE b.id = ?
         LIMIT 1`,
      )
      .bind(batchId)
      .first<BatchInfoRow>();
  }

  async getEnrollmentById(enrollmentId: number): Promise<StudentEnrollmentRow | null> {
    return this.db
      .prepare(
        `SELECT e.id AS enrollment_id, e.student_id, s.name AS student_name,
                s.admission_number, s.status AS student_status,
                e.batch_id, b.name AS batch_name,
                b.academic_year_id, ay.name AS academic_year_name,
                e.start_date, e.end_date, e.status AS enrollment_status
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         WHERE e.id = ?
         LIMIT 1`,
      )
      .bind(enrollmentId)
      .first<StudentEnrollmentRow>();
  }

  async getExamBatchId(examId: number): Promise<{ id: number; batch_id: number; status: string } | null> {
    return this.db
      .prepare('SELECT id, batch_id, status FROM examinations WHERE id = ? LIMIT 1')
      .bind(examId)
      .first<{ id: number; batch_id: number; status: string }>();
  }

  // -------------------------------------------------------------------------
  // Enrollments & Batches (Role-Scoped in SQL)
  // -------------------------------------------------------------------------

  async listAuthorizedEnrollments(
    params: {
      studentId?: number;
      batchId?: number;
      academicYearId?: number;
      search?: string;
    },
    auth: AuthContext,
  ): Promise<StudentEnrollmentRow[]> {
    const clauses: string[] = ['1 = 1'];
    const bindings: Array<string | number> = [];

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) return [];
      clauses.push('e.student_id = ?');
      bindings.push(auth.studentId);
    } else if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return [];
      clauses.push(
        `EXISTS (
           SELECT 1 FROM batch_subjects bs_t
           JOIN teacher_assignments ta_t ON ta_t.batch_subject_id = bs_t.id
           WHERE bs_t.batch_id = e.batch_id AND ta_t.teacher_id = ?
         )`,
      );
      bindings.push(auth.teacherId);
    }

    if (params.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(params.studentId);
    }
    if (params.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(params.batchId);
    }
    if (params.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(params.academicYearId);
    }
    if (params.search) {
      const pattern = `%${params.search}%`;
      clauses.push('(s.name LIKE ? OR s.admission_number LIKE ? OR b.name LIKE ?)');
      bindings.push(pattern, pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `SELECT e.id AS enrollment_id, e.student_id, s.name AS student_name,
                s.admission_number, s.status AS student_status,
                e.batch_id, b.name AS batch_name,
                b.academic_year_id, ay.name AS academic_year_name,
                e.start_date, e.end_date, e.status AS enrollment_status
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY s.name ASC, e.start_date DESC, e.id DESC`,
      )
      .bind(...bindings)
      .all<StudentEnrollmentRow>();

    return res.results ?? [];
  }

  async getStudentEnrollments(studentId: number): Promise<StudentEnrollmentRow[]> {
    const res = await this.db
      .prepare(
        `SELECT e.id AS enrollment_id, e.student_id, s.name AS student_name,
                s.admission_number, s.status AS student_status,
                e.batch_id, b.name AS batch_name,
                b.academic_year_id, ay.name AS academic_year_name,
                e.start_date, e.end_date, e.status AS enrollment_status
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         WHERE e.student_id = ?
         ORDER BY e.start_date DESC, e.id DESC`,
      )
      .bind(studentId)
      .all<StudentEnrollmentRow>();
    return res.results ?? [];
  }

  async listAuthorizedBatches(
    params: { academicYearId?: number; search?: string },
    auth: AuthContext,
  ): Promise<BatchInfoRow[]> {
    const clauses: string[] = ['1 = 1'];
    const bindings: Array<string | number> = [];

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return [];
      clauses.push(
        `EXISTS (
           SELECT 1 FROM batch_subjects bs_t
           JOIN teacher_assignments ta_t ON ta_t.batch_subject_id = bs_t.id
           WHERE bs_t.batch_id = b.id AND ta_t.teacher_id = ?
         )`,
      );
      bindings.push(auth.teacherId);
    }

    if (params.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(params.academicYearId);
    }
    if (params.search) {
      const pattern = `%${params.search}%`;
      clauses.push('(b.name LIKE ? OR c.name LIKE ?)');
      bindings.push(pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `SELECT b.id, b.name, b.academic_year_id, ay.name AS academic_year_name,
                b.course_id, c.name AS course_name, b.capacity, b.status
         FROM batches b
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN courses c ON c.id = b.course_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY b.name ASC, b.id ASC`,
      )
      .bind(...bindings)
      .all<BatchInfoRow>();
    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // Authoritative Published Examination Results
  // -------------------------------------------------------------------------
  // Mirrors `v_exam_results` semantics while supporting teacher scope, date
  // filters, academic year filters, weightage, exemptions, and retest flags.
  // Excludes cancelled exams, drafts, and unpublished/future result versions.
  // -------------------------------------------------------------------------

  async getPublishedExamResults(filters: ExamQueryFilters): Promise<PublishedExamResultRow[]> {
    const clauses: string[] = [
      "x.status <> 'cancelled'",
      // Only include the latest publication row per exam_subject when it is
      // published and released on or before `nowIso`.
      `EXISTS (
         SELECT 1 FROM result_publications rp
         WHERE rp.exam_subject_id = es.id
           AND rp.status = 'published'
           AND rp.release_at <= ?
           AND rp.version = (
             SELECT MAX(rp2.version)
             FROM result_publications rp2
             WHERE rp2.exam_subject_id = es.id
           )
       )`,
    ];
    const bindings: Array<string | number> = [filters.nowIso];

    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('c.enrollment_id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('x.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.subjectId !== undefined) {
      clauses.push('bs.subject_id = ?');
      bindings.push(filters.subjectId);
    }
    if (filters.examId !== undefined) {
      clauses.push('es.exam_id = ?');
      bindings.push(filters.examId);
    }
    if (filters.examTypeId !== undefined) {
      clauses.push('x.exam_type_id = ?');
      bindings.push(filters.examTypeId);
    }
    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.dateFrom) {
      clauses.push('substr(es.starts_at, 1, 10) >= ?');
      bindings.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push('substr(es.starts_at, 1, 10) <= ?');
      bindings.push(filters.dateTo);
    }
    if (filters.examIds && filters.examIds.length > 0) {
      const placeholders = filters.examIds.map(() => '?').join(', ');
      clauses.push(`es.exam_id IN (${placeholders})`);
      bindings.push(...filters.examIds);
    }
    if (filters.teacherIdScope !== undefined) {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM teacher_assignments ta_e
           WHERE ta_e.batch_subject_id = es.batch_subject_id
             AND ta_e.teacher_id = ?
         )`,
      );
      bindings.push(filters.teacherIdScope);
    }

    const res = await this.db
      .prepare(
        `SELECT m.id AS mark_id,
                x.id AS exam_id,
                x.title AS exam_title,
                x.exam_type_id,
                et.name AS exam_type_name,
                x.status AS exam_status,
                x.rounding_mode,
                es.id AS exam_subject_id,
                x.batch_id,
                b.name AS batch_name,
                b.academic_year_id,
                ay.name AS academic_year_name,
                es.batch_subject_id,
                bs.subject_id,
                sub.name AS subject_name,
                sub.code AS subject_code,
                es.starts_at,
                es.max_marks,
                es.pass_marks,
                es.weightage,
                c.id AS candidate_id,
                c.enrollment_id,
                e.student_id,
                s.name AS student_name,
                s.admission_number,
                c.eligibility_status,
                m.status AS mark_status,
                m.marks,
                m.theory_marks,
                m.practical_marks,
                m.internal_marks,
                COALESCE(m.is_exempted, 0) AS is_exempted,
                COALESCE(m.is_retest, 0) AS is_retest,
                rp_latest.release_at,
                rp_latest.version AS publication_version
         FROM exam_subjects es
         JOIN examinations x ON x.id = es.exam_id
         JOIN exam_types et ON et.id = x.exam_type_id
         JOIN batches b ON b.id = x.batch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN subjects sub ON sub.id = bs.subject_id
         JOIN exam_candidates c ON c.exam_id = x.id
         JOIN enrollments e ON e.id = c.enrollment_id
         JOIN students s ON s.id = e.student_id
         LEFT JOIN exam_marks m
           ON m.exam_subject_id = es.id AND m.candidate_id = c.id
         JOIN result_publications rp_latest
           ON rp_latest.exam_subject_id = es.id
          AND rp_latest.version = (
            SELECT MAX(rp3.version)
            FROM result_publications rp3
            WHERE rp3.exam_subject_id = es.id
          )
         WHERE ${clauses.join(' AND ')}
         ORDER BY es.starts_at ASC, x.id ASC, sub.name ASC, e.student_id ASC`,
      )
      .bind(...bindings)
      .all<PublishedExamResultRow>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // Attendance Records (Submitted, Non-Cancelled, Non-Future)
  // -------------------------------------------------------------------------
  // Keeps `lecture` and `daily` (standalone batch register) sessions distinct.
  // Excludes draft, cancelled, and future sessions.
  // -------------------------------------------------------------------------

  async getAttendanceRecords(filters: AttendanceQueryFilters): Promise<AttendanceRecordRow[]> {
    const clauses: string[] = [
      "s.status = 'submitted'",
      "(s.lecture_id IS NULL OR l.status <> 'cancelled')",
    ];
    const bindings: Array<string | number> = [];

    // Derive session calendar date in SQLite cleanly; for UTC ISO lecture times,
    // shift by +05:30 to align with Asia/Kolkata local calendar dates.
    const sessionDateExpr =
      "CASE WHEN s.lecture_id IS NULL THEN s.attendance_date ELSE date(l.starts_at, '+330 minutes') END";

    clauses.push(`${sessionDateExpr} <= ?`);
    bindings.push(filters.todayKolkata);

    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('r.enrollment_id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.subjectId !== undefined) {
      // Standalone daily sessions have no subject; filtering by subjectId
      // intentionally matches only lecture sessions for that subject.
      clauses.push('bs.subject_id = ?');
      bindings.push(filters.subjectId);
    }
    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.dateFrom) {
      clauses.push(`${sessionDateExpr} >= ?`);
      bindings.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push(`${sessionDateExpr} <= ?`);
      bindings.push(filters.dateTo);
    }
    if (filters.teacherIdScope !== undefined) {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM batch_subjects bs_t
           JOIN teacher_assignments ta_t ON ta_t.batch_subject_id = bs_t.id
           WHERE ta_t.teacher_id = ?
             AND (
               (s.lecture_id IS NOT NULL AND bs_t.id = l.batch_subject_id)
               OR (s.lecture_id IS NULL AND bs_t.batch_id = s.batch_id)
             )
         )`,
      );
      bindings.push(filters.teacherIdScope);
    }

    const res = await this.db
      .prepare(
        `SELECT s.id AS session_id,
                CASE WHEN s.lecture_id IS NULL THEN 'daily' ELSE 'lecture' END AS session_mode,
                ${sessionDateExpr} AS session_date,
                e.batch_id,
                bs.subject_id,
                sub.name AS subject_name,
                r.enrollment_id,
                e.student_id,
                r.status
         FROM attendance_records r
         JOIN attendance_sessions s ON s.id = r.session_id
         LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
         LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         LEFT JOIN subjects sub ON sub.id = bs.subject_id
         JOIN enrollments e ON e.id = r.enrollment_id
         JOIN batches b ON b.id = e.batch_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY session_date ASC, s.id ASC, r.enrollment_id ASC`,
      )
      .bind(...bindings)
      .all<AttendanceRecordRow>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // Homework Completion Summary (Latest Attempt Only, Pre-Aggregated)
  // -------------------------------------------------------------------------

  async getHomeworkSummaries(filters: HomeworkQueryFilters): Promise<HomeworkSummaryRow[]> {
    const clauses: string[] = [
      "h.status IN ('published', 'closed')",
      'h.deleted_at IS NULL',
      'h.is_archived = 0',
      'h.published_at IS NOT NULL',
      'substr(h.published_at, 1, 10) >= e.start_date',
      '(e.end_date IS NULL OR substr(h.published_at, 1, 10) <= e.end_date)',
    ];
    const bindings: Array<string | number> = [filters.nowIso];

    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('e.id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.subjectId !== undefined) {
      clauses.push('bs.subject_id = ?');
      bindings.push(filters.subjectId);
    }
    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.teacherIdScope !== undefined) {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM teacher_assignments ta_h
           WHERE ta_h.batch_subject_id = bs.id AND ta_h.teacher_id = ?
         )`,
      );
      bindings.push(filters.teacherIdScope);
    }

    const res = await this.db
      .prepare(
        `WITH latest AS (
           SELECT hs.*
           FROM homework_submissions hs
           WHERE hs.attempt = (
             SELECT MAX(hs2.attempt)
             FROM homework_submissions hs2
             WHERE hs2.homework_id = hs.homework_id
               AND hs2.enrollment_id = hs.enrollment_id
           )
         )
         SELECT e.id AS enrollment_id,
                e.student_id,
                e.batch_id,
                COUNT(h.id) AS assigned,
                SUM(CASE WHEN ls.id IS NOT NULL THEN 1 ELSE 0 END) AS submitted,
                SUM(CASE WHEN ls.id IS NOT NULL AND ls.submitted_at > h.due_at THEN 1 ELSE 0 END) AS submitted_late,
                SUM(CASE WHEN ls.id IS NULL AND h.due_at < ? THEN 1 ELSE 0 END) AS overdue,
                SUM(CASE WHEN ls.status = 'reviewed' THEN 1 ELSE 0 END) AS reviewed
         FROM enrollments e
         JOIN batches b ON b.id = e.batch_id
         JOIN batch_subjects bs ON bs.batch_id = e.batch_id
         JOIN homework h ON h.batch_subject_id = bs.id
         LEFT JOIN latest ls ON ls.homework_id = h.id AND ls.enrollment_id = e.id
         WHERE ${clauses.join(' AND ')}
         GROUP BY e.id, e.student_id, e.batch_id`,
      )
      .bind(...bindings)
      .all<HomeworkSummaryRow>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // Reference Rules, Goals & Remarks (Existing Performance Tables)
  // -------------------------------------------------------------------------

  async getGradingRules(): Promise<GradingRuleRow[]> {
    const res = await this.db
      .prepare(
        `SELECT id, grade, min_percent, max_percent, description, is_passing
         FROM grading_rules
         ORDER BY min_percent DESC, max_percent DESC`,
      )
      .all<GradingRuleRow>();
    return res.results ?? [];
  }

  async getEnabledPerformanceRules(): Promise<PerformanceRuleRow[]> {
    const res = await this.db
      .prepare(
        `SELECT id, code, threshold, enabled
         FROM performance_rules
         WHERE enabled = 1
         ORDER BY code ASC`,
      )
      .all<PerformanceRuleRow>();
    return res.results ?? [];
  }

  async getStudentGoals(enrollmentIds: number[]): Promise<StudentGoalRow[]> {
    if (enrollmentIds.length === 0) return [];
    const placeholders = enrollmentIds.map(() => '?').join(', ');
    const res = await this.db
      .prepare(
        `SELECT g.id, g.enrollment_id, g.subject_id, sub.name AS subject_name,
                g.target, g.due_date, g.status
         FROM student_goals g
         LEFT JOIN subjects sub ON sub.id = g.subject_id
         WHERE g.enrollment_id IN (${placeholders})
         ORDER BY g.due_date ASC, g.id DESC`,
      )
      .bind(...enrollmentIds)
      .all<StudentGoalRow>();
    return res.results ?? [];
  }

  async getTeacherRemarks(enrollmentIds: number[]): Promise<TeacherRemarkRow[]> {
    if (enrollmentIds.length === 0) return [];
    const placeholders = enrollmentIds.map(() => '?').join(', ');
    const res = await this.db
      .prepare(
        `SELECT tr.id, tr.enrollment_id, tr.teacher_id, u.full_name AS teacher_name,
                tr.remark, tr.created_at
         FROM teacher_remarks tr
         JOIN teachers t ON t.id = tr.teacher_id
         JOIN users u ON u.id = t.user_id
         WHERE tr.enrollment_id IN (${placeholders})
         ORDER BY tr.created_at DESC, tr.id DESC`,
      )
      .bind(...enrollmentIds)
      .all<TeacherRemarkRow>();
    return res.results ?? [];
  }
}
