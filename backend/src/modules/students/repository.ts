import type {
  AcademicRecordRow,
  GuardianRow,
  StudentDocumentRow,
  StudentHistoryRow,
  StudentProfileRow,
} from './types';

export class StudentsRepository {
  constructor(private readonly db: D1Database) {}

  async listStudents(filters: {
    search?: string;
    status?: string;
    loginStatus?: string;
    batchId?: number;
    academicYearId?: number;
    sortBy?: 'id' | 'name' | 'admissionNumber' | 'status';
    sortOrder?: 'asc' | 'desc';
    page: number;
    limit: number;
  }): Promise<{ rows: StudentProfileRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.status) {
      conditions.push('s.status = ?');
      params.push(filters.status);
    }
    if (filters.loginStatus) {
      conditions.push('u.status = ?');
      params.push(filters.loginStatus);
    }
    if (filters.batchId !== undefined) {
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments filter_enrollment
          WHERE filter_enrollment.student_id = s.id
            AND filter_enrollment.batch_id = ?
            AND filter_enrollment.status = 'active'
        )`,
      );
      params.push(filters.batchId);
    }
    if (filters.academicYearId !== undefined) {
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments filter_enrollment
          JOIN batches filter_batch ON filter_batch.id = filter_enrollment.batch_id
          WHERE filter_enrollment.student_id = s.id
            AND filter_batch.academic_year_id = ?
        )`,
      );
      params.push(filters.academicYearId);
    }
    if (filters.search) {
      conditions.push('(s.name LIKE ? OR s.admission_number LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like, like);
    }

    const sortColumnMap: Record<string, string> = {
      id: 's.id',
      name: 's.name',
      admissionNumber: 's.admission_number',
      status: 's.status',
    };
    const sortCol = sortColumnMap[filters.sortBy ?? 'id'] ?? 's.id';
    const sortDir = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = 'FROM students s JOIN users u ON u.id = s.user_id';
    const count = await this.db
      .prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();
    const offset = (filters.page - 1) * filters.limit;
    const result = await this.db
      .prepare(`${this.profileSelectSql()} ${whereSql} ORDER BY ${sortCol} ${sortDir}, s.id DESC LIMIT ? OFFSET ?`)
      .bind(...params, filters.limit, offset)
      .all<StudentProfileRow>();

    return { rows: result.results, total: count?.total ?? 0 };
  }

  async getStudent(studentId: number): Promise<StudentProfileRow | null> {
    return this.db
      .prepare(`${this.profileSelectSql()} WHERE s.id = ? LIMIT 1`)
      .bind(studentId)
      .first<StudentProfileRow>();
  }

  private profileSelectSql(): string {
    return `SELECT
      s.id, s.user_id, s.admission_number, s.name, s.school, s.board, s.status,
      u.full_name AS user_full_name, u.email AS user_email, u.phone AS user_phone,
      u.profile_image_url AS user_profile_image_url, u.status AS user_status,
      u.last_login_at AS user_last_login_at, u.created_at AS user_created_at,
      (SELECT g.name FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
       WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_name,
      (SELECT g.phone FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
       WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_phone,
      (SELECT g.whatsapp_opt_in FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
       WHERE sg.student_id = s.id AND sg.is_primary = 1 LIMIT 1) AS primary_guardian_whatsapp_opt_in,
      (SELECT e.id FROM enrollments e WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_enrollment_id,
      (SELECT e.batch_id FROM enrollments e WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_batch_id,
      (SELECT b.name FROM enrollments e JOIN batches b ON b.id = e.batch_id
       WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_batch_name,
      (SELECT c.name FROM enrollments e JOIN batches b ON b.id = e.batch_id JOIN courses c ON c.id = b.course_id
       WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_course_name,
      (SELECT ay.name FROM enrollments e JOIN batches b ON b.id = e.batch_id JOIN academic_years ay ON ay.id = b.academic_year_id
       WHERE e.student_id = s.id AND e.status = 'active' ORDER BY e.id DESC LIMIT 1) AS active_academic_year_name,
      (SELECT COUNT(*) FROM student_documents sd WHERE sd.student_id = s.id) AS document_count
      FROM students s JOIN users u ON u.id = s.user_id`;
  }

  async emailExists(email: string, excludeUserId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM users WHERE email = ? AND id <> ? LIMIT 1')
      .bind(email, excludeUserId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async updateProfile(
    studentId: number,
    userId: number,
    studentFields: Record<string, string | null>,
    userFields: Record<string, string | null>,
    audit: { actorId: number; reason: string | null; createdAt: string },
  ): Promise<void> {
    const statements: D1PreparedStatement[] = [];
    this.addUpdateStatement(statements, 'students', studentFields, studentId);
    this.addUpdateStatement(statements, 'users', userFields, userId);
    statements.push(this.auditStatement(studentId, 'profile_updated', audit));
    await this.db.batch(statements);
  }

  async updateStudentStatus(
    studentId: number,
    status: string,
    audit: { actorId: number; reason: string | null; createdAt: string },
  ): Promise<void> {
    await this.db.batch([
      this.db.prepare('UPDATE students SET status = ? WHERE id = ?').bind(status, studentId),
      this.auditStatement(studentId, 'status_updated', audit),
    ]);
  }

  async updateLoginStatus(
    userId: number,
    studentId: number,
    status: string,
    audit: { actorId: number; reason: string | null; createdAt: string },
  ): Promise<void> {
    await this.db.batch([
      this.db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').bind(status, audit.createdAt, userId),
      this.auditStatement(studentId, 'login_status_updated', audit),
    ]);
  }

  async listGuardians(studentId: number): Promise<GuardianRow[]> {
    const result = await this.db
      .prepare(
        `SELECT g.id, g.name, g.email, g.phone, g.verified_at, g.whatsapp_opt_in,
                sg.relationship, sg.is_primary
         FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
         WHERE sg.student_id = ? ORDER BY sg.is_primary DESC, g.id`,
      )
      .bind(studentId)
      .all<GuardianRow>();
    return result.results;
  }

  async getGuardian(studentId: number, guardianId: number): Promise<GuardianRow | null> {
    return this.db
      .prepare(
        `SELECT g.id, g.name, g.email, g.phone, g.verified_at, g.whatsapp_opt_in,
                sg.relationship, sg.is_primary
         FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
         WHERE sg.student_id = ? AND sg.guardian_id = ? LIMIT 1`,
      )
      .bind(studentId, guardianId)
      .first<GuardianRow>();
  }

  async addGuardian(input: {
    studentId: number;
    name: string;
    email: string | null;
    phone: string | null;
    verifiedAt: string | null;
    whatsappOptIn: boolean;
    relationship: string;
    isPrimary: boolean;
  }): Promise<void> {
    const inserted = await this.db
      .prepare('INSERT INTO guardians (name, email, phone, verified_at, whatsapp_opt_in) VALUES (?, ?, ?, ?, ?)')
      .bind(input.name, input.email, input.phone, input.verifiedAt, input.whatsappOptIn ? 1 : 0)
      .run();
    const guardianId = Number(inserted.meta.last_row_id);
    try {
      const statements: D1PreparedStatement[] = [];
      if (input.isPrimary) {
        statements.push(
          this.db.prepare('UPDATE student_guardians SET is_primary = 0 WHERE student_id = ? AND is_primary = 1')
            .bind(input.studentId),
        );
      }
      statements.push(
        this.db.prepare(
          'INSERT INTO student_guardians (student_id, guardian_id, relationship, is_primary) VALUES (?, ?, ?, ?)',
        ).bind(input.studentId, guardianId, input.relationship, input.isPrimary ? 1 : 0),
      );
      await this.db.batch(statements);
    } catch (error) {
      await this.db.prepare('DELETE FROM guardians WHERE id = ?').bind(guardianId).run();
      throw error;
    }
  }

  async updateGuardian(
    studentId: number,
    guardianId: number,
    guardianFields: Record<string, string | number | null>,
    relationship?: string,
    isPrimary?: boolean,
  ): Promise<void> {
    const statements: D1PreparedStatement[] = [];
    this.addUpdateStatement(statements, 'guardians', guardianFields, guardianId);
    if (isPrimary === true) {
      statements.push(
        this.db.prepare(
          'UPDATE student_guardians SET is_primary = 0 WHERE student_id = ? AND guardian_id <> ? AND is_primary = 1',
        ).bind(studentId, guardianId),
      );
      statements.push(
        this.db.prepare('UPDATE student_guardians SET is_primary = 1 WHERE student_id = ? AND guardian_id = ?')
          .bind(studentId, guardianId),
      );
    } else if (isPrimary === false) {
      statements.push(
        this.db.prepare('UPDATE student_guardians SET is_primary = 0 WHERE student_id = ? AND guardian_id = ?')
          .bind(studentId, guardianId),
      );
    }
    if (relationship !== undefined) {
      statements.push(
        this.db.prepare('UPDATE student_guardians SET relationship = ? WHERE student_id = ? AND guardian_id = ?')
          .bind(relationship, studentId, guardianId),
      );
    }
    await this.db.batch(statements);
  }

  async listDocuments(studentId: number): Promise<StudentDocumentRow[]> {
    const result = await this.db
      .prepare(
        'SELECT id, student_id, document_type, object_key, uploaded_at FROM student_documents WHERE student_id = ? ORDER BY uploaded_at DESC, id DESC',
      )
      .bind(studentId)
      .all<StudentDocumentRow>();
    return result.results;
  }

  async addDocument(studentId: number, documentType: string, objectKey: string, uploadedAt: string, actorId: number): Promise<number> {
    const result = await this.db.batch([
      this.db
        .prepare('INSERT INTO student_documents (student_id, document_type, object_key, uploaded_at) VALUES (?, ?, ?, ?)')
        .bind(studentId, documentType, objectKey, uploadedAt),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, 'student', ?, 'document_added', ?, ?)`,
      ).bind(actorId, studentId, documentType, uploadedAt),
    ]);
    return Number(result[0].meta.last_row_id);
  }

  async getDocument(documentId: number): Promise<StudentDocumentRow | null> {
    return this.db
      .prepare('SELECT id, student_id, document_type, object_key, uploaded_at FROM student_documents WHERE id = ? LIMIT 1')
      .bind(documentId)
      .first<StudentDocumentRow>();
  }

  async deleteDocument(
    document: StudentDocumentRow,
    audit: { actorId: number; reason: string | null; createdAt: string },
  ): Promise<void> {
    await this.db.batch([
      this.db.prepare('DELETE FROM student_documents WHERE id = ?').bind(document.id),
      this.auditStatement(document.student_id, 'document_deleted', audit),
    ]);
  }

  async listAcademicRecords(studentId: number): Promise<AcademicRecordRow[]> {
    const result = await this.db
      .prepare(
        `SELECT e.id AS enrollment_id, b.id AS batch_id, b.name AS batch_name,
                c.id AS course_id, c.name AS course_name, br.id AS branch_id, br.name AS branch_name,
                ay.id AS academic_year_id, ay.name AS academic_year_name,
                e.start_date, e.end_date, e.status
         FROM enrollments e
         JOIN batches b ON b.id = e.batch_id
         JOIN courses c ON c.id = b.course_id
         JOIN branches br ON br.id = b.branch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         WHERE e.student_id = ?
         ORDER BY e.start_date DESC, e.id DESC`,
      )
      .bind(studentId)
      .all<AcademicRecordRow>();
    return result.results;
  }

  async listHistory(input: {
    studentId: number;
    fromDate?: string;
    toDate?: string;
    page: number;
    limit: number;
  }): Promise<{ rows: StudentHistoryRow[]; total: number }> {
    const conditions: string[] = ['history.student_id = ?'];
    const params: unknown[] = [input.studentId];
    if (input.fromDate) {
      conditions.push('substr(history.occurred_at, 1, 10) >= ?');
      params.push(input.fromDate);
    }
    if (input.toDate) {
      conditions.push('substr(history.occurred_at, 1, 10) <= ?');
      params.push(input.toDate);
    }
    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const fromSql = `FROM (
      SELECT al.entity_id AS student_id, 'audit' AS event_type, al.id AS event_id,
             al.action AS description, al.reason, al.created_at AS occurred_at, u.full_name AS actor_name
      FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id
      WHERE al.entity_type = 'student'
      UNION ALL
      SELECT e.student_id, 'enrollment' AS event_type, e.id AS event_id,
             'enrollment_' || e.status AS description, NULL AS reason, e.start_date AS occurred_at, NULL AS actor_name
      FROM enrollments e
      UNION ALL
      SELECT a.student_id, 'admission' AS event_type, a.id AS event_id,
             'admission_' || a.status AS description, NULL AS reason, a.admitted_at AS occurred_at, u.full_name AS actor_name
      FROM admissions a LEFT JOIN users u ON u.id = a.approved_by
      UNION ALL
      SELECT old_enrollment.student_id, 'transfer' AS event_type, transfer.id AS event_id,
             'student_transferred' AS description, transfer.reason, transfer.transferred_at AS occurred_at, NULL AS actor_name
      FROM student_transfers transfer
      JOIN enrollments old_enrollment ON old_enrollment.id = transfer.enrollment_id
    ) history`;
    const count = await this.db
      .prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();
    const offset = (input.page - 1) * input.limit;
    const result = await this.db
      .prepare(
        `SELECT history.event_type, history.event_id, history.description, history.reason,
                history.occurred_at, history.actor_name ${fromSql} ${whereSql}
         ORDER BY history.occurred_at DESC, history.event_id DESC LIMIT ? OFFSET ?`,
      )
      .bind(...params, input.limit, offset)
      .all<StudentHistoryRow>();
    return { rows: result.results, total: count?.total ?? 0 };
  }

  async getBatchSeatInfo(batchId: number): Promise<{
    id: number;
    name: string;
    status: string;
    capacity: number;
    active_students: number;
    available_seats: number;
  } | null> {
    return this.db
      .prepare(
        `SELECT b.id, b.name, b.status, vs.capacity, vs.active_students, vs.available_seats
         FROM batches b JOIN v_enrollment_summary vs ON vs.batch_id = b.id
         WHERE b.id = ? LIMIT 1`,
      )
      .bind(batchId)
      .first();
  }

  async getEnrollmentForStudent(studentId: number, enrollmentId: number): Promise<{
    id: number;
    student_id: number;
    batch_id: number;
    start_date: string;
    end_date: string | null;
    status: string;
  } | null> {
    return this.db
      .prepare('SELECT id, student_id, batch_id, start_date, end_date, status FROM enrollments WHERE id = ? AND student_id = ? LIMIT 1')
      .bind(enrollmentId, studentId)
      .first();
  }

  async hasActiveEnrollmentInBatch(studentId: number, batchId: number): Promise<boolean> {
    const row = await this.db
      .prepare("SELECT 1 AS ok FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active' LIMIT 1")
      .bind(studentId, batchId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async assignBatchAtomic(input: {
    studentId: number;
    batchId: number;
    startDate: string;
    audit: { actorId: number; reason: string | null; createdAt: string };
  }): Promise<number | null> {
    const inserted = await this.db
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
    if (Number(inserted.meta.changes ?? 0) === 0) return null;
    const enrollmentId = Number(inserted.meta.last_row_id);
    await this.insertAudit(input.studentId, 'batch_assigned', {
      actorId: input.audit.actorId,
      reason: input.audit.reason ?? `Assigned to batch ${input.batchId}`,
      createdAt: input.audit.createdAt,
    });
    return enrollmentId;
  }

  async transferBatchAtomic(input: {
    studentId: number;
    oldEnrollmentId: number;
    oldBatchId: number;
    newBatchId: number;
    effectiveDate: string;
    reason: string;
    actorId: number;
    now: string;
  }): Promise<number | null> {
    const newRes = await this.db
      .prepare(
        `INSERT INTO enrollments (student_id, batch_id, start_date, end_date, status)
         SELECT ?, ?, ?, NULL, 'active'
         WHERE EXISTS (SELECT 1 FROM batches WHERE id = ? AND status = 'active')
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
        input.newBatchId,
        input.effectiveDate,
        input.newBatchId,
        input.newBatchId,
        input.newBatchId,
        input.studentId,
        input.newBatchId,
        input.studentId,
        input.newBatchId,
        input.effectiveDate,
      )
      .run();
    if (Number(newRes.meta.changes ?? 0) === 0) return null;
    const newEnrollmentId = Number(newRes.meta.last_row_id);
    try {
      await this.db.batch([
        this.db
          .prepare("UPDATE enrollments SET status = 'transferred', end_date = ? WHERE id = ? AND status = 'active'")
          .bind(input.effectiveDate, input.oldEnrollmentId),
        this.db
          .prepare(
            'INSERT INTO student_transfers (enrollment_id, new_enrollment_id, reason, transferred_at) VALUES (?, ?, ?, ?)',
          )
          .bind(input.oldEnrollmentId, newEnrollmentId, input.reason, input.now),
        this.auditStatement(input.studentId, 'batch_transferred', {
          actorId: input.actorId,
          reason: `Batch ${input.oldBatchId} -> ${input.newBatchId}: ${input.reason}`,
          createdAt: input.now,
        }),
      ]);
      return newEnrollmentId;
    } catch (error) {
      await this.db.prepare('DELETE FROM enrollments WHERE id = ?').bind(newEnrollmentId).run();
      throw error;
    }
  }

  async withdrawStudent(input: {
    studentId: number;
    userId: number;
    endDate: string;
    deactivateLogin: boolean;
    audit: { actorId: number; reason: string; createdAt: string };
  }): Promise<void> {
    const statements: D1PreparedStatement[] = [
      this.db.prepare("UPDATE students SET status = 'inactive' WHERE id = ?").bind(input.studentId),
      this.db
        .prepare(
          `UPDATE enrollments SET status = 'withdrawn', end_date = ?
           WHERE student_id = ? AND status = 'active' AND start_date <= ?`,
        )
        .bind(input.endDate, input.studentId, input.endDate),
      this.db
        .prepare(
          `UPDATE enrollments SET status = 'withdrawn', end_date = start_date
           WHERE student_id = ? AND status = 'active' AND start_date > ?`,
        )
        .bind(input.studentId, input.endDate),
    ];
    if (input.deactivateLogin) {
      statements.push(
        this.db
          .prepare("UPDATE users SET status = 'inactive', updated_at = ? WHERE id = ?")
          .bind(input.audit.createdAt, input.userId),
      );
    }
    statements.push(this.auditStatement(input.studentId, 'student_withdrawn', input.audit));
    await this.db.batch(statements);
  }

  async insertAudit(studentId: number, action: string, audit: {
    actorId: number;
    reason: string | null;
    createdAt: string;
  }): Promise<void> {
    await this.db.batch([this.auditStatement(studentId, action, audit)]);
  }

  private auditStatement(
    studentId: number,
    action: string,
    audit: { actorId: number; reason: string | null; createdAt: string },
  ): D1PreparedStatement {
    return this.db
      .prepare(
        'INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .bind(audit.actorId, 'student', studentId, action, audit.reason, audit.createdAt);
  }

  private addUpdateStatement(
    statements: D1PreparedStatement[],
    table: 'students' | 'users' | 'guardians',
    fields: Record<string, string | number | null>,
    id: number,
  ): void {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((key) => `${key} = ?`).join(', ');
    statements.push(
      this.db.prepare(`UPDATE ${table} SET ${setSql} WHERE id = ?`).bind(...keys.map((key) => fields[key]), id),
    );
  }
}
