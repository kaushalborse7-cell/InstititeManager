import type { AuthContext } from '../../core';
import type {
  DoubtReplyRow,
  DoubtRow,
  HomeworkRow,
  HomeworkSubmissionRow,
  StudyMaterialRow,
  SyllabusChapterRow,
  SyllabusTopicRow,
  SyllabusTopicStatus,
} from './types';

export class LearningRepository {
  constructor(private readonly db: D1Database) {}

  // -------------------------------------------------------------------------
  // Ownership & Lookup Helpers
  // -------------------------------------------------------------------------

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

  async isTeacherAssignedToBatchSubject(teacherId: number, batchSubjectId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `SELECT 1 AS ok FROM teacher_assignments WHERE teacher_id = ? AND batch_subject_id = ? LIMIT 1`,
      )
      .bind(teacherId, batchSubjectId)
      .first<{ ok: number }>();
    return Boolean(row);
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

  async getStudentActiveEnrollments(studentId: number): Promise<Array<{ id: number; batch_id: number }>> {
    const res = await this.db
      .prepare(`SELECT id, batch_id FROM enrollments WHERE student_id = ? AND status = 'active'`)
      .bind(studentId)
      .all<{ id: number; batch_id: number }>();
    return res.results;
  }

  async getStudentEnrollmentForBatch(
    studentId: number,
    batchId: number,
  ): Promise<{ id: number; batch_id: number } | null> {
    return this.db
      .prepare(
        `SELECT id, batch_id FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active' LIMIT 1`,
      )
      .bind(studentId, batchId)
      .first();
  }

  async getBatchSubjectInfo(batchSubjectId: number): Promise<{
    id: number;
    batch_id: number;
    subject_id: number;
  } | null> {
    return this.db
      .prepare(`SELECT id, batch_id, subject_id FROM batch_subjects WHERE id = ? LIMIT 1`)
      .bind(batchSubjectId)
      .first();
  }

  async subjectExists(subjectId: number): Promise<boolean> {
    const row = await this.db
      .prepare(`SELECT 1 AS ok FROM subjects WHERE id = ? LIMIT 1`)
      .bind(subjectId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  // -------------------------------------------------------------------------
  // 1. Study Materials
  // -------------------------------------------------------------------------

  async listMaterials(
    filters: {
      courseId?: number;
      subjectId?: number;
      chapterId?: number;
      topicId?: number;
      batchId?: number;
      materialType?: string;
      status?: string;
      search?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: StudyMaterialRow[]; total: number }> {
    const conditions: string[] = ['sm.deleted_at IS NULL'];
    const params: unknown[] = [];

    if (filters.courseId !== undefined) {
      conditions.push('sm.course_id = ?');
      params.push(filters.courseId);
    }
    if (filters.subjectId !== undefined) {
      conditions.push('sm.subject_id = ?');
      params.push(filters.subjectId);
    }
    if (filters.chapterId !== undefined) {
      conditions.push('sm.chapter_id = ?');
      params.push(filters.chapterId);
    }
    if (filters.topicId !== undefined) {
      conditions.push('sm.topic_id = ?');
      params.push(filters.topicId);
    }
    if (filters.materialType) {
      conditions.push('sm.material_type = ?');
      params.push(filters.materialType);
    }
    if (filters.batchId !== undefined) {
      conditions.push(
        `EXISTS (SELECT 1 FROM material_batches mb WHERE mb.material_id = sm.id AND mb.batch_id = ?)`,
      );
      params.push(filters.batchId);
    }
    if (filters.search) {
      conditions.push(`(sm.title LIKE ? OR COALESCE(sm.description, '') LIKE ?)`);
      const q = `%${filters.search}%`;
      params.push(q, q);
    }

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push(`sm.status = 'published'`);
      conditions.push(
        `EXISTS (
          SELECT 1 FROM material_batches mb
          JOIN enrollments e ON e.batch_id = mb.batch_id
          WHERE mb.material_id = sm.id AND e.student_id = ? AND e.status = 'active'
        )`,
      );
      params.push(auth.studentId);
    } else {
      if (filters.status) {
        conditions.push('sm.status = ?');
        params.push(filters.status);
      }
      if (auth.role === 'TEACHER') {
        if (!auth.teacherId) return { rows: [], total: 0 };
        conditions.push(
          `EXISTS (
            SELECT 1 FROM teacher_assignments ta
            JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
            WHERE ta.teacher_id = ? AND bs.subject_id = sm.subject_id
          )`,
        );
        params.push(auth.teacherId);
      }
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const baseFrom = `
      FROM study_materials sm
      JOIN subjects sub ON sub.id = sm.subject_id
      JOIN teachers t ON t.id = sm.teacher_id
      JOIN users u ON u.id = t.user_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           sm.id, sm.subject_id, sub.name AS subject_name, sub.code AS subject_code,
           sm.teacher_id, u.full_name AS teacher_name,
           sm.course_id, sm.chapter_id, sm.topic_id, sm.material_type,
           sm.title, sm.description, sm.object_key, sm.external_url,
           sm.file_url, sm.mime_type, sm.file_size_bytes,
           sm.status, sm.published_at, sm.deleted_at, sm.created_at, sm.updated_at
         ${baseFrom}
         ${whereSql}
         ORDER BY COALESCE(sm.published_at, sm.created_at, '') DESC, sm.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<StudyMaterialRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getMaterialById(materialId: number): Promise<StudyMaterialRow | null> {
    return this.db
      .prepare(
        `SELECT
           sm.id, sm.subject_id, sub.name AS subject_name, sub.code AS subject_code,
           sm.teacher_id, u.full_name AS teacher_name,
           sm.course_id, sm.chapter_id, sm.topic_id, sm.material_type,
           sm.title, sm.description, sm.object_key, sm.external_url,
           sm.file_url, sm.mime_type, sm.file_size_bytes,
           sm.status, sm.published_at, sm.deleted_at, sm.created_at, sm.updated_at
         FROM study_materials sm
         JOIN subjects sub ON sub.id = sm.subject_id
         JOIN teachers t ON t.id = sm.teacher_id
         JOIN users u ON u.id = t.user_id
         WHERE sm.id = ? AND sm.deleted_at IS NULL
         LIMIT 1`,
      )
      .bind(materialId)
      .first<StudyMaterialRow>();
  }

  async getMaterialBatchIds(materialId: number): Promise<number[]> {
    const res = await this.db
      .prepare('SELECT batch_id FROM material_batches WHERE material_id = ?')
      .bind(materialId)
      .all<{ batch_id: number }>();
    return res.results.map((r) => r.batch_id);
  }

  async createMaterial(input: {
    subjectId: number;
    teacherId: number;
    courseId: number | null;
    chapterId: number | null;
    topicId: number | null;
    materialType: string;
    title: string;
    description: string | null;
    objectKey: string | null;
    externalUrl: string | null;
    fileUrl: string | null;
    mimeType: string | null;
    fileSizeBytes: number | null;
    status: 'draft' | 'published';
    publishedAt: string | null;
    nowIso: string;
    batchIds?: number[];
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO study_materials (
           subject_id, teacher_id, course_id, chapter_id, topic_id,
           material_type, title, description, object_key, external_url,
           file_url, mime_type, file_size_bytes, status, published_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.subjectId,
        input.teacherId,
        input.courseId,
        input.chapterId,
        input.topicId,
        input.materialType,
        input.title,
        input.description,
        input.objectKey,
        input.externalUrl,
        input.fileUrl,
        input.mimeType,
        input.fileSizeBytes,
        input.status,
        input.publishedAt,
        input.nowIso,
        input.nowIso,
      )
      .run();

    const materialId = Number(res.meta.last_row_id);
    if (input.batchIds && input.batchIds.length > 0) {
      const stmts = input.batchIds.map((batchId) =>
        this.db
          .prepare('INSERT OR IGNORE INTO material_batches (material_id, batch_id) VALUES (?, ?)')
          .bind(materialId, batchId),
      );
      await this.db.batch(stmts);
    }
    return materialId;
  }

  async updateMaterial(
    materialId: number,
    fields: Record<string, unknown>,
    batchIds?: number[],
  ): Promise<void> {
    const keys = Object.keys(fields);
    const stmts: D1PreparedStatement[] = [];

    if (keys.length > 0) {
      const setSql = keys.map((k) => `${k} = ?`).join(', ');
      stmts.push(
        this.db
          .prepare(`UPDATE study_materials SET ${setSql} WHERE id = ?`)
          .bind(...keys.map((k) => fields[k]), materialId),
      );
    }

    if (batchIds !== undefined) {
      stmts.push(this.db.prepare('DELETE FROM material_batches WHERE material_id = ?').bind(materialId));
      for (const batchId of batchIds) {
        stmts.push(
          this.db
            .prepare('INSERT OR IGNORE INTO material_batches (material_id, batch_id) VALUES (?, ?)')
            .bind(materialId, batchId),
        );
      }
    }

    if (stmts.length > 0) {
      await this.db.batch(stmts);
    }
  }

  async softDeleteMaterial(materialId: number, deletedAt: string): Promise<void> {
    await this.db
      .prepare('UPDATE study_materials SET deleted_at = ?, updated_at = ? WHERE id = ?')
      .bind(deletedAt, deletedAt, materialId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 2. Homework & Assignments
  // -------------------------------------------------------------------------

  async listAssignments(
    filters: {
      batchId?: number;
      subjectId?: number;
      chapterId?: number;
      topicId?: number;
      status?: string;
      search?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
    nowIso: string,
  ): Promise<{ rows: HomeworkRow[]; total: number }> {
    const conditions: string[] = ['h.deleted_at IS NULL'];
    const params: unknown[] = [];

    if (filters.batchId !== undefined) {
      conditions.push('bs.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.subjectId !== undefined) {
      conditions.push('bs.subject_id = ?');
      params.push(filters.subjectId);
    }
    if (filters.chapterId !== undefined) {
      conditions.push('h.chapter_id = ?');
      params.push(filters.chapterId);
    }
    if (filters.topicId !== undefined) {
      conditions.push('h.topic_id = ?');
      params.push(filters.topicId);
    }
    if (filters.search) {
      conditions.push(`(h.title LIKE ? OR COALESCE(h.instructions, '') LIKE ?)`);
      const q = `%${filters.search}%`;
      params.push(q, q);
    }

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push('h.is_archived = 0');
      conditions.push(`h.status IN ('published', 'closed')`);
      conditions.push(`(h.publish_at IS NULL OR h.publish_at <= ?)`);
      params.push(nowIso);
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.batch_id = bs.batch_id AND e.student_id = ? AND e.status = 'active'
        )`,
      );
      params.push(auth.studentId);
    } else {
      if (filters.status === 'archived') {
        conditions.push('h.is_archived = 1');
      } else if (filters.status === 'scheduled') {
        conditions.push(`h.is_archived = 0 AND h.status = 'published' AND h.publish_at > ?`);
        params.push(nowIso);
      } else if (filters.status === 'published') {
        conditions.push(`h.is_archived = 0 AND h.status = 'published' AND (h.publish_at IS NULL OR h.publish_at <= ?)`);
        params.push(nowIso);
      } else if (filters.status) {
        conditions.push('h.is_archived = 0 AND h.status = ?');
        params.push(filters.status);
      }

      if (auth.role === 'TEACHER') {
        if (!auth.teacherId) return { rows: [], total: 0 };
        conditions.push(
          `EXISTS (
            SELECT 1 FROM teacher_assignments ta
            WHERE ta.teacher_id = ? AND ta.batch_subject_id = h.batch_subject_id
          )`,
        );
        params.push(auth.teacherId);
      }
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const baseFrom = `
      FROM homework h
      JOIN batch_subjects bs ON bs.id = h.batch_subject_id
      JOIN batches b ON b.id = bs.batch_id
      JOIN subjects sub ON sub.id = bs.subject_id
      JOIN teachers t ON t.id = h.teacher_id
      JOIN users u ON u.id = t.user_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           h.id, h.batch_subject_id, bs.batch_id, b.name AS batch_name,
           bs.subject_id, sub.name AS subject_name, sub.code AS subject_code,
           h.teacher_id, u.full_name AS teacher_name,
           h.chapter_id, h.topic_id, h.title, h.instructions,
           h.object_key, h.attachments_json, h.published_at, h.publish_at,
           h.due_at, h.max_marks, h.is_ungraded, h.allow_late_submission,
           h.is_archived, h.status, h.deleted_at, h.created_at, h.updated_at
         ${baseFrom}
         ${whereSql}
         ORDER BY h.due_at ASC, h.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<HomeworkRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getAssignmentById(assignmentId: number): Promise<HomeworkRow | null> {
    return this.db
      .prepare(
        `SELECT
           h.id, h.batch_subject_id, bs.batch_id, b.name AS batch_name,
           bs.subject_id, sub.name AS subject_name, sub.code AS subject_code,
           h.teacher_id, u.full_name AS teacher_name,
           h.chapter_id, h.topic_id, h.title, h.instructions,
           h.object_key, h.attachments_json, h.published_at, h.publish_at,
           h.due_at, h.max_marks, h.is_ungraded, h.allow_late_submission,
           h.is_archived, h.status, h.deleted_at, h.created_at, h.updated_at
         FROM homework h
         JOIN batch_subjects bs ON bs.id = h.batch_subject_id
         JOIN batches b ON b.id = bs.batch_id
         JOIN subjects sub ON sub.id = bs.subject_id
         JOIN teachers t ON t.id = h.teacher_id
         JOIN users u ON u.id = t.user_id
         WHERE h.id = ? AND h.deleted_at IS NULL
         LIMIT 1`,
      )
      .bind(assignmentId)
      .first<HomeworkRow>();
  }

  async createAssignment(input: {
    batchSubjectId: number;
    teacherId: number;
    chapterId: number | null;
    topicId: number | null;
    title: string;
    instructions: string | null;
    objectKey: string | null;
    attachmentsJson: string | null;
    dueAt: string;
    maxMarks: number;
    isUngraded: number;
    allowLateSubmission: number;
    publishAt: string | null;
    publishedAt: string | null;
    status: 'draft' | 'published';
    nowIso: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO homework (
           batch_subject_id, teacher_id, chapter_id, topic_id, title, instructions,
           object_key, attachments_json, published_at, publish_at, due_at, max_marks,
           is_ungraded, allow_late_submission, is_archived, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      )
      .bind(
        input.batchSubjectId,
        input.teacherId,
        input.chapterId,
        input.topicId,
        input.title,
        input.instructions,
        input.objectKey,
        input.attachmentsJson,
        input.publishedAt,
        input.publishAt,
        input.dueAt,
        input.maxMarks,
        input.isUngraded,
        input.allowLateSubmission,
        input.status,
        input.nowIso,
        input.nowIso,
      )
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateAssignment(assignmentId: number, fields: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE homework SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), assignmentId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 3. Student Submissions
  // -------------------------------------------------------------------------

  async listSubmissionsForAssignment(
    assignmentId: number,
    filters: { status?: string; page: number; limit: number },
  ): Promise<{
    rows: HomeworkSubmissionRow[];
    total: number;
    summary: { submitted: number; reviewed: number; returned: number; late: number };
  }> {
    const conditions: string[] = ['hs.homework_id = ?'];
    const params: unknown[] = [assignmentId];

    if (filters.status === 'late') {
      conditions.push('hs.is_late = 1');
    } else if (filters.status) {
      conditions.push('hs.status = ?');
      params.push(filters.status);
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const baseFrom = `
      FROM homework_submissions hs
      JOIN enrollments e ON e.id = hs.enrollment_id
      JOIN students st ON st.id = e.student_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const summaryRow = await this.db
      .prepare(
        `SELECT
           COALESCE(SUM(status = 'submitted'), 0) AS submitted,
           COALESCE(SUM(status = 'reviewed'), 0) AS reviewed,
           COALESCE(SUM(status = 'returned'), 0) AS returned,
           COALESCE(SUM(is_late = 1), 0) AS late
         FROM homework_submissions
         WHERE homework_id = ?`,
      )
      .bind(assignmentId)
      .first<{ submitted: number; reviewed: number; returned: number; late: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           hs.id, hs.homework_id, hs.enrollment_id, st.id AS student_id,
           st.name AS student_name, st.admission_number, e.batch_id,
           hs.attempt, hs.submitted_at, hs.object_key, hs.file_url,
           hs.mime_type, hs.file_size_bytes, hs.answer_text,
           hs.status, hs.is_late, hs.marks, hs.feedback, hs.graded_by, hs.graded_at
         ${baseFrom}
         ${whereSql}
         ORDER BY hs.submitted_at DESC, hs.attempt DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<HomeworkSubmissionRow>();

    return {
      rows: rowsRes.results,
      total: countRow?.total ?? 0,
      summary: summaryRow ?? { submitted: 0, reviewed: 0, returned: 0, late: 0 },
    };
  }

  async getLatestSubmissionForEnrollment(
    assignmentId: number,
    enrollmentId: number,
  ): Promise<HomeworkSubmissionRow | null> {
    return this.db
      .prepare(
        `SELECT
           hs.id, hs.homework_id, hs.enrollment_id, st.id AS student_id,
           st.name AS student_name, st.admission_number, e.batch_id,
           hs.attempt, hs.submitted_at, hs.object_key, hs.file_url,
           hs.mime_type, hs.file_size_bytes, hs.answer_text,
           hs.status, hs.is_late, hs.marks, hs.feedback, hs.graded_by, hs.graded_at
         FROM homework_submissions hs
         JOIN enrollments e ON e.id = hs.enrollment_id
         JOIN students st ON st.id = e.student_id
         WHERE hs.homework_id = ? AND hs.enrollment_id = ?
         ORDER BY hs.attempt DESC
         LIMIT 1`,
      )
      .bind(assignmentId, enrollmentId)
      .first<HomeworkSubmissionRow>();
  }

  async getSubmissionById(submissionId: number): Promise<HomeworkSubmissionRow | null> {
    return this.db
      .prepare(
        `SELECT
           hs.id, hs.homework_id, hs.enrollment_id, st.id AS student_id,
           st.name AS student_name, st.admission_number, e.batch_id,
           hs.attempt, hs.submitted_at, hs.object_key, hs.file_url,
           hs.mime_type, hs.file_size_bytes, hs.answer_text,
           hs.status, hs.is_late, hs.marks, hs.feedback, hs.graded_by, hs.graded_at
         FROM homework_submissions hs
         JOIN enrollments e ON e.id = hs.enrollment_id
         JOIN students st ON st.id = e.student_id
         WHERE hs.id = ?
         LIMIT 1`,
      )
      .bind(submissionId)
      .first<HomeworkSubmissionRow>();
  }

  async createSubmission(input: {
    homeworkId: number;
    enrollmentId: number;
    attempt: number;
    submittedAt: string;
    objectKey: string | null;
    fileUrl: string | null;
    mimeType: string | null;
    fileSizeBytes: number | null;
    answerText: string | null;
    isLate: number;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO homework_submissions (
           homework_id, enrollment_id, attempt, submitted_at,
           object_key, file_url, mime_type, file_size_bytes,
           answer_text, status, is_late
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`,
      )
      .bind(
        input.homeworkId,
        input.enrollmentId,
        input.attempt,
        input.submittedAt,
        input.objectKey,
        input.fileUrl,
        input.mimeType,
        input.fileSizeBytes,
        input.answerText,
        input.isLate,
      )
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateSubmissionContent(
    submissionId: number,
    input: {
      submittedAt: string;
      objectKey: string | null;
      fileUrl: string | null;
      mimeType: string | null;
      fileSizeBytes: number | null;
      answerText: string | null;
      isLate: number;
    },
  ): Promise<void> {
    await this.db
      .prepare(
        `UPDATE homework_submissions
         SET submitted_at = ?, object_key = ?, file_url = ?, mime_type = ?,
             file_size_bytes = ?, answer_text = ?, is_late = ?
         WHERE id = ?`,
      )
      .bind(
        input.submittedAt,
        input.objectKey,
        input.fileUrl,
        input.mimeType,
        input.fileSizeBytes,
        input.answerText,
        input.isLate,
        submissionId,
      )
      .run();
  }

  async returnSubmission(submissionId: number, feedback: string, gradedBy: number, gradedAt: string): Promise<void> {
    await this.db
      .prepare(
        `UPDATE homework_submissions
         SET status = 'returned', feedback = ?, graded_by = ?, graded_at = ?
         WHERE id = ?`,
      )
      .bind(feedback, gradedBy, gradedAt, submissionId)
      .run();
  }

  async gradeSubmission(
    submissionId: number,
    marks: number | null,
    feedback: string | null,
    gradedBy: number,
    gradedAt: string,
  ): Promise<void> {
    await this.db
      .prepare(
        `UPDATE homework_submissions
         SET status = 'reviewed', marks = ?, feedback = COALESCE(?, feedback), graded_by = ?, graded_at = ?
         WHERE id = ?`,
      )
      .bind(marks, feedback, gradedBy, gradedAt, submissionId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 4. Doubt Management
  // -------------------------------------------------------------------------

  async listDoubts(
    filters: {
      batchId?: number;
      subjectId?: number;
      studentId?: number;
      status?: 'open' | 'resolved' | 'reopened';
      search?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: DoubtRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.batchId !== undefined) {
      conditions.push('bs.batch_id = ?');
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
    if (filters.status === 'resolved') {
      conditions.push(`d.status = 'resolved'`);
    } else if (filters.status === 'reopened') {
      conditions.push(`d.status = 'open' AND d.is_reopened = 1`);
    } else if (filters.status === 'open') {
      conditions.push(`d.status = 'open' AND d.is_reopened = 0`);
    }
    if (filters.search) {
      conditions.push('d.question LIKE ?');
      params.push(`%${filters.search}%`);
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
          WHERE ta.teacher_id = ? AND ta.batch_subject_id = d.batch_subject_id
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM doubts d
      JOIN enrollments e ON e.id = d.enrollment_id
      JOIN students st ON st.id = e.student_id
      JOIN batch_subjects bs ON bs.id = d.batch_subject_id
      JOIN batches b ON b.id = bs.batch_id
      JOIN subjects sub ON sub.id = bs.subject_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           d.id, d.enrollment_id, st.id AS student_id, st.name AS student_name,
           d.batch_subject_id, bs.batch_id, b.name AS batch_name,
           bs.subject_id, sub.name AS subject_name,
           d.chapter_id, d.topic_id, d.question, d.status, d.is_reopened,
           d.file_url, d.storage_key, d.mime_type, d.file_size_bytes,
           d.created_at, d.resolved_by, d.resolved_at, d.reopened_by, d.reopened_at
         ${baseFrom}
         ${whereSql}
         ORDER BY d.created_at DESC, d.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<DoubtRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getDoubtById(doubtId: number): Promise<DoubtRow | null> {
    return this.db
      .prepare(
        `SELECT
           d.id, d.enrollment_id, st.id AS student_id, st.name AS student_name,
           d.batch_subject_id, bs.batch_id, b.name AS batch_name,
           bs.subject_id, sub.name AS subject_name,
           d.chapter_id, d.topic_id, d.question, d.status, d.is_reopened,
           d.file_url, d.storage_key, d.mime_type, d.file_size_bytes,
           d.created_at, d.resolved_by, d.resolved_at, d.reopened_by, d.reopened_at
         FROM doubts d
         JOIN enrollments e ON e.id = d.enrollment_id
         JOIN students st ON st.id = e.student_id
         JOIN batch_subjects bs ON bs.id = d.batch_subject_id
         JOIN batches b ON b.id = bs.batch_id
         JOIN subjects sub ON sub.id = bs.subject_id
         WHERE d.id = ?
         LIMIT 1`,
      )
      .bind(doubtId)
      .first<DoubtRow>();
  }

  async getDoubtReplies(doubtId: number): Promise<DoubtReplyRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           dr.id, dr.doubt_id, dr.author_id, u.full_name AS author_name,
           r.name AS author_role, dr.reply,
           dr.file_url, dr.storage_key, dr.mime_type, dr.file_size_bytes, dr.created_at
         FROM doubt_replies dr
         JOIN users u ON u.id = dr.author_id
         JOIN roles r ON r.id = u.role_id
         WHERE dr.doubt_id = ?
         ORDER BY dr.created_at ASC, dr.id ASC`,
      )
      .bind(doubtId)
      .all<DoubtReplyRow>();
    return res.results;
  }

  async createDoubt(input: {
    enrollmentId: number;
    batchSubjectId: number;
    chapterId: number | null;
    topicId: number | null;
    question: string;
    fileUrl: string | null;
    storageKey: string | null;
    mimeType: string | null;
    fileSizeBytes: number | null;
    createdAt: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO doubts (
           enrollment_id, batch_subject_id, chapter_id, topic_id, question,
           status, is_reopened, file_url, storage_key, mime_type, file_size_bytes, created_at
         ) VALUES (?, ?, ?, ?, ?, 'open', 0, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.enrollmentId,
        input.batchSubjectId,
        input.chapterId,
        input.topicId,
        input.question,
        input.fileUrl,
        input.storageKey,
        input.mimeType,
        input.fileSizeBytes,
        input.createdAt,
      )
      .run();
    return Number(res.meta.last_row_id);
  }

  async addDoubtReply(input: {
    doubtId: number;
    authorId: number;
    reply: string;
    fileUrl: string | null;
    storageKey: string | null;
    mimeType: string | null;
    fileSizeBytes: number | null;
    createdAt: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO doubt_replies (
           doubt_id, author_id, reply, file_url, storage_key, mime_type, file_size_bytes, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.doubtId,
        input.authorId,
        input.reply,
        input.fileUrl,
        input.storageKey,
        input.mimeType,
        input.fileSizeBytes,
        input.createdAt,
      )
      .run();
    return Number(res.meta.last_row_id);
  }

  async resolveDoubt(doubtId: number, resolvedBy: number, resolvedAt: string): Promise<void> {
    await this.db
      .prepare(
        `UPDATE doubts SET status = 'resolved', resolved_by = ?, resolved_at = ? WHERE id = ?`,
      )
      .bind(resolvedBy, resolvedAt, doubtId)
      .run();
  }

  async reopenDoubt(doubtId: number, reopenedBy: number, reopenedAt: string): Promise<void> {
    await this.db
      .prepare(
        `UPDATE doubts SET status = 'open', is_reopened = 1, reopened_by = ?, reopened_at = ? WHERE id = ?`,
      )
      .bind(reopenedBy, reopenedAt, doubtId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 5. Syllabus & Learning Plan
  // -------------------------------------------------------------------------

  async getSyllabusBySubject(subjectId: number): Promise<{
    chapters: SyllabusChapterRow[];
    topics: SyllabusTopicRow[];
  }> {
    const chaptersRes = await this.db
      .prepare(
        `SELECT id, subject_id, name, sequence, description, planned_completion_date
         FROM syllabus_chapters
         WHERE subject_id = ?
         ORDER BY sequence ASC, id ASC`,
      )
      .bind(subjectId)
      .all<SyllabusChapterRow>();

    const topicsRes = await this.db
      .prepare(
        `SELECT st.id, st.chapter_id, st.name, st.sequence, st.learning_objective,
                st.planned_completion_date, st.status, st.completed_at, st.taught_by
         FROM syllabus_topics st
         JOIN syllabus_chapters sc ON sc.id = st.chapter_id
         WHERE sc.subject_id = ?
         ORDER BY sc.sequence ASC, st.sequence ASC, st.id ASC`,
      )
      .bind(subjectId)
      .all<SyllabusTopicRow>();

    return { chapters: chaptersRes.results, topics: topicsRes.results };
  }

  async getSyllabusSummary(subjectId?: number): Promise<
    Array<{
      subject_id: number;
      subject_name: string;
      chapter_id: number;
      chapter_name: string;
      chapter_sequence: number;
      total_topics: number;
      taught_topics: number;
      in_progress_topics: number;
    }>
  > {
    const whereSql = subjectId !== undefined ? 'WHERE sub.id = ?' : '';
    const stmt = this.db.prepare(
      `SELECT
         sub.id AS subject_id,
         sub.name AS subject_name,
         sc.id AS chapter_id,
         sc.name AS chapter_name,
         sc.sequence AS chapter_sequence,
         COUNT(st.id) AS total_topics,
         COALESCE(SUM(st.status = 'taught'), 0) AS taught_topics,
         COALESCE(SUM(st.status = 'in_progress'), 0) AS in_progress_topics
       FROM subjects sub
       JOIN syllabus_chapters sc ON sc.subject_id = sub.id
       LEFT JOIN syllabus_topics st ON st.chapter_id = sc.id
       ${whereSql}
       GROUP BY sub.id, sub.name, sc.id, sc.name, sc.sequence
       ORDER BY sub.id ASC, sc.sequence ASC`,
    );

    const res =
      subjectId !== undefined
        ? await stmt.bind(subjectId).all<{
            subject_id: number;
            subject_name: string;
            chapter_id: number;
            chapter_name: string;
            chapter_sequence: number;
            total_topics: number;
            taught_topics: number;
            in_progress_topics: number;
          }>()
        : await stmt.all<{
            subject_id: number;
            subject_name: string;
            chapter_id: number;
            chapter_name: string;
            chapter_sequence: number;
            total_topics: number;
            taught_topics: number;
            in_progress_topics: number;
          }>();

    return res.results;
  }

  async getChapterById(chapterId: number): Promise<SyllabusChapterRow | null> {
    return this.db
      .prepare(
        `SELECT id, subject_id, name, sequence, description, planned_completion_date
         FROM syllabus_chapters WHERE id = ? LIMIT 1`,
      )
      .bind(chapterId)
      .first<SyllabusChapterRow>();
  }

  async createChapter(input: {
    subjectId: number;
    name: string;
    sequence: number;
    description: string | null;
    plannedCompletionDate: string | null;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO syllabus_chapters (subject_id, name, sequence, description, planned_completion_date)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(input.subjectId, input.name, input.sequence, input.description, input.plannedCompletionDate)
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateChapter(chapterId: number, fields: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE syllabus_chapters SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), chapterId)
      .run();
  }

  async deleteChapter(chapterId: number): Promise<void> {
    await this.db.batch([
      this.db.prepare('DELETE FROM syllabus_topics WHERE chapter_id = ?').bind(chapterId),
      this.db.prepare('DELETE FROM syllabus_chapters WHERE id = ?').bind(chapterId),
    ]);
  }

  async getTopicWithSubject(topicId: number): Promise<(SyllabusTopicRow & { subject_id: number }) | null> {
    return this.db
      .prepare(
        `SELECT st.id, st.chapter_id, st.name, st.sequence, st.learning_objective,
                st.planned_completion_date, st.status, st.completed_at, st.taught_by,
                sc.subject_id
         FROM syllabus_topics st
         JOIN syllabus_chapters sc ON sc.id = st.chapter_id
         WHERE st.id = ?
         LIMIT 1`,
      )
      .bind(topicId)
      .first();
  }

  async createTopic(input: {
    chapterId: number;
    name: string;
    sequence: number;
    learningObjective: string | null;
    plannedCompletionDate: string | null;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO syllabus_topics (chapter_id, name, sequence, learning_objective, planned_completion_date, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(input.chapterId, input.name, input.sequence, input.learningObjective, input.plannedCompletionDate)
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateTopic(
    topicId: number,
    fields: Record<string, unknown>,
  ): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE syllabus_topics SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), topicId)
      .run();
  }

  async deleteTopic(topicId: number): Promise<void> {
    await this.db.prepare('DELETE FROM syllabus_topics WHERE id = ?').bind(topicId).run();
  }

  // -------------------------------------------------------------------------
  // 6. Student Dashboard Feed
  // -------------------------------------------------------------------------

  async getStudentDashboardAssignments(studentId: number, nowIso: string): Promise<
    Array<{
      id: number;
      title: string;
      due_at: string;
      max_marks: number;
      is_ungraded: number;
      allow_late_submission: number;
      status: string;
      subject_id: number;
      subject_name: string;
      batch_id: number;
      batch_name: string;
      enrollment_id: number;
      submission_id: number | null;
      submission_status: string | null;
      submission_attempt: number | null;
      is_late: number | null;
      marks: number | null;
    }>
  > {
    const res = await this.db
      .prepare(
        `SELECT
           h.id, h.title, h.due_at, h.max_marks, h.is_ungraded, h.allow_late_submission,
           h.status, bs.subject_id, sub.name AS subject_name,
           bs.batch_id, b.name AS batch_name, e.id AS enrollment_id,
           hs.id AS submission_id, hs.status AS submission_status,
           hs.attempt AS submission_attempt, hs.is_late, hs.marks
         FROM enrollments e
         JOIN batch_subjects bs ON bs.batch_id = e.batch_id
         JOIN batches b ON b.id = bs.batch_id
         JOIN subjects sub ON sub.id = bs.subject_id
         JOIN homework h ON h.batch_subject_id = bs.id
         LEFT JOIN homework_submissions hs ON hs.homework_id = h.id AND hs.enrollment_id = e.id
           AND hs.attempt = (
             SELECT MAX(hs2.attempt) FROM homework_submissions hs2
             WHERE hs2.homework_id = h.id AND hs2.enrollment_id = e.id
           )
         WHERE e.student_id = ?
           AND e.status = 'active'
           AND h.deleted_at IS NULL
           AND h.is_archived = 0
           AND h.status IN ('published', 'closed')
           AND (h.publish_at IS NULL OR h.publish_at <= ?)
         ORDER BY h.due_at ASC
         LIMIT 50`,
      )
      .bind(studentId, nowIso)
      .all<{
        id: number;
        title: string;
        due_at: string;
        max_marks: number;
        is_ungraded: number;
        allow_late_submission: number;
        status: string;
        subject_id: number;
        subject_name: string;
        batch_id: number;
        batch_name: string;
        enrollment_id: number;
        submission_id: number | null;
        submission_status: string | null;
        submission_attempt: number | null;
        is_late: number | null;
        marks: number | null;
      }>();
    return res.results;
  }

  async getStudentEnrolledSubjects(studentId: number): Promise<number[]> {
    const res = await this.db
      .prepare(
        `SELECT DISTINCT bs.subject_id
         FROM enrollments e
         JOIN batch_subjects bs ON bs.batch_id = e.batch_id
         WHERE e.student_id = ? AND e.status = 'active'`,
      )
      .bind(studentId)
      .all<{ subject_id: number }>();
    return res.results.map((r) => r.subject_id);
  }
}
