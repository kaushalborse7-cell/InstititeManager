import type { AuthContext } from '../../core';
import type {
  AttendanceReportRow,
  ExamReportRow,
  ExportFormat,
  ExportStatus,
  GradingRuleRow,
  HomeworkReportRow,
  InstallmentBalanceRow,
  PaymentTransactionRow,
  RefundEventRow,
  ReportExportRow,
  SavedReportRow,
  SyllabusProgressRow,
  TeacherReportRow,
} from './types';

// ---------------------------------------------------------------------------
// Module 12 — Reports & Analytics Repository (Parameterized D1 SQL)
// ---------------------------------------------------------------------------
// - Consumes authoritative records across Modules 01–10 without modifying them.
// - Writes ONLY to `saved_reports` and `report_exports` (owned by Module 12).
// - Uses pre-aggregated CTEs for allocations/refunds so a single payment
//   allocated across multiple installments is NEVER double-counted.
// - Uses explicit Asia/Kolkata (+330 min) date derivation on UTC ISO timestamps.
// ---------------------------------------------------------------------------

export class ReportsRepository {
  constructor(private readonly db: D1Database) {}

  // -------------------------------------------------------------------------
  // Branding, Academic Year & Auth Helpers
  // -------------------------------------------------------------------------

  async getInstituteName(): Promise<string> {
    const row = await this.db
      .prepare('SELECT name FROM institutes ORDER BY id ASC LIMIT 1')
      .first<{ name: string }>();
    return row?.name ?? 'Institute Management System';
  }

  async getCurrentAcademicYear(): Promise<{ id: number; name: string; start_date: string; end_date: string } | null> {
    return this.db
      .prepare(
        `SELECT id, name, start_date, end_date
         FROM academic_years
         ORDER BY (status = 'active') DESC, id DESC
         LIMIT 1`,
      )
      .first<{ id: number; name: string; start_date: string; end_date: string }>();
  }

  async getGradingRules(): Promise<GradingRuleRow[]> {
    const res = await this.db
      .prepare(
        `SELECT id, grade, min_percent, max_percent, is_passing
         FROM grading_rules
         ORDER BY min_percent DESC, max_percent DESC`,
      )
      .all<GradingRuleRow>();
    return res.results ?? [];
  }

  async getMinAttendanceThreshold(): Promise<number> {
    const row = await this.db
      .prepare("SELECT threshold FROM performance_rules WHERE code = 'attendance_below' AND enabled = 1 LIMIT 1")
      .first<{ threshold: number }>();
    return row?.threshold ?? 75;
  }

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

  async studentExists(studentId: number): Promise<{ id: number; name: string; admission_number: string } | null> {
    return this.db
      .prepare('SELECT id, name, admission_number FROM students WHERE id = ? LIMIT 1')
      .bind(studentId)
      .first<{ id: number; name: string; admission_number: string }>();
  }

  async batchExists(batchId: number): Promise<{
    id: number;
    name: string;
    academic_year_id: number;
    academic_year_name: string;
    course_id: number;
    course_name: string;
    capacity: number;
    status: string;
  } | null> {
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
      .first();
  }

  async examExists(examId: number): Promise<{
    id: number;
    title: string;
    batch_id: number;
    batch_name: string;
    exam_type_name: string;
    status: string;
  } | null> {
    return this.db
      .prepare(
        `SELECT x.id, x.title, x.batch_id, b.name AS batch_name,
                et.name AS exam_type_name, x.status
         FROM examinations x
         JOIN batches b ON b.id = x.batch_id
         JOIN exam_types et ON et.id = x.exam_type_id
         WHERE x.id = ?
         LIMIT 1`,
      )
      .bind(examId)
      .first();
  }

  // -------------------------------------------------------------------------
  // 12.1 Fee Collection Transactions & Refund Events (Integer Paise)
  // -------------------------------------------------------------------------

  async getPaymentTransactions(filters: {
    academicYearId?: number;
    branchId?: number;
    courseId?: number;
    batchId?: number;
    studentId?: number;
    enrollmentId?: number;
    method?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }): Promise<PaymentTransactionRow[]> {
    const clauses: string[] = ['1 = 1'];
    const bindings: Array<string | number> = [];
    const paymentDateExpr = "date(p.received_at, '+330 minutes')";

    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.branchId !== undefined) {
      clauses.push('b.branch_id = ?');
      bindings.push(filters.branchId);
    }
    if (filters.courseId !== undefined) {
      clauses.push('b.course_id = ?');
      bindings.push(filters.courseId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('e.id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.method) {
      clauses.push('p.method = ?');
      bindings.push(filters.method);
    }
    if (filters.status) {
      clauses.push('p.status = ?');
      bindings.push(filters.status);
    }
    if (filters.dateFrom) {
      clauses.push(`${paymentDateExpr} >= ?`);
      bindings.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push(`${paymentDateExpr} <= ?`);
      bindings.push(filters.dateTo);
    }
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      clauses.push('(s.name LIKE ? OR s.admission_number LIKE ? OR COALESCE(fr.receipt_number, \'\') LIKE ?)');
      bindings.push(pattern, pattern, pattern);
    }

    // Pre-aggregate allocations and confirmed refunds per payment_id to guarantee
    // 1 row per payment with zero duplication across multi-installment allocations.
    const res = await this.db
      .prepare(
        `WITH refund_per_alloc AS (
           SELECT allocation_id, SUM(amount_paise) AS refunded_paise
           FROM refunds
           WHERE status = 'confirmed'
           GROUP BY allocation_id
         ),
         alloc_per_payment AS (
           SELECT pa.payment_id,
                  SUM(pa.amount_paise) AS allocated_paise,
                  SUM(COALESCE(rpa.refunded_paise, 0)) AS refunded_paise
           FROM payment_allocations pa
           LEFT JOIN refund_per_alloc rpa ON rpa.allocation_id = pa.id
           GROUP BY pa.payment_id
         )
         SELECT p.id AS payment_id,
                fr.receipt_number,
                p.received_at,
                ${paymentDateExpr} AS payment_date,
                p.method,
                p.status,
                p.amount_paise,
                COALESCE(app.allocated_paise, 0) AS allocated_paise,
                COALESCE(app.refunded_paise, 0) AS refunded_paise,
                p.student_fee_plan_id,
                sfp.enrollment_id,
                e.student_id,
                s.name AS student_name,
                s.admission_number,
                e.batch_id,
                b.name AS batch_name,
                b.course_id,
                c.name AS course_name,
                b.academic_year_id,
                ay.name AS academic_year_name
         FROM payments p
         JOIN student_fee_plans sfp ON sfp.id = p.student_fee_plan_id
         JOIN enrollments e ON e.id = sfp.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         JOIN courses c ON c.id = b.course_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         LEFT JOIN fee_receipts fr ON fr.payment_id = p.id
         LEFT JOIN alloc_per_payment app ON app.payment_id = p.id
         WHERE ${clauses.join(' AND ')}
         ORDER BY p.received_at DESC, p.id DESC`,
      )
      .bind(...bindings)
      .all<PaymentTransactionRow>();

    return res.results ?? [];
  }

  async getConfirmedRefundEvents(filters: {
    academicYearId?: number;
    branchId?: number;
    courseId?: number;
    batchId?: number;
    studentId?: number;
    enrollmentId?: number;
    method?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<RefundEventRow[]> {
    const clauses: string[] = ["r.status = 'confirmed'"];
    const bindings: Array<string | number> = [];
    const refundDateExpr = "date(r.refunded_at, '+330 minutes')";

    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.branchId !== undefined) {
      clauses.push('b.branch_id = ?');
      bindings.push(filters.branchId);
    }
    if (filters.courseId !== undefined) {
      clauses.push('b.course_id = ?');
      bindings.push(filters.courseId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('e.id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.method) {
      clauses.push('p.method = ?');
      bindings.push(filters.method);
    }
    if (filters.dateFrom) {
      clauses.push(`${refundDateExpr} >= ?`);
      bindings.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push(`${refundDateExpr} <= ?`);
      bindings.push(filters.dateTo);
    }

    const res = await this.db
      .prepare(
        `SELECT r.id AS refund_id,
                pa.payment_id,
                r.allocation_id,
                r.amount_paise,
                r.refunded_at,
                ${refundDateExpr} AS refund_date,
                p.method,
                r.reason,
                e.batch_id,
                b.name AS batch_name,
                b.course_id,
                c.name AS course_name,
                e.student_id
         FROM refunds r
         JOIN payment_allocations pa ON pa.id = r.allocation_id
         JOIN payments p ON p.id = pa.payment_id
         JOIN student_fee_plans sfp ON sfp.id = p.student_fee_plan_id
         JOIN enrollments e ON e.id = sfp.enrollment_id
         JOIN batches b ON b.id = e.batch_id
         JOIN courses c ON c.id = b.course_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY r.refunded_at DESC, r.id DESC`,
      )
      .bind(...bindings)
      .all<RefundEventRow>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // 12.2 Outstanding Fee Installments (Integer Paise, No Double Discount)
  // -------------------------------------------------------------------------

  async getInstallmentBalances(filters: {
    academicYearId?: number;
    branchId?: number;
    courseId?: number;
    batchId?: number;
    studentId?: number;
    enrollmentId?: number;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }): Promise<InstallmentBalanceRow[]> {
    const clauses: string[] = ["sfp.status = 'active'"];
    const bindings: Array<string | number> = [];

    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.branchId !== undefined) {
      clauses.push('b.branch_id = ?');
      bindings.push(filters.branchId);
    }
    if (filters.courseId !== undefined) {
      clauses.push('b.course_id = ?');
      bindings.push(filters.courseId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('e.id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.dateFrom) {
      clauses.push('fi.due_date >= ?');
      bindings.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push('fi.due_date <= ?');
      bindings.push(filters.dateTo);
    }
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      clauses.push('(s.name LIKE ? OR s.admission_number LIKE ? OR b.name LIKE ?)');
      bindings.push(pattern, pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `WITH refunded AS (
           SELECT allocation_id, SUM(amount_paise) AS total
           FROM refunds
           WHERE status = 'confirmed'
           GROUP BY allocation_id
         ),
         allocated AS (
           SELECT pa.installment_id,
                  SUM(pa.amount_paise - COALESCE(r.total, 0)) AS net_paid_paise
           FROM payment_allocations pa
           JOIN payments p ON p.id = pa.payment_id AND p.status = 'confirmed'
           LEFT JOIN refunded r ON r.allocation_id = pa.id
           GROUP BY pa.installment_id
         ),
         concessions AS (
           SELECT student_fee_plan_id, SUM(amount_paise) AS concession_paise
           FROM fee_concessions
           GROUP BY student_fee_plan_id
         )
         SELECT fi.id AS installment_id,
                fi.student_fee_plan_id,
                fp.name AS fee_plan_name,
                fi.sequence,
                fi.due_date,
                fi.amount_paise,
                COALESCE(al.net_paid_paise, 0) AS paid_paise,
                fi.amount_paise - COALESCE(al.net_paid_paise, 0) AS outstanding_paise,
                sfp.base_paise,
                COALESCE(cn.concession_paise, 0) AS concession_paise,
                sfp.enrollment_id,
                e.student_id,
                s.name AS student_name,
                s.admission_number,
                e.batch_id,
                b.name AS batch_name,
                b.course_id,
                c.name AS course_name,
                b.academic_year_id,
                ay.name AS academic_year_name
         FROM fee_installments fi
         JOIN student_fee_plans sfp ON sfp.id = fi.student_fee_plan_id
         JOIN fee_plans fp ON fp.id = sfp.fee_plan_id
         JOIN enrollments e ON e.id = sfp.enrollment_id
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         JOIN courses c ON c.id = b.course_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         LEFT JOIN allocated al ON al.installment_id = fi.id
         LEFT JOIN concessions cn ON cn.student_fee_plan_id = sfp.id
         WHERE ${clauses.join(' AND ')}
         ORDER BY fi.due_date ASC, fi.id ASC`,
      )
      .bind(...bindings)
      .all<InstallmentBalanceRow>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // 12.3 Attendance Records (Submitted, Non-Cancelled, Non-Future)
  // -------------------------------------------------------------------------

  async getAttendanceRows(
    filters: {
      academicYearId?: number;
      branchId?: number;
      batchId?: number;
      subjectId?: number;
      studentId?: number;
      enrollmentId?: number;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
      search?: string;
      todayKolkata: string;
    },
    auth: AuthContext,
  ): Promise<AttendanceReportRow[]> {
    const clauses: string[] = [
      "s.status = 'submitted'",
      "(s.lecture_id IS NULL OR l.status <> 'cancelled')",
    ];
    const bindings: Array<string | number> = [];
    const sessionDateExpr =
      "CASE WHEN s.lecture_id IS NULL THEN s.attendance_date ELSE date(l.starts_at, '+330 minutes') END";

    clauses.push(`${sessionDateExpr} <= ?`);
    bindings.push(filters.todayKolkata);

    if (auth.role === 'STUDENT') {
      clauses.push('e.student_id = ?');
      bindings.push(auth.studentId ?? -1);
    } else if (auth.role === 'TEACHER') {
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
      bindings.push(auth.teacherId ?? -1);
    }

    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.branchId !== undefined) {
      clauses.push('b.branch_id = ?');
      bindings.push(filters.branchId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.subjectId !== undefined) {
      clauses.push('bs.subject_id = ?');
      bindings.push(filters.subjectId);
    }
    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('r.enrollment_id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.status) {
      clauses.push('r.status = ?');
      bindings.push(filters.status);
    }
    if (filters.dateFrom) {
      clauses.push(`${sessionDateExpr} >= ?`);
      bindings.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push(`${sessionDateExpr} <= ?`);
      bindings.push(filters.dateTo);
    }
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      clauses.push('(st.name LIKE ? OR st.admission_number LIKE ? OR b.name LIKE ?)');
      bindings.push(pattern, pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `SELECT r.id AS record_id,
                s.id AS session_id,
                CASE WHEN s.lecture_id IS NULL THEN 'daily' ELSE 'lecture' END AS session_mode,
                ${sessionDateExpr} AS session_date,
                e.batch_id,
                b.name AS batch_name,
                b.academic_year_id,
                bs.subject_id,
                sub.name AS subject_name,
                r.enrollment_id,
                e.student_id,
                st.name AS student_name,
                st.admission_number,
                r.status,
                r.arrival_at,
                r.remarks
         FROM attendance_records r
         JOIN attendance_sessions s ON s.id = r.session_id
         LEFT JOIN lecture_schedules l ON l.id = s.lecture_id
         LEFT JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         LEFT JOIN subjects sub ON sub.id = bs.subject_id
         JOIN enrollments e ON e.id = r.enrollment_id
         JOIN students st ON st.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY session_date DESC, s.id DESC, r.id DESC`,
      )
      .bind(...bindings)
      .all<AttendanceReportRow>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // 12.4 Examination Published Results
  // -------------------------------------------------------------------------

  async getPublishedExamRows(
    filters: {
      academicYearId?: number;
      branchId?: number;
      batchId?: number;
      subjectId?: number;
      examId?: number;
      examTypeId?: number;
      studentId?: number;
      dateFrom?: string;
      dateTo?: string;
      search?: string;
      nowIso: string;
    },
    auth: AuthContext,
  ): Promise<ExamReportRow[]> {
    const clauses: string[] = [
      "x.status <> 'cancelled'",
      `EXISTS (
         SELECT 1 FROM result_publications rp
         WHERE rp.exam_subject_id = es.id
           AND rp.status = 'published'
           AND rp.release_at <= ?
           AND rp.version = (
             SELECT MAX(rp2.version) FROM result_publications rp2 WHERE rp2.exam_subject_id = es.id
           )
       )`,
    ];
    const bindings: Array<string | number> = [filters.nowIso];

    if (auth.role === 'STUDENT') {
      clauses.push('e.student_id = ?');
      bindings.push(auth.studentId ?? -1);
    } else if (auth.role === 'TEACHER') {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM teacher_assignments ta_e
           WHERE ta_e.batch_subject_id = es.batch_subject_id AND ta_e.teacher_id = ?
         )`,
      );
      bindings.push(auth.teacherId ?? -1);
    }

    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.branchId !== undefined) {
      clauses.push('b.branch_id = ?');
      bindings.push(filters.branchId);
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
      clauses.push('x.id = ?');
      bindings.push(filters.examId);
    }
    if (filters.examTypeId !== undefined) {
      clauses.push('x.exam_type_id = ?');
      bindings.push(filters.examTypeId);
    }
    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.dateFrom) {
      clauses.push("date(es.starts_at, '+330 minutes') >= ?");
      bindings.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push("date(es.starts_at, '+330 minutes') <= ?");
      bindings.push(filters.dateTo);
    }
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      clauses.push('(x.title LIKE ? OR st.name LIKE ? OR sub.name LIKE ?)');
      bindings.push(pattern, pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `SELECT m.id AS mark_id,
                x.id AS exam_id,
                x.title AS exam_title,
                x.exam_type_id,
                et.name AS exam_type_name,
                x.status AS exam_status,
                es.id AS exam_subject_id,
                es.starts_at,
                es.max_marks,
                es.pass_marks,
                es.weightage,
                x.batch_id,
                b.name AS batch_name,
                b.academic_year_id,
                ay.name AS academic_year_name,
                bs.subject_id,
                sub.name AS subject_name,
                sub.code AS subject_code,
                c.id AS candidate_id,
                c.enrollment_id,
                e.student_id,
                st.name AS student_name,
                st.admission_number,
                c.eligibility_status,
                m.status AS mark_status,
                m.marks,
                COALESCE(m.is_exempted, 0) AS is_exempted
         FROM exam_subjects es
         JOIN examinations x ON x.id = es.exam_id
         JOIN exam_types et ON et.id = x.exam_type_id
         JOIN batches b ON b.id = x.batch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN subjects sub ON sub.id = bs.subject_id
         JOIN exam_candidates c ON c.exam_id = x.id
         JOIN enrollments e ON e.id = c.enrollment_id
         JOIN students st ON st.id = e.student_id
         LEFT JOIN exam_marks m ON m.exam_subject_id = es.id AND m.candidate_id = c.id
         WHERE ${clauses.join(' AND ')}
         ORDER BY es.starts_at DESC, x.id DESC, sub.name ASC, st.name ASC`,
      )
      .bind(...bindings)
      .all<ExamReportRow>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // 12.5 Academic: Homework & Syllabus Progress
  // -------------------------------------------------------------------------

  async getHomeworkReportRows(
    filters: {
      academicYearId?: number;
      batchId?: number;
      subjectId?: number;
      studentId?: number;
      enrollmentId?: number;
      search?: string;
      nowIso: string;
    },
    auth: AuthContext,
  ): Promise<HomeworkReportRow[]> {
    const clauses: string[] = [
      "h.status IN ('published', 'closed')",
      'h.deleted_at IS NULL',
      'h.is_archived = 0',
      'h.published_at IS NOT NULL',
      'substr(h.published_at, 1, 10) >= e.start_date',
      '(e.end_date IS NULL OR substr(h.published_at, 1, 10) <= e.end_date)',
    ];
    const bindings: Array<string | number> = [filters.nowIso];

    if (auth.role === 'STUDENT') {
      clauses.push('e.student_id = ?');
      bindings.push(auth.studentId ?? -1);
    } else if (auth.role === 'TEACHER') {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM teacher_assignments ta_h
           WHERE ta_h.batch_subject_id = bs.id AND ta_h.teacher_id = ?
         )`,
      );
      bindings.push(auth.teacherId ?? -1);
    }

    if (filters.academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(filters.academicYearId);
    }
    if (filters.batchId !== undefined) {
      clauses.push('e.batch_id = ?');
      bindings.push(filters.batchId);
    }
    if (filters.subjectId !== undefined) {
      clauses.push('bs.subject_id = ?');
      bindings.push(filters.subjectId);
    }
    if (filters.studentId !== undefined) {
      clauses.push('e.student_id = ?');
      bindings.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      clauses.push('e.id = ?');
      bindings.push(filters.enrollmentId);
    }
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      clauses.push('(st.name LIKE ? OR st.admission_number LIKE ? OR b.name LIKE ?)');
      bindings.push(pattern, pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `WITH latest AS (
           SELECT hs.*
           FROM homework_submissions hs
           WHERE hs.attempt = (
             SELECT MAX(hs2.attempt)
             FROM homework_submissions hs2
             WHERE hs2.homework_id = hs.homework_id AND hs2.enrollment_id = hs.enrollment_id
           )
         )
         SELECT e.id AS enrollment_id,
                e.student_id,
                st.name AS student_name,
                st.admission_number,
                e.batch_id,
                b.name AS batch_name,
                b.academic_year_id,
                COUNT(h.id) AS assigned,
                SUM(CASE WHEN ls.id IS NOT NULL THEN 1 ELSE 0 END) AS submitted,
                SUM(CASE WHEN ls.id IS NOT NULL AND ls.submitted_at > h.due_at THEN 1 ELSE 0 END) AS submitted_late,
                SUM(CASE WHEN ls.id IS NULL AND h.due_at < ? THEN 1 ELSE 0 END) AS overdue,
                SUM(CASE WHEN ls.status = 'reviewed' THEN 1 ELSE 0 END) AS reviewed
         FROM enrollments e
         JOIN students st ON st.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         JOIN batch_subjects bs ON bs.batch_id = e.batch_id
         JOIN homework h ON h.batch_subject_id = bs.id
         LEFT JOIN latest ls ON ls.homework_id = h.id AND ls.enrollment_id = e.id
         WHERE ${clauses.join(' AND ')}
         GROUP BY e.id, e.student_id, st.name, st.admission_number, e.batch_id, b.name, b.academic_year_id
         ORDER BY st.name ASC, e.id ASC`,
      )
      .bind(...bindings)
      .all<HomeworkReportRow>();

    return res.results ?? [];
  }

  async getSyllabusProgressRows(subjectId?: number): Promise<SyllabusProgressRow[]> {
    const clause = subjectId !== undefined ? 'WHERE sub.id = ?' : '';
    const stmt = this.db.prepare(
      `SELECT sub.id AS subject_id,
              sub.name AS subject_name,
              sub.code AS subject_code,
              COUNT(DISTINCT sc.id) AS total_chapters,
              COUNT(st.id) AS total_topics,
              SUM(CASE WHEN st.status = 'completed' THEN 1 ELSE 0 END) AS completed_topics,
              SUM(CASE WHEN st.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_topics,
              SUM(CASE WHEN st.status = 'pending' OR st.status IS NULL THEN 1 ELSE 0 END) AS pending_topics
       FROM subjects sub
       LEFT JOIN syllabus_chapters sc ON sc.subject_id = sub.id
       LEFT JOIN syllabus_topics st ON st.chapter_id = sc.id
       ${clause}
       GROUP BY sub.id, sub.name, sub.code
       ORDER BY sub.name ASC`,
    );
    const res =
      subjectId !== undefined
        ? await stmt.bind(subjectId).all<SyllabusProgressRow>()
        : await stmt.all<SyllabusProgressRow>();
    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // 12.8 Teachers
  // -------------------------------------------------------------------------

  async listTeachers(search?: string, teacherId?: number): Promise<TeacherReportRow[]> {
    const clauses: string[] = ['1 = 1'];
    const bindings: Array<string | number> = [];
    if (teacherId !== undefined) {
      clauses.push('t.id = ?');
      bindings.push(teacherId);
    }
    if (search) {
      const pattern = `%${search}%`;
      clauses.push('(u.full_name LIKE ? OR COALESCE(t.employee_code, \'\') LIKE ?)');
      bindings.push(pattern, pattern);
    }
    const res = await this.db
      .prepare(
        `SELECT t.id AS teacher_id, t.user_id, u.full_name AS teacher_name,
                t.employee_code, sp.designation AS specialization, u.status
         FROM teachers t
         JOIN users u ON u.id = t.user_id
         LEFT JOIN staff_profiles sp ON sp.user_id = t.user_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY u.full_name ASC, t.id ASC`,
      )
      .bind(...bindings)
      .all<TeacherReportRow>();
    return res.results ?? [];
  }

  async getTeacherActivityStats(teacherIds: number[], todayKolkata: string) {
    if (teacherIds.length === 0) {
      return {
        assignments: [] as Array<{ teacher_id: number; batches: number; subjects: number }>,
        lectures: [] as Array<{
          teacher_id: number;
          scheduled: number;
          completed: number;
          cancelled: number;
          upcoming: number;
        }>,
        sessions: [] as Array<{ teacher_id: number; submitted_sessions: number }>,
        homework: [] as Array<{ teacher_id: number; assigned: number; reviewed: number; pending_review: number }>,
        doubts: [] as Array<{ teacher_id: number; replies_count: number }>,
      };
    }
    const ph = teacherIds.map(() => '?').join(', ');
    const [assignments, lectures, sessions, homework, doubts] = await Promise.all([
      this.db
        .prepare(
          `SELECT ta.teacher_id,
                  COUNT(DISTINCT bs.batch_id) AS batches,
                  COUNT(DISTINCT bs.subject_id) AS subjects
           FROM teacher_assignments ta
           JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
           WHERE ta.teacher_id IN (${ph})
           GROUP BY ta.teacher_id`,
        )
        .bind(...teacherIds)
        .all<{ teacher_id: number; batches: number; subjects: number }>(),
      this.db
        .prepare(
          `SELECT teacher_id,
                  COUNT(*) AS scheduled,
                  SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
                  SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
                  SUM(CASE WHEN status = 'scheduled' AND date(starts_at, '+330 minutes') >= ? THEN 1 ELSE 0 END) AS upcoming
           FROM lecture_schedules
           WHERE teacher_id IN (${ph})
           GROUP BY teacher_id`,
        )
        .bind(todayKolkata, ...teacherIds)
        .all<{
          teacher_id: number;
          scheduled: number;
          completed: number;
          cancelled: number;
          upcoming: number;
        }>(),
      this.db
        .prepare(
          `SELECT t.id AS teacher_id, COUNT(s.id) AS submitted_sessions
           FROM teachers t
           LEFT JOIN attendance_sessions s ON s.submitted_by = t.user_id AND s.status = 'submitted'
           WHERE t.id IN (${ph})
           GROUP BY t.id`,
        )
        .bind(...teacherIds)
        .all<{ teacher_id: number; submitted_sessions: number }>(),
      this.db
        .prepare(
          `SELECT h.teacher_id,
                  COUNT(DISTINCT h.id) AS assigned,
                  SUM(CASE WHEN hs.status = 'reviewed' THEN 1 ELSE 0 END) AS reviewed,
                  SUM(CASE WHEN hs.status = 'submitted' THEN 1 ELSE 0 END) AS pending_review
           FROM homework h
           LEFT JOIN homework_submissions hs ON hs.homework_id = h.id
           WHERE h.teacher_id IN (${ph}) AND h.deleted_at IS NULL
           GROUP BY h.teacher_id`,
        )
        .bind(...teacherIds)
        .all<{ teacher_id: number; assigned: number; reviewed: number; pending_review: number }>(),
      this.db
        .prepare(
          `SELECT t.id AS teacher_id, COUNT(dr.id) AS replies_count
           FROM teachers t
           LEFT JOIN doubt_replies dr ON dr.author_id = t.user_id
           WHERE t.id IN (${ph})
           GROUP BY t.id`,
        )
        .bind(...teacherIds)
        .all<{ teacher_id: number; replies_count: number }>(),
    ]);

    return {
      assignments: assignments.results ?? [],
      lectures: lectures.results ?? [],
      sessions: sessions.results ?? [],
      homework: homework.results ?? [],
      doubts: doubts.results ?? [],
    };
  }

  // -------------------------------------------------------------------------
  // 12.9 Dashboard Helpers
  // -------------------------------------------------------------------------

  async getDashboardCounts(todayKolkata: string) {
    const [students, teachers, batches, lecturesToday, upcomingExams, pendingDoubts, recentAudits] =
      await Promise.all([
        this.db.prepare("SELECT COUNT(*) AS c FROM students WHERE status = 'active'").first<{ c: number }>(),
        this.db
          .prepare("SELECT COUNT(*) AS c FROM teachers t JOIN users u ON u.id = t.user_id WHERE u.status = 'active'")
          .first<{ c: number }>(),
        this.db.prepare("SELECT COUNT(*) AS c FROM batches WHERE status = 'active'").first<{ c: number }>(),
        this.db
          .prepare(
            "SELECT COUNT(*) AS c FROM lecture_schedules WHERE date(starts_at, '+330 minutes') = ? AND status <> 'cancelled'",
          )
          .bind(todayKolkata)
          .first<{ c: number }>(),
        this.db
          .prepare("SELECT COUNT(*) AS c FROM examinations WHERE status IN ('scheduled', 'draft')")
          .first<{ c: number }>(),
        this.db.prepare("SELECT COUNT(*) AS c FROM doubts WHERE status = 'open'").first<{ c: number }>(),
        this.db
          .prepare(
            `SELECT a.id, a.entity_type, a.entity_id, a.action, a.reason, a.created_at,
                    u.full_name AS actor_name
             FROM audit_logs a
             LEFT JOIN users u ON u.id = a.actor_id
             ORDER BY a.id DESC
             LIMIT 10`,
          )
          .all(),
      ]);

    return {
      activeStudents: students?.c ?? 0,
      activeTeachers: teachers?.c ?? 0,
      activeBatches: batches?.c ?? 0,
      todaysLectures: lecturesToday?.c ?? 0,
      upcomingExaminations: upcomingExams?.c ?? 0,
      openDoubts: pendingDoubts?.c ?? 0,
      recentActivity: recentAudits.results ?? [],
    };
  }

  async getBatchesSummaryList(academicYearId?: number, search?: string, auth?: AuthContext) {
    const clauses: string[] = ['1 = 1'];
    const bindings: Array<string | number> = [];

    if (auth?.role === 'TEACHER') {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM batch_subjects bs_t
           JOIN teacher_assignments ta_t ON ta_t.batch_subject_id = bs_t.id
           WHERE bs_t.batch_id = b.id AND ta_t.teacher_id = ?
         )`,
      );
      bindings.push(auth.teacherId ?? -1);
    }
    if (academicYearId !== undefined) {
      clauses.push('b.academic_year_id = ?');
      bindings.push(academicYearId);
    }
    if (search) {
      const pattern = `%${search}%`;
      clauses.push('(b.name LIKE ? OR c.name LIKE ?)');
      bindings.push(pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `SELECT b.id, b.name, b.academic_year_id, ay.name AS academic_year_name,
                b.course_id, c.name AS course_name, b.capacity, b.status,
                COUNT(DISTINCT CASE WHEN e.status = 'active' THEN e.student_id END) AS active_students,
                COUNT(DISTINCT e.student_id) AS enrolled_students
         FROM batches b
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN courses c ON c.id = b.course_id
         LEFT JOIN enrollments e ON e.batch_id = b.id
         WHERE ${clauses.join(' AND ')}
         GROUP BY b.id
         ORDER BY b.name ASC, b.id ASC`,
      )
      .bind(...bindings)
      .all<{
        id: number;
        name: string;
        academic_year_id: number;
        academic_year_name: string;
        course_id: number;
        course_name: string;
        capacity: number;
        status: string;
        active_students: number;
        enrolled_students: number;
      }>();
    return res.results ?? [];
  }

  async getStudentsList(
    params: { batchId?: number; academicYearId?: number; search?: string },
    auth: AuthContext,
  ) {
    const clauses: string[] = ['1 = 1'];
    const bindings: Array<string | number> = [];

    if (auth.role === 'STUDENT') {
      clauses.push('e.student_id = ?');
      bindings.push(auth.studentId ?? -1);
    } else if (auth.role === 'TEACHER') {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM batch_subjects bs_t
           JOIN teacher_assignments ta_t ON ta_t.batch_subject_id = bs_t.id
           WHERE bs_t.batch_id = e.batch_id AND ta_t.teacher_id = ?
         )`,
      );
      bindings.push(auth.teacherId ?? -1);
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
      clauses.push('(s.name LIKE ? OR s.admission_number LIKE ?)');
      bindings.push(pattern, pattern);
    }

    const res = await this.db
      .prepare(
        `SELECT e.id AS enrollment_id, e.student_id, s.name AS student_name,
                s.admission_number, e.batch_id, b.name AS batch_name,
                b.academic_year_id, ay.name AS academic_year_name,
                c.name AS course_name, e.status AS enrollment_status
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN courses c ON c.id = b.course_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY s.name ASC, e.id DESC`,
      )
      .bind(...bindings)
      .all<{
        enrollment_id: number;
        student_id: number;
        student_name: string;
        admission_number: string;
        batch_id: number;
        batch_name: string;
        academic_year_id: number;
        academic_year_name: string;
        course_name: string;
        enrollment_status: string;
      }>();

    return res.results ?? [];
  }

  // -------------------------------------------------------------------------
  // Saved Reports (Module 12 Owned)
  // -------------------------------------------------------------------------

  async listSavedReports(ownerId: number): Promise<SavedReportRow[]> {
    const res = await this.db
      .prepare(
        `SELECT id, owner_id, report_key, name, filters_json
         FROM saved_reports
         WHERE owner_id = ?
         ORDER BY id DESC`,
      )
      .bind(ownerId)
      .all<SavedReportRow>();
    return res.results ?? [];
  }

  async getSavedReportById(id: number): Promise<SavedReportRow | null> {
    return this.db
      .prepare('SELECT id, owner_id, report_key, name, filters_json FROM saved_reports WHERE id = ? LIMIT 1')
      .bind(id)
      .first<SavedReportRow>();
  }

  async createSavedReport(input: {
    ownerId: number;
    reportKey: string;
    name: string;
    filtersJson: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        'INSERT INTO saved_reports (owner_id, report_key, name, filters_json) VALUES (?, ?, ?, ?)',
      )
      .bind(input.ownerId, input.reportKey, input.name, input.filtersJson)
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateSavedReport(
    id: number,
    fields: { reportKey?: string; name?: string; filtersJson?: string },
  ): Promise<void> {
    const sets: string[] = [];
    const bindings: Array<string | number> = [];
    if (fields.reportKey !== undefined) {
      sets.push('report_key = ?');
      bindings.push(fields.reportKey);
    }
    if (fields.name !== undefined) {
      sets.push('name = ?');
      bindings.push(fields.name);
    }
    if (fields.filtersJson !== undefined) {
      sets.push('filters_json = ?');
      bindings.push(fields.filtersJson);
    }
    if (sets.length === 0) return;
    bindings.push(id);
    await this.db.prepare(`UPDATE saved_reports SET ${sets.join(', ')} WHERE id = ?`).bind(...bindings).run();
  }

  async deleteSavedReport(id: number): Promise<void> {
    await this.db.prepare('DELETE FROM saved_reports WHERE id = ?').bind(id).run();
  }

  // -------------------------------------------------------------------------
  // Report Exports Metadata (Module 12 Owned)
  // -------------------------------------------------------------------------

  async recordExport(input: {
    ownerId: number;
    reportKey: string;
    format: ExportFormat;
    status: ExportStatus;
    objectKey: string | null;
    createdAt: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO report_exports (owner_id, report_key, format, status, object_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(input.ownerId, input.reportKey, input.format, input.status, input.objectKey, input.createdAt)
      .run();
    return Number(res.meta.last_row_id);
  }

  async listExports(
    ownerFilter: number | null,
    filters: { reportKey?: string; format?: string; status?: string },
  ): Promise<ReportExportRow[]> {
    const clauses: string[] = ['1 = 1'];
    const bindings: Array<string | number> = [];
    if (ownerFilter !== null) {
      clauses.push('owner_id = ?');
      bindings.push(ownerFilter);
    }
    if (filters.reportKey) {
      clauses.push('report_key = ?');
      bindings.push(filters.reportKey);
    }
    if (filters.format) {
      clauses.push('format = ?');
      bindings.push(filters.format);
    }
    if (filters.status) {
      clauses.push('status = ?');
      bindings.push(filters.status);
    }
    const res = await this.db
      .prepare(
        `SELECT id, owner_id, report_key, format, status, object_key, created_at
         FROM report_exports
         WHERE ${clauses.join(' AND ')}
         ORDER BY id DESC`,
      )
      .bind(...bindings)
      .all<ReportExportRow>();
    return res.results ?? [];
  }

  async getExportById(id: number): Promise<ReportExportRow | null> {
    return this.db
      .prepare(
        `SELECT id, owner_id, report_key, format, status, object_key, created_at
         FROM report_exports WHERE id = ? LIMIT 1`,
      )
      .bind(id)
      .first<ReportExportRow>();
  }
}
