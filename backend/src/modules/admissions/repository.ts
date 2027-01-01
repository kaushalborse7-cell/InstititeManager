import type { AuthContext } from '../../core';
import type {
  AdmissionsOverviewData,
  AdmissionFormRow,
  AuditLogRow,
  BatchAvailabilityRow,
  DemoClassRow,
  EnquiryFollowupRow,
  EnquiryRow,
  EnquiryStatusCounts,
  EnrollmentRow,
  GuardianRow,
  StudentDocumentRow,
  StudentRegistrationRow,
  StudentTransferRow,
} from './types';

export class AdmissionsRepository {
  constructor(private readonly db: D1Database) {}

  // -------------------------------------------------------------------------
  // Shared Lookup & Ownership Helpers
  // -------------------------------------------------------------------------

  async courseExists(courseId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM courses WHERE id = ? LIMIT 1')
      .bind(courseId)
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

  async getDefaultBranchId(): Promise<number | null> {
    const row = await this.db
      .prepare('SELECT id FROM branches ORDER BY id ASC LIMIT 1')
      .first<{ id: number }>();
    return row?.id ?? null;
  }

  async userExists(userId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM users WHERE id = ? LIMIT 1')
      .bind(userId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async getStudentRoleId(): Promise<number | null> {
    const row = await this.db
      .prepare("SELECT id FROM roles WHERE LOWER(name) = 'student' LIMIT 1")
      .first<{ id: number }>();
    return row?.id ?? null;
  }

  async emailExists(email: string, excludeUserId?: number): Promise<boolean> {
    const sql =
      excludeUserId !== undefined
        ? 'SELECT 1 AS ok FROM users WHERE email = ? AND id <> ? LIMIT 1'
        : 'SELECT 1 AS ok FROM users WHERE email = ? LIMIT 1';
    const stmt = excludeUserId !== undefined ? this.db.prepare(sql).bind(email, excludeUserId) : this.db.prepare(sql).bind(email);
    const row = await stmt.first<{ ok: number }>();
    return Boolean(row);
  }

  async firebaseUidExists(firebaseUid: string): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM users WHERE firebase_uid = ? LIMIT 1')
      .bind(firebaseUid)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async admissionNumberExists(admissionNumber: string): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM students WHERE admission_number = ? LIMIT 1')
      .bind(admissionNumber)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async generateNextAdmissionNumber(year: string): Promise<string> {
    const prefix = `ADM-${year}-`;
    const row = await this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM students WHERE admission_number LIKE ?`,
      )
      .bind(`${prefix}%`)
      .first<{ cnt: number }>();
    let seq = (row?.cnt ?? 0) + 1;
    // Ensure uniqueness even if rows were previously skipped/imported
    for (let attempts = 0; attempts < 100; attempts += 1) {
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      if (!(await this.admissionNumberExists(candidate))) return candidate;
      seq += 1;
    }
    return `${prefix}${Date.now().toString().slice(-6)}`;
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

  async getBatchWithSeats(batchId: number): Promise<BatchAvailabilityRow | null> {
    return this.db
      .prepare(
        `SELECT
           b.id AS batch_id,
           b.name AS batch_name,
           b.academic_year_id,
           ay.name AS academic_year_name,
           b.course_id,
           c.name AS course_name,
           b.branch_id,
           br.name AS branch_name,
           b.status AS batch_status,
           vs.capacity,
           vs.active_students,
           vs.available_seats
         FROM batches b
         JOIN v_enrollment_summary vs ON vs.batch_id = b.id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN courses c ON c.id = b.course_id
         JOIN branches br ON br.id = b.branch_id
         WHERE b.id = ?
         LIMIT 1`,
      )
      .bind(batchId)
      .first<BatchAvailabilityRow>();
  }

  async insertAuditLog(input: {
    actorId: number | null;
    entityType: string;
    entityId: number;
    action: string;
    reason?: string | null;
    createdAt: string;
  }): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.actorId,
        input.entityType,
        input.entityId,
        input.action,
        input.reason ?? null,
        input.createdAt,
      )
      .run();
  }

  async listAuditLogs(entityType: string, entityId: number): Promise<AuditLogRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           al.id, al.actor_id, u.full_name AS actor_name,
           al.entity_type, al.entity_id, al.action, al.reason, al.created_at
         FROM audit_logs al
         LEFT JOIN users u ON u.id = al.actor_id
         WHERE al.entity_type = ? AND al.entity_id = ?
         ORDER BY al.created_at DESC, al.id DESC`,
      )
      .bind(entityType, entityId)
      .all<AuditLogRow>();
    return res.results;
  }

  // -------------------------------------------------------------------------
  // 1. Admission Enquiries
  // -------------------------------------------------------------------------

  async listEnquiries(filters: {
    courseId?: number;
    branchId?: number;
    status?: string;
    source?: string;
    search?: string;
    fromDate?: string;
    toDate?: string;
    page: number;
    limit: number;
  }): Promise<{ rows: EnquiryRow[]; total: number; statusCounts: EnquiryStatusCounts }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.courseId !== undefined) {
      conditions.push('en.course_id = ?');
      params.push(filters.courseId);
    }
    if (filters.branchId !== undefined) {
      conditions.push('en.branch_id = ?');
      params.push(filters.branchId);
    }
    if (filters.status) {
      conditions.push('en.status = ?');
      params.push(filters.status);
    }
    if (filters.source) {
      conditions.push('LOWER(en.source) = LOWER(?)');
      params.push(filters.source);
    }
    if (filters.search) {
      conditions.push('(en.name LIKE ? OR c.name LIKE ? OR en.source LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like);
    }
    if (filters.fromDate) {
      conditions.push('substr(en.created_at, 1, 10) >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      conditions.push('substr(en.created_at, 1, 10) <= ?');
      params.push(filters.toDate);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM enquiries en
      JOIN courses c ON c.id = en.course_id
      JOIN branches br ON br.id = en.branch_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           en.id, en.name, en.course_id, c.name AS course_name, c.code AS course_code,
           en.branch_id, br.name AS branch_name, en.source, en.status, en.created_at,
           (SELECT COUNT(*) FROM enquiry_followups ef WHERE ef.enquiry_id = en.id) AS followup_count,
           (SELECT COUNT(*) FROM enquiry_followups ef WHERE ef.enquiry_id = en.id AND ef.status = 'pending') AS pending_followups,
           (SELECT COUNT(*) FROM demo_classes dc WHERE dc.enquiry_id = en.id) AS demo_count,
           (SELECT a.id FROM admissions a WHERE a.enquiry_id = en.id ORDER BY a.id DESC LIMIT 1) AS admission_id
         ${baseFrom}
         ${whereSql}
         ORDER BY en.created_at DESC, en.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<EnquiryRow>();

    const statusCountsRes = await this.db
      .prepare(`SELECT status, COUNT(*) AS cnt FROM enquiries GROUP BY status`)
      .all<{ status: string; cnt: number }>();

    const statusCounts: EnquiryStatusCounts = {
      new: 0,
      contacted: 0,
      demo: 0,
      converted: 0,
      closed: 0,
      total: 0,
    };
    for (const r of statusCountsRes.results) {
      if (r.status in statusCounts) {
        statusCounts[r.status as keyof Omit<EnquiryStatusCounts, 'total'>] = r.cnt;
      }
      statusCounts.total += r.cnt;
    }

    return { rows: rowsRes.results, total: countRow?.total ?? 0, statusCounts };
  }

  async getEnquiryById(enquiryId: number): Promise<EnquiryRow | null> {
    return this.db
      .prepare(
        `SELECT
           en.id, en.name, en.course_id, c.name AS course_name, c.code AS course_code,
           en.branch_id, br.name AS branch_name, en.source, en.status, en.created_at,
           (SELECT COUNT(*) FROM enquiry_followups ef WHERE ef.enquiry_id = en.id) AS followup_count,
           (SELECT COUNT(*) FROM enquiry_followups ef WHERE ef.enquiry_id = en.id AND ef.status = 'pending') AS pending_followups,
           (SELECT COUNT(*) FROM demo_classes dc WHERE dc.enquiry_id = en.id) AS demo_count,
           (SELECT a.id FROM admissions a WHERE a.enquiry_id = en.id ORDER BY a.id DESC LIMIT 1) AS admission_id
         FROM enquiries en
         JOIN courses c ON c.id = en.course_id
         JOIN branches br ON br.id = en.branch_id
         WHERE en.id = ?
         LIMIT 1`,
      )
      .bind(enquiryId)
      .first<EnquiryRow>();
  }

  async createEnquiry(input: {
    name: string;
    courseId: number;
    branchId: number;
    source: string;
    status: string;
    createdAt: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO enquiries (name, course_id, branch_id, source, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(input.name, input.courseId, input.branchId, input.source, input.status, input.createdAt)
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateEnquiry(enquiryId: number, fields: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE enquiries SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), enquiryId)
      .run();
  }

  async closeEnquiryWithAudit(
    enquiryId: number,
    actorId: number,
    reason: string | null,
    now: string,
  ): Promise<void> {
    await this.db.batch([
      this.db.prepare("UPDATE enquiries SET status = 'closed' WHERE id = ?").bind(enquiryId),
      this.db
        .prepare(
          `UPDATE enquiry_followups SET status = 'cancelled'
           WHERE enquiry_id = ? AND status = 'pending'`,
        )
        .bind(enquiryId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'enquiry', ?, 'closed', ?, ?)`,
        )
        .bind(actorId, enquiryId, reason, now),
    ]);
  }

  // -------------------------------------------------------------------------
  // 2. Enquiry Follow-ups
  // -------------------------------------------------------------------------

  async listFollowups(filters: {
    enquiryId?: number;
    ownerId?: number;
    status?: string;
    overdueOnly?: boolean;
    nowIso: string;
    page: number;
    limit: number;
  }): Promise<{ rows: EnquiryFollowupRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.enquiryId !== undefined) {
      conditions.push('ef.enquiry_id = ?');
      params.push(filters.enquiryId);
    }
    if (filters.ownerId !== undefined) {
      conditions.push('ef.owner_id = ?');
      params.push(filters.ownerId);
    }
    if (filters.status) {
      conditions.push('ef.status = ?');
      params.push(filters.status);
    }
    if (filters.overdueOnly) {
      conditions.push("ef.status = 'pending' AND ef.due_at < ?");
      params.push(filters.nowIso);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM enquiry_followups ef
      JOIN enquiries en ON en.id = ef.enquiry_id
      JOIN users u ON u.id = ef.owner_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           ef.id, ef.enquiry_id, en.name AS enquiry_name, en.status AS enquiry_status,
           ef.owner_id, u.full_name AS owner_name, ef.due_at, ef.status, ef.remarks
         ${baseFrom}
         ${whereSql}
         ORDER BY ef.due_at ASC, ef.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<EnquiryFollowupRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getFollowupById(followupId: number): Promise<EnquiryFollowupRow | null> {
    return this.db
      .prepare(
        `SELECT
           ef.id, ef.enquiry_id, en.name AS enquiry_name, en.status AS enquiry_status,
           ef.owner_id, u.full_name AS owner_name, ef.due_at, ef.status, ef.remarks
         FROM enquiry_followups ef
         JOIN enquiries en ON en.id = ef.enquiry_id
         JOIN users u ON u.id = ef.owner_id
         WHERE ef.id = ?
         LIMIT 1`,
      )
      .bind(followupId)
      .first<EnquiryFollowupRow>();
  }

  async getFollowupsForEnquiry(enquiryId: number): Promise<EnquiryFollowupRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           ef.id, ef.enquiry_id, en.name AS enquiry_name, en.status AS enquiry_status,
           ef.owner_id, u.full_name AS owner_name, ef.due_at, ef.status, ef.remarks
         FROM enquiry_followups ef
         JOIN enquiries en ON en.id = ef.enquiry_id
         JOIN users u ON u.id = ef.owner_id
         WHERE ef.enquiry_id = ?
         ORDER BY ef.due_at DESC, ef.id DESC`,
      )
      .bind(enquiryId)
      .all<EnquiryFollowupRow>();
    return res.results;
  }

  async createFollowup(input: {
    enquiryId: number;
    ownerId: number;
    dueAt: string;
    status: string;
    remarks: string | null;
    promoteEnquiryFromNew: boolean;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO enquiry_followups (enquiry_id, owner_id, due_at, status, remarks)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(input.enquiryId, input.ownerId, input.dueAt, input.status, input.remarks)
      .run();

    if (input.promoteEnquiryFromNew) {
      await this.db
        .prepare("UPDATE enquiries SET status = 'contacted' WHERE id = ? AND status = 'new'")
        .bind(input.enquiryId)
        .run();
    }

    return Number(res.meta.last_row_id);
  }

  async updateFollowup(followupId: number, fields: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE enquiry_followups SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), followupId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 3. Demo Lecture Booking
  // -------------------------------------------------------------------------

  async listDemos(
    filters: {
      enquiryId?: number;
      batchId?: number;
      status?: string;
      fromDate?: string;
      toDate?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: DemoClassRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.enquiryId !== undefined) {
      conditions.push('dc.enquiry_id = ?');
      params.push(filters.enquiryId);
    }
    if (filters.batchId !== undefined) {
      conditions.push('dc.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.status) {
      conditions.push('dc.status = ?');
      params.push(filters.status);
    }
    if (filters.fromDate) {
      conditions.push('substr(dc.scheduled_at, 1, 10) >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      conditions.push('substr(dc.scheduled_at, 1, 10) <= ?');
      params.push(filters.toDate);
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return { rows: [], total: 0 };
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.batch_id = dc.batch_id
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM demo_classes dc
      JOIN enquiries en ON en.id = dc.enquiry_id
      JOIN batches b ON b.id = dc.batch_id
      JOIN courses c ON c.id = b.course_id
      JOIN branches br ON br.id = b.branch_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           dc.id, dc.enquiry_id, en.name AS enquiry_name, en.status AS enquiry_status,
           dc.batch_id, b.name AS batch_name,
           b.course_id, c.name AS course_name,
           b.branch_id, br.name AS branch_name,
           dc.scheduled_at, dc.status
         ${baseFrom}
         ${whereSql}
         ORDER BY dc.scheduled_at DESC, dc.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<DemoClassRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getDemoById(demoId: number): Promise<DemoClassRow | null> {
    return this.db
      .prepare(
        `SELECT
           dc.id, dc.enquiry_id, en.name AS enquiry_name, en.status AS enquiry_status,
           dc.batch_id, b.name AS batch_name,
           b.course_id, c.name AS course_name,
           b.branch_id, br.name AS branch_name,
           dc.scheduled_at, dc.status
         FROM demo_classes dc
         JOIN enquiries en ON en.id = dc.enquiry_id
         JOIN batches b ON b.id = dc.batch_id
         JOIN courses c ON c.id = b.course_id
         JOIN branches br ON br.id = b.branch_id
         WHERE dc.id = ?
         LIMIT 1`,
      )
      .bind(demoId)
      .first<DemoClassRow>();
  }

  async getDemosForEnquiry(enquiryId: number): Promise<DemoClassRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           dc.id, dc.enquiry_id, en.name AS enquiry_name, en.status AS enquiry_status,
           dc.batch_id, b.name AS batch_name,
           b.course_id, c.name AS course_name,
           b.branch_id, br.name AS branch_name,
           dc.scheduled_at, dc.status
         FROM demo_classes dc
         JOIN enquiries en ON en.id = dc.enquiry_id
         JOIN batches b ON b.id = dc.batch_id
         JOIN courses c ON c.id = b.course_id
         JOIN branches br ON br.id = b.branch_id
         WHERE dc.enquiry_id = ?
         ORDER BY dc.scheduled_at DESC, dc.id DESC`,
      )
      .bind(enquiryId)
      .all<DemoClassRow>();
    return res.results;
  }

  async createDemo(input: {
    enquiryId: number;
    batchId: number;
    scheduledAt: string;
    status: string;
    promoteEnquiryToDemo: boolean;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO demo_classes (enquiry_id, batch_id, scheduled_at, status)
         VALUES (?, ?, ?, ?)`,
      )
      .bind(input.enquiryId, input.batchId, input.scheduledAt, input.status)
      .run();

    if (input.promoteEnquiryToDemo) {
      await this.db
        .prepare(
          "UPDATE enquiries SET status = 'demo' WHERE id = ? AND status IN ('new', 'contacted')",
        )
        .bind(input.enquiryId)
        .run();
    }

    return Number(res.meta.last_row_id);
  }

  async updateDemo(demoId: number, fields: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE demo_classes SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), demoId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 4. Student Registration & Guardians
  // -------------------------------------------------------------------------

  async listRegistrations(filters: {
    search?: string;
    studentStatus?: string;
    userStatus?: string;
    batchId?: number;
    page: number;
    limit: number;
  }): Promise<{ rows: StudentRegistrationRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.studentStatus) {
      conditions.push('s.status = ?');
      params.push(filters.studentStatus);
    }
    if (filters.userStatus) {
      conditions.push('u.status = ?');
      params.push(filters.userStatus);
    }
    if (filters.batchId !== undefined) {
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.student_id = s.id AND e.batch_id = ? AND e.status = 'active'
        )`,
      );
      params.push(filters.batchId);
    }
    if (filters.search) {
      conditions.push('(s.name LIKE ? OR s.admission_number LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like, like);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM students s
      JOIN users u ON u.id = s.user_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           s.id, s.user_id, s.admission_number, s.name, s.school, s.board, s.status,
           u.full_name AS user_full_name, u.email AS user_email, u.phone AS user_phone,
           u.profile_image_url AS user_profile_image_url, u.status AS user_status,
           u.created_at AS user_created_at,
           (SELECT g.name FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
            WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_name,
           (SELECT g.phone FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
            WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_phone,
           (SELECT e.id FROM enrollments e WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_enrollment_id,
           (SELECT e.batch_id FROM enrollments e WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_batch_id,
           (SELECT b.name FROM enrollments e JOIN batches b ON b.id = e.batch_id
            WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_batch_name,
           (SELECT COUNT(*) FROM student_documents sd WHERE sd.student_id = s.id) AS document_count,
           (SELECT a.id FROM admissions a WHERE a.student_id = s.id ORDER BY a.id DESC LIMIT 1) AS latest_admission_id,
           (SELECT a.status FROM admissions a WHERE a.student_id = s.id ORDER BY a.id DESC LIMIT 1) AS latest_admission_status
         ${baseFrom}
         ${whereSql}
         ORDER BY s.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<StudentRegistrationRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getStudentRegistrationById(studentId: number): Promise<StudentRegistrationRow | null> {
    return this.db
      .prepare(
        `SELECT
           s.id, s.user_id, s.admission_number, s.name, s.school, s.board, s.status,
           u.full_name AS user_full_name, u.email AS user_email, u.phone AS user_phone,
           u.profile_image_url AS user_profile_image_url, u.status AS user_status,
           u.created_at AS user_created_at,
           (SELECT g.name FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
            WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_name,
           (SELECT g.phone FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
            WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_phone,
           (SELECT e.id FROM enrollments e WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_enrollment_id,
           (SELECT e.batch_id FROM enrollments e WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_batch_id,
           (SELECT b.name FROM enrollments e JOIN batches b ON b.id = e.batch_id
            WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_batch_name,
           (SELECT COUNT(*) FROM student_documents sd WHERE sd.student_id = s.id) AS document_count,
           (SELECT a.id FROM admissions a WHERE a.student_id = s.id ORDER BY a.id DESC LIMIT 1) AS latest_admission_id,
           (SELECT a.status FROM admissions a WHERE a.student_id = s.id ORDER BY a.id DESC LIMIT 1) AS latest_admission_status
         FROM students s
         JOIN users u ON u.id = s.user_id
         WHERE s.id = ?
         LIMIT 1`,
      )
      .bind(studentId)
      .first<StudentRegistrationRow>();
  }

  async createStudentAccount(input: {
    roleId: number;
    firebaseUid: string | null;
    fullName: string;
    email: string | null;
    phone: string | null;
    profileImageUrl: string | null;
    admissionNumber: string;
    school: string | null;
    board: string | null;
    now: string;
  }): Promise<{ userId: number; studentId: number }> {
    const userRes = await this.db
      .prepare(
        `INSERT INTO users (firebase_uid, role_id, full_name, email, phone, profile_image_url, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      )
      .bind(
        input.firebaseUid,
        input.roleId,
        input.fullName,
        input.email,
        input.phone,
        input.profileImageUrl,
        input.now,
        input.now,
      )
      .run();

    const userId = Number(userRes.meta.last_row_id);

    try {
      const studentRes = await this.db
        .prepare(
          `INSERT INTO students (user_id, admission_number, name, school, board, status)
           VALUES (?, ?, ?, ?, ?, 'active')`,
        )
        .bind(userId, input.admissionNumber, input.fullName, input.school, input.board)
        .run();

      return { userId, studentId: Number(studentRes.meta.last_row_id) };
    } catch (err) {
      // Clean up orphan pending user row if student insert fails
      await this.db.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
      throw err;
    }
  }

  async updateStudentAndUser(
    studentId: number,
    userId: number,
    studentFields: Record<string, unknown>,
    userFields: Record<string, unknown>,
  ): Promise<void> {
    const stmts: D1PreparedStatement[] = [];
    const sKeys = Object.keys(studentFields);
    if (sKeys.length > 0) {
      const setSql = sKeys.map((k) => `${k} = ?`).join(', ');
      stmts.push(
        this.db.prepare(`UPDATE students SET ${setSql} WHERE id = ?`).bind(...sKeys.map((k) => studentFields[k]), studentId),
      );
    }
    const uKeys = Object.keys(userFields);
    if (uKeys.length > 0) {
      const setSql = uKeys.map((k) => `${k} = ?`).join(', ');
      stmts.push(
        this.db.prepare(`UPDATE users SET ${setSql} WHERE id = ?`).bind(...uKeys.map((k) => userFields[k]), userId),
      );
    }
    if (stmts.length > 0) await this.db.batch(stmts);
  }

  async listGuardiansForStudent(studentId: number): Promise<GuardianRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           g.id, g.name, g.email, g.phone, g.verified_at, g.whatsapp_opt_in,
           sg.relationship, sg.is_primary
         FROM student_guardians sg
         JOIN guardians g ON g.id = sg.guardian_id
         WHERE sg.student_id = ?
         ORDER BY sg.is_primary DESC, g.id ASC`,
      )
      .bind(studentId)
      .all<GuardianRow>();
    return res.results;
  }

  async getStudentGuardian(studentId: number, guardianId: number): Promise<GuardianRow | null> {
    return this.db
      .prepare(
        `SELECT
           g.id, g.name, g.email, g.phone, g.verified_at, g.whatsapp_opt_in,
           sg.relationship, sg.is_primary
         FROM student_guardians sg
         JOIN guardians g ON g.id = sg.guardian_id
         WHERE sg.student_id = ? AND sg.guardian_id = ?
         LIMIT 1`,
      )
      .bind(studentId, guardianId)
      .first<GuardianRow>();
  }

  async addGuardianForStudent(input: {
    studentId: number;
    name: string;
    email: string | null;
    phone: string | null;
    relationship: string;
    isPrimary: boolean;
    whatsappOptIn: boolean;
    verifiedAt: string | null;
  }): Promise<number> {
    const gRes = await this.db
      .prepare(
        `INSERT INTO guardians (name, email, phone, verified_at, whatsapp_opt_in)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(input.name, input.email, input.phone, input.verifiedAt, input.whatsappOptIn ? 1 : 0)
      .run();

    const guardianId = Number(gRes.meta.last_row_id);

    try {
      const stmts: D1PreparedStatement[] = [];
      if (input.isPrimary) {
        stmts.push(
          this.db
            .prepare('UPDATE student_guardians SET is_primary = 0 WHERE student_id = ? AND is_primary = 1')
            .bind(input.studentId),
        );
      }
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO student_guardians (student_id, guardian_id, relationship, is_primary)
             VALUES (?, ?, ?, ?)`,
          )
          .bind(input.studentId, guardianId, input.relationship, input.isPrimary ? 1 : 0),
      );
      await this.db.batch(stmts);
      return guardianId;
    } catch (err) {
      await this.db.prepare('DELETE FROM guardians WHERE id = ?').bind(guardianId).run();
      throw err;
    }
  }

  async updateGuardianForStudent(
    studentId: number,
    guardianId: number,
    guardianFields: Record<string, unknown>,
    linkFields: { relationship?: string; isPrimary?: boolean },
  ): Promise<void> {
    const stmts: D1PreparedStatement[] = [];
    const gKeys = Object.keys(guardianFields);
    if (gKeys.length > 0) {
      const setSql = gKeys.map((k) => `${k} = ?`).join(', ');
      stmts.push(
        this.db.prepare(`UPDATE guardians SET ${setSql} WHERE id = ?`).bind(...gKeys.map((k) => guardianFields[k]), guardianId),
      );
    }
    if (linkFields.isPrimary === true) {
      stmts.push(
        this.db
          .prepare('UPDATE student_guardians SET is_primary = 0 WHERE student_id = ? AND guardian_id <> ? AND is_primary = 1')
          .bind(studentId, guardianId),
      );
      stmts.push(
        this.db
          .prepare('UPDATE student_guardians SET is_primary = 1 WHERE student_id = ? AND guardian_id = ?')
          .bind(studentId, guardianId),
      );
    } else if (linkFields.isPrimary === false) {
      stmts.push(
        this.db
          .prepare('UPDATE student_guardians SET is_primary = 0 WHERE student_id = ? AND guardian_id = ?')
          .bind(studentId, guardianId),
      );
    }
    if (linkFields.relationship !== undefined) {
      stmts.push(
        this.db
          .prepare('UPDATE student_guardians SET relationship = ? WHERE student_id = ? AND guardian_id = ?')
          .bind(linkFields.relationship, studentId, guardianId),
      );
    }
    if (stmts.length > 0) await this.db.batch(stmts);
  }

  // -------------------------------------------------------------------------
  // 5. Admission Forms
  // -------------------------------------------------------------------------

  private admissionFormSelectSql(): string {
    return `
      SELECT
        a.id,
        a.student_id, s.name AS student_name, s.admission_number,
        s.school AS student_school, s.board AS student_board, s.status AS student_status,
        s.user_id, u.email AS user_email, u.phone AS user_phone, u.status AS user_status,
        a.enrollment_id, e.status AS enrollment_status,
        e.start_date AS enrollment_start_date, e.end_date AS enrollment_end_date,
        e.batch_id, b.name AS batch_name,
        b.course_id, c.name AS course_name,
        b.branch_id, br.name AS branch_name,
        b.academic_year_id, ay.name AS academic_year_name,
        a.enquiry_id, en.source AS enquiry_source, en.status AS enquiry_status,
        a.approved_by, au.full_name AS approved_by_name,
        a.status, a.admitted_at,
        (SELECT g.name FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
         WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_name,
        (SELECT g.phone FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
         WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_phone,
        (SELECT COUNT(*) FROM student_documents sd WHERE sd.student_id = s.id) AS document_count
      FROM admissions a
      JOIN students s ON s.id = a.student_id
      JOIN users u ON u.id = s.user_id
      JOIN enrollments e ON e.id = a.enrollment_id
      JOIN batches b ON b.id = e.batch_id
      JOIN courses c ON c.id = b.course_id
      JOIN branches br ON br.id = b.branch_id
      JOIN academic_years ay ON ay.id = b.academic_year_id
      LEFT JOIN enquiries en ON en.id = a.enquiry_id
      LEFT JOIN users au ON au.id = a.approved_by
    `;
  }

  async listAdmissionForms(
    filters: {
      status?: string;
      batchId?: number;
      courseId?: number;
      branchId?: number;
      studentId?: number;
      enquiryId?: number;
      search?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: AdmissionFormRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.status) {
      conditions.push('a.status = ?');
      params.push(filters.status);
    }
    if (filters.batchId !== undefined) {
      conditions.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.courseId !== undefined) {
      conditions.push('b.course_id = ?');
      params.push(filters.courseId);
    }
    if (filters.branchId !== undefined) {
      conditions.push('b.branch_id = ?');
      params.push(filters.branchId);
    }
    if (filters.studentId !== undefined) {
      conditions.push('a.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.enquiryId !== undefined) {
      conditions.push('a.enquiry_id = ?');
      params.push(filters.enquiryId);
    }
    if (filters.search) {
      conditions.push('(s.name LIKE ? OR s.admission_number LIKE ? OR b.name LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like);
    }

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push('a.student_id = ?');
      params.push(auth.studentId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM admissions a
         JOIN students s ON s.id = a.student_id
         JOIN enrollments e ON e.id = a.enrollment_id
         JOIN batches b ON b.id = e.batch_id
         ${whereSql}`,
      )
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `${this.admissionFormSelectSql()}
         ${whereSql}
         ORDER BY a.admitted_at DESC, a.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<AdmissionFormRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getAdmissionFormById(admissionId: number): Promise<AdmissionFormRow | null> {
    return this.db
      .prepare(`${this.admissionFormSelectSql()} WHERE a.id = ? LIMIT 1`)
      .bind(admissionId)
      .first<AdmissionFormRow>();
  }

  async getAdmissionsForStudent(studentId: number): Promise<AdmissionFormRow[]> {
    const res = await this.db
      .prepare(`${this.admissionFormSelectSql()} WHERE a.student_id = ? ORDER BY a.admitted_at DESC, a.id DESC`)
      .bind(studentId)
      .all<AdmissionFormRow>();
    return res.results;
  }

  async getAdmissionByEnrollmentId(enrollmentId: number): Promise<{ id: number; status: string } | null> {
    return this.db
      .prepare('SELECT id, status FROM admissions WHERE enrollment_id = ? LIMIT 1')
      .bind(enrollmentId)
      .first<{ id: number; status: string }>();
  }

  async createAdmissionForm(input: {
    studentId: number;
    enrollmentId: number;
    enquiryId: number | null;
    admittedAt: string;
    actorId: number;
    note?: string | null;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO admissions (student_id, enrollment_id, enquiry_id, approved_by, status, admitted_at)
         VALUES (?, ?, ?, NULL, 'pending', ?)`,
      )
      .bind(input.studentId, input.enrollmentId, input.enquiryId, input.admittedAt)
      .run();

    const admissionId = Number(res.meta.last_row_id);
    await this.insertAuditLog({
      actorId: input.actorId,
      entityType: 'admission',
      entityId: admissionId,
      action: 'form_submitted',
      reason: input.note ?? null,
      createdAt: input.admittedAt,
    });
    return admissionId;
  }

  async updateAdmissionForm(input: {
    admissionId: number;
    studentId: number;
    admissionFields: Record<string, unknown>;
    studentFields: Record<string, unknown>;
    actorId: number;
    note?: string | null;
    now: string;
  }): Promise<void> {
    const stmts: D1PreparedStatement[] = [];
    const aKeys = Object.keys(input.admissionFields);
    if (aKeys.length > 0) {
      const setSql = aKeys.map((k) => `${k} = ?`).join(', ');
      stmts.push(
        this.db
          .prepare(`UPDATE admissions SET ${setSql} WHERE id = ?`)
          .bind(...aKeys.map((k) => input.admissionFields[k]), input.admissionId),
      );
    }
    const sKeys = Object.keys(input.studentFields);
    if (sKeys.length > 0) {
      const setSql = sKeys.map((k) => `${k} = ?`).join(', ');
      stmts.push(
        this.db
          .prepare(`UPDATE students SET ${setSql} WHERE id = ?`)
          .bind(...sKeys.map((k) => input.studentFields[k]), input.studentId),
      );
    }
    stmts.push(
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'admission', ?, 'form_updated', ?, ?)`,
        )
        .bind(input.actorId, input.admissionId, input.note ?? null, input.now),
    );
    await this.db.batch(stmts);
  }

  // -------------------------------------------------------------------------
  // 6. Document Collection
  // -------------------------------------------------------------------------

  async listStudentDocuments(studentId: number): Promise<StudentDocumentRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           sd.id, sd.student_id, sd.document_type, sd.object_key, sd.uploaded_at,
           COALESCE(
             (SELECT CASE al.action WHEN 'verified' THEN 'verified' WHEN 'rejected' THEN 'rejected' ELSE 'pending' END
              FROM audit_logs al
              WHERE al.entity_type = 'student_document' AND al.entity_id = sd.id
                AND al.action IN ('verified', 'rejected')
              ORDER BY al.created_at DESC, al.id DESC LIMIT 1),
             'pending'
           ) AS verification_status
         FROM student_documents sd
         WHERE sd.student_id = ?
         ORDER BY sd.uploaded_at DESC, sd.id DESC`,
      )
      .bind(studentId)
      .all<StudentDocumentRow>();
    return res.results;
  }

  async getDocumentById(documentId: number): Promise<StudentDocumentRow | null> {
    return this.db
      .prepare(
        `SELECT
           sd.id, sd.student_id, sd.document_type, sd.object_key, sd.uploaded_at,
           COALESCE(
             (SELECT CASE al.action WHEN 'verified' THEN 'verified' WHEN 'rejected' THEN 'rejected' ELSE 'pending' END
              FROM audit_logs al
              WHERE al.entity_type = 'student_document' AND al.entity_id = sd.id
                AND al.action IN ('verified', 'rejected')
              ORDER BY al.created_at DESC, al.id DESC LIMIT 1),
             'pending'
           ) AS verification_status
         FROM student_documents sd
         WHERE sd.id = ?
         LIMIT 1`,
      )
      .bind(documentId)
      .first<StudentDocumentRow>();
  }

  async verifyStudentDocument(
    documentId: number,
    status: 'verified' | 'rejected',
    actorId: number,
    reason: string | null,
    now: string,
  ): Promise<void> {
    await this.insertAuditLog({
      actorId,
      entityType: 'student_document',
      entityId: documentId,
      action: status,
      reason,
      createdAt: now,
    });
  }

  async addStudentDocument(input: {
    studentId: number;
    documentType: string;
    objectKey: string;
    uploadedAt: string;
    actorId: number;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO student_documents (student_id, document_type, object_key, uploaded_at)
         VALUES (?, ?, ?, ?)`,
      )
      .bind(input.studentId, input.documentType, input.objectKey, input.uploadedAt)
      .run();
    const documentId = Number(res.meta.last_row_id);
    await this.insertAuditLog({
      actorId: input.actorId,
      entityType: 'student_document',
      entityId: documentId,
      action: 'uploaded',
      reason: `${input.documentType} (${input.objectKey})`,
      createdAt: input.uploadedAt,
    });
    return documentId;
  }

  async deleteStudentDocument(
    doc: StudentDocumentRow,
    actorId: number,
    reason: string | null,
    now: string,
  ): Promise<void> {
    await this.db.batch([
      this.db.prepare('DELETE FROM student_documents WHERE id = ?').bind(doc.id),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'student_document', ?, 'deleted', ?, ?)`,
        )
        .bind(actorId, doc.id, reason ?? `Removed ${doc.document_type} for student ${doc.student_id}`, now),
    ]);
  }

  // -------------------------------------------------------------------------
  // 7. Batch Allocation & Transfers
  // -------------------------------------------------------------------------

  async listBatchAvailability(
    filters: {
      courseId?: number;
      branchId?: number;
      academicYearId?: number;
      onlyWithSeats?: boolean;
      includeArchived?: boolean;
    },
    auth: AuthContext,
  ): Promise<BatchAvailabilityRow[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!filters.includeArchived) {
      conditions.push("b.status = 'active'");
    }
    if (filters.courseId !== undefined) {
      conditions.push('b.course_id = ?');
      params.push(filters.courseId);
    }
    if (filters.branchId !== undefined) {
      conditions.push('b.branch_id = ?');
      params.push(filters.branchId);
    }
    if (filters.academicYearId !== undefined) {
      conditions.push('b.academic_year_id = ?');
      params.push(filters.academicYearId);
    }
    if (filters.onlyWithSeats) {
      conditions.push('vs.available_seats > 0');
    }
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return [];
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.batch_id = b.id
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db
      .prepare(
        `SELECT
           b.id AS batch_id,
           b.name AS batch_name,
           b.academic_year_id,
           ay.name AS academic_year_name,
           b.course_id,
           c.name AS course_name,
           b.branch_id,
           br.name AS branch_name,
           b.status AS batch_status,
           vs.capacity,
           vs.active_students,
           vs.available_seats
         FROM batches b
         JOIN v_enrollment_summary vs ON vs.batch_id = b.id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN courses c ON c.id = b.course_id
         JOIN branches br ON br.id = b.branch_id
         ${whereSql}
         ORDER BY b.id ASC`,
      )
      .bind(...params)
      .all<BatchAvailabilityRow>();
    return res.results;
  }

  private enrollmentSelectSql(): string {
    return `
      SELECT
        e.id, e.student_id, s.name AS student_name, s.admission_number,
        e.batch_id, b.name AS batch_name,
        b.course_id, c.name AS course_name,
        b.branch_id, br.name AS branch_name,
        b.academic_year_id, ay.name AS academic_year_name,
        e.start_date, e.end_date, e.status,
        a.id AS admission_id, a.status AS admission_status
      FROM enrollments e
      JOIN students s ON s.id = e.student_id
      JOIN batches b ON b.id = e.batch_id
      JOIN courses c ON c.id = b.course_id
      JOIN branches br ON br.id = b.branch_id
      JOIN academic_years ay ON ay.id = b.academic_year_id
      LEFT JOIN admissions a ON a.enrollment_id = e.id
    `;
  }

  async listEnrollments(
    filters: {
      studentId?: number;
      batchId?: number;
      status?: string;
      search?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: EnrollmentRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.batchId !== undefined) {
      conditions.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.status) {
      conditions.push('e.status = ?');
      params.push(filters.status);
    }
    if (filters.search) {
      conditions.push('(s.name LIKE ? OR s.admission_number LIKE ? OR b.name LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like);
    }

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push('e.student_id = ?');
      params.push(auth.studentId);
    } else if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return { rows: [], total: 0 };
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.batch_id = e.batch_id
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = await this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         JOIN batches b ON b.id = e.batch_id
         ${whereSql}`,
      )
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `${this.enrollmentSelectSql()}
         ${whereSql}
         ORDER BY e.start_date DESC, e.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<EnrollmentRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getEnrollmentById(enrollmentId: number): Promise<EnrollmentRow | null> {
    return this.db
      .prepare(`${this.enrollmentSelectSql()} WHERE e.id = ? LIMIT 1`)
      .bind(enrollmentId)
      .first<EnrollmentRow>();
  }

  async getEnrollmentsForStudent(studentId: number): Promise<EnrollmentRow[]> {
    const res = await this.db
      .prepare(`${this.enrollmentSelectSql()} WHERE e.student_id = ? ORDER BY e.start_date DESC, e.id DESC`)
      .bind(studentId)
      .all<EnrollmentRow>();
    return res.results;
  }

  async hasActiveEnrollmentInBatch(studentId: number, batchId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        "SELECT 1 AS ok FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active' LIMIT 1",
      )
      .bind(studentId, batchId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async createEnrollment(input: {
    studentId: number;
    batchId: number;
    startDate: string;
    actorId: number;
    note?: string | null;
    now: string;
  }): Promise<number | null> {
    const res = await this.db
      .prepare(
        `INSERT INTO enrollments (student_id, batch_id, start_date, end_date, status)
         SELECT ?, ?, ?, NULL, 'active'
         WHERE EXISTS (SELECT 1 FROM batches WHERE id = ? AND status = 'active')
           AND EXISTS (SELECT 1 FROM students WHERE id = ? AND status = 'active')
           AND (SELECT COUNT(*) FROM enrollments WHERE batch_id = ? AND status = 'active')
               < (SELECT capacity FROM batches WHERE id = ?)
           AND NOT EXISTS (
             SELECT 1 FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active'
           )
           AND NOT EXISTS (
             SELECT 1 FROM enrollments WHERE student_id = ? AND batch_id = ? AND start_date = ?
           )`,
      )
      .bind(
        input.studentId,
        input.batchId,
        input.startDate,
        input.batchId,
        input.studentId,
        input.batchId,
        input.batchId,
        input.studentId,
        input.batchId,
        input.studentId,
        input.batchId,
        input.startDate,
      )
      .run();
    if (Number(res.meta.changes ?? 0) === 0) return null;
    const enrollmentId = Number(res.meta.last_row_id);
    await this.insertAuditLog({
      actorId: input.actorId,
      entityType: 'enrollment',
      entityId: enrollmentId,
      action: 'allocated',
      reason: input.note ?? `Allocated to batch ${input.batchId}`,
      createdAt: input.now,
    });
    return enrollmentId;
  }

  async transferEnrollment(input: {
    oldEnrollmentId: number;
    studentId: number;
    oldBatchId: number;
    newBatchId: number;
    effectiveDate: string;
    reason: string;
    actorId: number;
    now: string;
  }): Promise<{ newEnrollmentId: number; transferId: number }> {
    const newRes = await this.db
      .prepare(
        `INSERT INTO enrollments (student_id, batch_id, start_date, end_date, status)
         VALUES (?, ?, ?, NULL, 'active')`,
      )
      .bind(input.studentId, input.newBatchId, input.effectiveDate)
      .run();
    const newEnrollmentId = Number(newRes.meta.last_row_id);

    try {
      await this.db.batch([
        this.db
          .prepare("UPDATE enrollments SET status = 'transferred', end_date = ? WHERE id = ?")
          .bind(input.effectiveDate, input.oldEnrollmentId),
        this.db
          .prepare(
            `INSERT INTO student_transfers (enrollment_id, new_enrollment_id, reason, transferred_at)
             VALUES (?, ?, ?, ?)`,
          )
          .bind(input.oldEnrollmentId, newEnrollmentId, input.reason, input.now),
        this.db
          .prepare(
            `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
             VALUES (?, 'enrollment', ?, 'transferred', ?, ?)`,
          )
          .bind(
            input.actorId,
            input.oldEnrollmentId,
            `Batch ${input.oldBatchId} -> ${input.newBatchId}: ${input.reason}`,
            input.now,
          ),
      ]);
    } catch (err) {
      await this.db.prepare('DELETE FROM enrollments WHERE id = ?').bind(newEnrollmentId).run();
      throw err;
    }

    const transferRow = await this.db
      .prepare('SELECT id FROM student_transfers WHERE new_enrollment_id = ? ORDER BY id DESC LIMIT 1')
      .bind(newEnrollmentId)
      .first<{ id: number }>();

    return { newEnrollmentId, transferId: transferRow?.id ?? 0 };
  }

  async getTransfersForStudent(studentId: number): Promise<StudentTransferRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           st.id,
           st.enrollment_id, e1.batch_id AS from_batch_id, b1.name AS from_batch_name,
           st.new_enrollment_id, e2.batch_id AS to_batch_id, b2.name AS to_batch_name,
           st.reason, st.transferred_at
         FROM student_transfers st
         JOIN enrollments e1 ON e1.id = st.enrollment_id
         JOIN batches b1 ON b1.id = e1.batch_id
         JOIN enrollments e2 ON e2.id = st.new_enrollment_id
         JOIN batches b2 ON b2.id = e2.batch_id
         WHERE e1.student_id = ?
         ORDER BY st.transferred_at DESC, st.id DESC`,
      )
      .bind(studentId)
      .all<StudentTransferRow>();
    return res.results;
  }

  async updateEnrollmentStatus(input: {
    enrollmentId: number;
    status: string;
    endDate: string | null;
    reason: string | null;
    actorId: number;
    now: string;
  }): Promise<void> {
    await this.db.batch([
      this.db
        .prepare('UPDATE enrollments SET status = ?, end_date = ? WHERE id = ?')
        .bind(input.status, input.endDate, input.enrollmentId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'enrollment', ?, ?, ?, ?)`,
        )
        .bind(input.actorId, input.enrollmentId, `status_${input.status}`, input.reason, input.now),
    ]);
  }

  // -------------------------------------------------------------------------
  // 8. Admission Confirmation & Overview
  // -------------------------------------------------------------------------

  async getFeePlanForAdmission(feePlanId: number): Promise<{
    id: number;
    course_id: number;
    academic_year_id: number;
    base_paise: number;
  } | null> {
    return this.db
      .prepare('SELECT id, course_id, academic_year_id, base_paise FROM fee_plans WHERE id = ? LIMIT 1')
      .bind(feePlanId)
      .first();
  }

  async hasStudentFeePlan(enrollmentId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM student_fee_plans WHERE enrollment_id = ? LIMIT 1')
      .bind(enrollmentId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async getInstituteName(): Promise<string> {
    const row = await this.db
      .prepare('SELECT name FROM institutes ORDER BY id ASC LIMIT 1')
      .first<{ name: string }>();
    return row?.name ?? 'Institute Management System';
  }

  async confirmAdmissionApprove(input: {
    admissionId: number;
    studentId: number;
    userId: number;
    enrollmentId: number;
    enquiryId: number | null;
    activateLogin: boolean;
    feePlan?: { id: number; basePaise: number } | null;
    approverId: number;
    reason: string | null;
    now: string;
  }): Promise<boolean> {
    const stmts: D1PreparedStatement[] = [
      this.db
        .prepare(
          `UPDATE admissions
           SET status = 'approved', approved_by = ?, admitted_at = ?
           WHERE id = ? AND status = 'pending'`,
        )
        .bind(input.approverId, input.now, input.admissionId),
      this.db
        .prepare(
          `UPDATE students SET status = 'active'
           WHERE id = ? AND changes() > 0`,
        )
        .bind(input.studentId),
    ];

    if (input.activateLogin) {
      stmts.push(
        this.db
          .prepare(
            `UPDATE users SET status = 'active', updated_at = ?
             WHERE id = ? AND status = 'pending'
               AND EXISTS (SELECT 1 FROM admissions WHERE id = ? AND status = 'approved' AND admitted_at = ?)`,
          )
          .bind(input.now, input.userId, input.admissionId, input.now),
      );
    }

    if (input.enquiryId !== null) {
      stmts.push(
        this.db
          .prepare(
            `UPDATE enquiries SET status = 'converted'
             WHERE id = ? AND status <> 'converted'
               AND EXISTS (SELECT 1 FROM admissions WHERE id = ? AND status = 'approved' AND admitted_at = ?)`,
          )
          .bind(input.enquiryId, input.admissionId, input.now),
      );
    }

    if (input.feePlan) {
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO student_fee_plans (enrollment_id, fee_plan_id, base_paise, status)
             SELECT ?, ?, ?, 'active'
             WHERE NOT EXISTS (SELECT 1 FROM student_fee_plans WHERE enrollment_id = ?)
               AND EXISTS (SELECT 1 FROM admissions WHERE id = ? AND status = 'approved' AND admitted_at = ?)`,
          )
          .bind(
            input.enrollmentId,
            input.feePlan.id,
            input.feePlan.basePaise,
            input.enrollmentId,
            input.admissionId,
            input.now,
          ),
      );
    }

    stmts.push(
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           SELECT ?, 'admission', ?, 'approved', ?, ?
           WHERE EXISTS (SELECT 1 FROM admissions WHERE id = ? AND status = 'approved' AND admitted_at = ?)`,
        )
        .bind(input.approverId, input.admissionId, input.reason, input.now, input.admissionId, input.now),
    );

    const results = await this.db.batch(stmts);
    return Number(results[0].meta.changes ?? 0) > 0;
  }

  async confirmAdmissionReject(input: {
    admissionId: number;
    enrollmentId: number;
    approverId: number;
    reason: string | null;
    todayDate: string;
    now: string;
  }): Promise<boolean> {
    const results = await this.db.batch([
      this.db
        .prepare(
          `UPDATE admissions
           SET status = 'rejected', approved_by = ?
           WHERE id = ? AND status = 'pending'`,
        )
        .bind(input.approverId, input.admissionId),
      this.db
        .prepare(
          `UPDATE enrollments
           SET status = 'withdrawn', end_date = ?
           WHERE id = ? AND status = 'active'
             AND EXISTS (SELECT 1 FROM admissions WHERE id = ? AND status = 'rejected')`,
        )
        .bind(input.todayDate, input.enrollmentId, input.admissionId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           SELECT ?, 'admission', ?, 'rejected', ?, ?
           WHERE EXISTS (SELECT 1 FROM admissions WHERE id = ? AND status = 'rejected')`,
        )
        .bind(input.approverId, input.admissionId, input.reason, input.now, input.admissionId),
    ]);
    return Number(results[0].meta.changes ?? 0) > 0;
  }

  async cancelAdmission(input: {
    admissionId: number;
    enrollmentId: number;
    studentId: number;
    userId: number;
    approverId: number;
    reason: string;
    todayDate: string;
    now: string;
  }): Promise<boolean> {
    const results = await this.db.batch([
      this.db
        .prepare(
          `UPDATE admissions
           SET status = 'rejected', approved_by = ?
           WHERE id = ? AND status IN ('pending', 'approved')`,
        )
        .bind(input.approverId, input.admissionId),
      this.db
        .prepare(
          `UPDATE enrollments
           SET status = 'withdrawn', end_date = ?
           WHERE id = ? AND status = 'active'`,
        )
        .bind(input.todayDate, input.enrollmentId),
      this.db
        .prepare(
          `UPDATE users
           SET status = 'inactive', updated_at = ?
           WHERE id = ? AND NOT EXISTS (
             SELECT 1 FROM enrollments WHERE student_id = ? AND status = 'active'
           )`,
        )
        .bind(input.now, input.userId, input.studentId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'admission', ?, 'cancelled', ?, ?)`,
        )
        .bind(input.approverId, input.admissionId, input.reason, input.now),
    ]);
    return Number(results[0].meta.changes ?? 0) > 0;
  }

  async getOverview(nowIso: string): Promise<AdmissionsOverviewData> {
    const [enquiryRes, followupRes, overdueRow, demoRes, studentTotalRow, userStatusRes, admissionRes, batchSummaryRow] =
      await Promise.all([
        this.db.prepare('SELECT status, COUNT(*) AS cnt FROM enquiries GROUP BY status').all<{ status: string; cnt: number }>(),
        this.db.prepare('SELECT status, COUNT(*) AS cnt FROM enquiry_followups GROUP BY status').all<{ status: string; cnt: number }>(),
        this.db
          .prepare("SELECT COUNT(*) AS cnt FROM enquiry_followups WHERE status = 'pending' AND due_at < ?")
          .bind(nowIso)
          .first<{ cnt: number }>(),
        this.db.prepare('SELECT status, COUNT(*) AS cnt FROM demo_classes GROUP BY status').all<{ status: string; cnt: number }>(),
        this.db.prepare('SELECT COUNT(*) AS cnt FROM students').first<{ cnt: number }>(),
        this.db
          .prepare(
            `SELECT u.status, COUNT(*) AS cnt
             FROM students s JOIN users u ON u.id = s.user_id
             GROUP BY u.status`,
          )
          .all<{ status: string; cnt: number }>(),
        this.db.prepare('SELECT status, COUNT(*) AS cnt FROM admissions GROUP BY status').all<{ status: string; cnt: number }>(),
        this.db
          .prepare(
            `SELECT
               COUNT(*) AS active_batches,
               COALESCE(SUM(vs.capacity), 0) AS total_capacity,
               COALESCE(SUM(vs.active_students), 0) AS active_enrollments,
               COALESCE(SUM(vs.available_seats), 0) AS available_seats
             FROM batches b
             JOIN v_enrollment_summary vs ON vs.batch_id = b.id
             WHERE b.status = 'active'`,
          )
          .first<{
            active_batches: number;
            total_capacity: number;
            active_enrollments: number;
            available_seats: number;
          }>(),
      ]);

    const enquiries: EnquiryStatusCounts = { new: 0, contacted: 0, demo: 0, converted: 0, closed: 0, total: 0 };
    for (const r of enquiryRes.results) {
      if (r.status in enquiries) enquiries[r.status as keyof Omit<EnquiryStatusCounts, 'total'>] = r.cnt;
      enquiries.total += r.cnt;
    }

    const followups = { pending: 0, overdue: overdueRow?.cnt ?? 0, completed: 0, cancelled: 0 };
    for (const r of followupRes.results) {
      if (r.status === 'pending' || r.status === 'completed' || r.status === 'cancelled') {
        followups[r.status] = r.cnt;
      }
    }

    const demos = { scheduled: 0, attended: 0, missed: 0, cancelled: 0 };
    for (const r of demoRes.results) {
      if (r.status === 'scheduled' || r.status === 'attended' || r.status === 'missed' || r.status === 'cancelled') {
        demos[r.status] = r.cnt;
      }
    }

    let pendingUserLogins = 0;
    let activeUserLogins = 0;
    for (const r of userStatusRes.results) {
      if (r.status === 'pending') pendingUserLogins = r.cnt;
      if (r.status === 'active') activeUserLogins = r.cnt;
    }

    const admissions = { pending: 0, approved: 0, rejected: 0, total: 0 };
    for (const r of admissionRes.results) {
      if (r.status === 'pending' || r.status === 'approved' || r.status === 'rejected') {
        admissions[r.status] = r.cnt;
      }
      admissions.total += r.cnt;
    }

    return {
      enquiries,
      followups,
      demos,
      registrations: {
        totalStudents: studentTotalRow?.cnt ?? 0,
        pendingUserLogins,
        activeUserLogins,
      },
      admissions,
      batches: {
        activeBatches: batchSummaryRow?.active_batches ?? 0,
        totalCapacity: batchSummaryRow?.total_capacity ?? 0,
        activeEnrollments: batchSummaryRow?.active_enrollments ?? 0,
        availableSeats: batchSummaryRow?.available_seats ?? 0,
      },
    };
  }
}
