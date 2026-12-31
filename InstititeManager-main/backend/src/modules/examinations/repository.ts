import type { AuthContext } from '../../core';
import type {
  ExamCandidateRow,
  ExaminationRow,
  ExamMarkRow,
  ExamSubjectRow,
  ExamTypeRow,
  GradingRuleRow,
  QuestionBankRow,
  QuestionPaperRow,
} from './types';

export class ExaminationRepository {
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
        `SELECT 1 AS ok FROM teacher_assignments WHERE teacher_id = ? AND batch_subject_id = ? LIMIT 1`,
      )
      .bind(teacherId, batchSubjectId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async isStudentEnrolledInBatch(studentId: number, batchId: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `SELECT 1 AS ok FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active' LIMIT 1`,
      )
      .bind(studentId, batchId)
      .first<{ ok: number }>();
    return Boolean(row);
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

  // -------------------------------------------------------------------------
  // 1. Exam Types & Setup / Schedule
  // -------------------------------------------------------------------------

  async listExamTypes(): Promise<ExamTypeRow[]> {
    const res = await this.db
      .prepare('SELECT id, name FROM exam_types ORDER BY id ASC')
      .all<ExamTypeRow>();
    return res.results;
  }

  async createExamType(name: string): Promise<ExamTypeRow> {
    const res = await this.db
      .prepare('INSERT INTO exam_types (name) VALUES (?)')
      .bind(name)
      .run();
    return { id: Number(res.meta.last_row_id), name };
  }

  async listExams(
    filters: {
      batchId?: number;
      examTypeId?: number;
      status?: string;
      workflowState?: string;
      search?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: ExaminationRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.batchId !== undefined) {
      conditions.push('ex.batch_id = ?');
      params.push(filters.batchId);
    }
    if (filters.examTypeId !== undefined) {
      conditions.push('ex.exam_type_id = ?');
      params.push(filters.examTypeId);
    }
    if (filters.status) {
      conditions.push('ex.status = ?');
      params.push(filters.status);
    }
    if (filters.workflowState) {
      conditions.push('ex.workflow_state = ?');
      params.push(filters.workflowState);
    }
    if (filters.search) {
      conditions.push('ex.title LIKE ?');
      params.push(`%${filters.search}%`);
    }

    if (auth.role === 'STUDENT') {
      if (!auth.studentId) return { rows: [], total: 0 };
      conditions.push(`ex.status IN ('scheduled', 'completed', 'published')`);
      conditions.push(
        `EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.student_id = ? AND e.batch_id = ex.batch_id AND e.status = 'active'
        )`,
      );
      params.push(auth.studentId);
    } else if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return { rows: [], total: 0 };
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.batch_id = ex.batch_id
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM examinations ex
      JOIN batches b ON b.id = ex.batch_id
      JOIN exam_types et ON et.id = ex.exam_type_id
    `;

    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const offset = (filters.page - 1) * filters.limit;
    const rowsRes = await this.db
      .prepare(
        `SELECT
           ex.id, ex.batch_id, b.name AS batch_name,
           ex.exam_type_id, et.name AS exam_type_name,
           ex.title, ex.status, ex.workflow_state, ex.is_locked,
           ex.rounding_mode, ex.verified_by, ex.verified_at,
           ex.locked_by, ex.locked_at
         ${baseFrom}
         ${whereSql}
         ORDER BY ex.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<ExaminationRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async getExamById(examId: number): Promise<ExaminationRow | null> {
    return this.db
      .prepare(
        `SELECT
           ex.id, ex.batch_id, b.name AS batch_name,
           ex.exam_type_id, et.name AS exam_type_name,
           ex.title, ex.status, ex.workflow_state, ex.is_locked,
           ex.rounding_mode, ex.verified_by, ex.verified_at,
           ex.locked_by, ex.locked_at
         FROM examinations ex
         JOIN batches b ON b.id = ex.batch_id
         JOIN exam_types et ON et.id = ex.exam_type_id
         WHERE ex.id = ?
         LIMIT 1`,
      )
      .bind(examId)
      .first<ExaminationRow>();
  }

  async createExam(input: {
    batchId: number;
    examTypeId: number;
    title: string;
    status: 'draft' | 'scheduled';
    roundingMode: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO examinations (batch_id, exam_type_id, title, status, workflow_state, is_locked, rounding_mode)
         VALUES (?, ?, ?, ?, 'draft', 0, ?)`,
      )
      .bind(input.batchId, input.examTypeId, input.title, input.status, input.roundingMode)
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateExam(examId: number, fields: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE examinations SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), examId)
      .run();
  }

  async getExamSubjects(examId: number): Promise<ExamSubjectRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           es.id, es.exam_id, es.batch_subject_id, bs.batch_id,
           bs.subject_id, sub.name AS subject_name, sub.code AS subject_code,
           es.max_marks, es.pass_marks, es.starts_at, es.ends_at,
           es.duration_minutes, es.room_id, r.name AS room_name, es.weightage
         FROM exam_subjects es
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN subjects sub ON sub.id = bs.subject_id
         LEFT JOIN rooms r ON r.id = es.room_id
         WHERE es.exam_id = ?
         ORDER BY es.starts_at ASC, es.id ASC`,
      )
      .bind(examId)
      .all<ExamSubjectRow>();
    return res.results;
  }

  async getExamSubjectById(examSubjectId: number): Promise<ExamSubjectRow | null> {
    return this.db
      .prepare(
        `SELECT
           es.id, es.exam_id, es.batch_subject_id, bs.batch_id,
           bs.subject_id, sub.name AS subject_name, sub.code AS subject_code,
           es.max_marks, es.pass_marks, es.starts_at, es.ends_at,
           es.duration_minutes, es.room_id, r.name AS room_name, es.weightage
         FROM exam_subjects es
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN subjects sub ON sub.id = bs.subject_id
         LEFT JOIN rooms r ON r.id = es.room_id
         WHERE es.id = ?
         LIMIT 1`,
      )
      .bind(examSubjectId)
      .first<ExamSubjectRow>();
  }

  async findScheduleOverlaps(params: {
    batchId: number;
    roomId?: number | null;
    startsAt: string;
    endsAt: string;
    excludeExamSubjectId?: number;
  }): Promise<Array<{ id: number; exam_id: number; starts_at: string; ends_at: string | null; overlap_type: string }>> {
    const excludeClause = params.excludeExamSubjectId ? 'AND es.id <> ?' : '';
    const baseBindings: unknown[] = [params.batchId, params.endsAt, params.startsAt];
    if (params.excludeExamSubjectId) baseBindings.push(params.excludeExamSubjectId);

    const batchOverlaps = await this.db
      .prepare(
        `SELECT es.id, es.exam_id, es.starts_at, es.ends_at, 'batch_overlap' AS overlap_type
         FROM exam_subjects es
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN examinations ex ON ex.id = es.exam_id
         WHERE ex.status <> 'cancelled'
           AND bs.batch_id = ?
           AND es.starts_at < ?
           AND COALESCE(es.ends_at, es.starts_at) > ?
           ${excludeClause}`,
      )
      .bind(...baseBindings)
      .all<{ id: number; exam_id: number; starts_at: string; ends_at: string | null; overlap_type: string }>();

    if (!params.roomId) return batchOverlaps.results;

    const roomBindings: unknown[] = [params.roomId, params.endsAt, params.startsAt];
    if (params.excludeExamSubjectId) roomBindings.push(params.excludeExamSubjectId);

    const roomOverlaps = await this.db
      .prepare(
        `SELECT es.id, es.exam_id, es.starts_at, es.ends_at, 'room_overlap' AS overlap_type
         FROM exam_subjects es
         JOIN examinations ex ON ex.id = es.exam_id
         WHERE ex.status <> 'cancelled'
           AND es.room_id = ?
           AND es.starts_at < ?
           AND COALESCE(es.ends_at, es.starts_at) > ?
           ${excludeClause}`,
      )
      .bind(...roomBindings)
      .all<{ id: number; exam_id: number; starts_at: string; ends_at: string | null; overlap_type: string }>();

    return [...batchOverlaps.results, ...roomOverlaps.results];
  }

  async createExamSubject(input: {
    examId: number;
    batchSubjectId: number;
    maxMarks: number;
    passMarks: number;
    startsAt: string;
    endsAt: string;
    durationMinutes: number;
    roomId: number | null;
    weightage: number;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO exam_subjects (
           exam_id, batch_subject_id, max_marks, pass_marks,
           starts_at, ends_at, duration_minutes, room_id, weightage
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.examId,
        input.batchSubjectId,
        input.maxMarks,
        input.passMarks,
        input.startsAt,
        input.endsAt,
        input.durationMinutes,
        input.roomId,
        input.weightage,
      )
      .run();
    return Number(res.meta.last_row_id);
  }

  async updateExamSubject(examSubjectId: number, fields: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(fields);
    if (keys.length === 0) return;
    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    await this.db
      .prepare(`UPDATE exam_subjects SET ${setSql} WHERE id = ?`)
      .bind(...keys.map((k) => fields[k]), examSubjectId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 2. Question Bank & Question Papers
  // -------------------------------------------------------------------------

  async listQuestionBank(
    filters: {
      subjectId?: number;
      chapterId?: number;
      topicId?: number;
      difficulty?: string;
      questionType?: string;
      search?: string;
      page: number;
      limit: number;
    },
    auth: AuthContext,
  ): Promise<{ rows: QuestionBankRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.subjectId !== undefined) {
      conditions.push('qb.subject_id = ?');
      params.push(filters.subjectId);
    }
    if (filters.chapterId !== undefined) {
      conditions.push('qb.chapter_id = ?');
      params.push(filters.chapterId);
    }
    if (filters.topicId !== undefined) {
      conditions.push('qb.topic_id = ?');
      params.push(filters.topicId);
    }
    if (filters.difficulty) {
      conditions.push('qb.difficulty = ?');
      params.push(filters.difficulty);
    }
    if (filters.questionType) {
      conditions.push('qb.question_type = ?');
      params.push(filters.questionType);
    }
    if (filters.search) {
      conditions.push('qb.prompt LIKE ?');
      params.push(`%${filters.search}%`);
    }
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) return { rows: [], total: 0 };
      conditions.push(
        `EXISTS (
          SELECT 1 FROM teacher_assignments ta
          JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
          WHERE ta.teacher_id = ? AND bs.subject_id = qb.subject_id
        )`,
      );
      params.push(auth.teacherId);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM question_bank qb
      JOIN subjects sub ON sub.id = qb.subject_id
      JOIN teachers t ON t.id = qb.teacher_id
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
           qb.id, qb.subject_id, sub.name AS subject_name,
           qb.teacher_id, u.full_name AS teacher_name,
           qb.chapter_id, qb.topic_id, qb.prompt,
           qb.question_type, qb.marks, qb.difficulty
         ${baseFrom}
         ${whereSql}
         ORDER BY qb.id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, offset)
      .all<QuestionBankRow>();

    return { rows: rowsRes.results, total: countRow?.total ?? 0 };
  }

  async createQuestion(input: {
    subjectId: number;
    teacherId: number;
    chapterId: number | null;
    topicId: number | null;
    prompt: string;
    questionType: 'theory' | 'mcq';
    marks: number;
    difficulty: 'easy' | 'medium' | 'hard';
    options?: Array<{ optionText: string; isCorrect: boolean }>;
  }): Promise<number> {
    const res = await this.db
      .prepare(
        `INSERT INTO question_bank (subject_id, teacher_id, chapter_id, topic_id, prompt, question_type, marks, difficulty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.subjectId,
        input.teacherId,
        input.chapterId,
        input.topicId,
        input.prompt,
        input.questionType,
        input.marks,
        input.difficulty,
      )
      .run();

    const questionId = Number(res.meta.last_row_id);
    if (input.options && input.options.length > 0) {
      const stmts = input.options.map((opt) =>
        this.db
          .prepare('INSERT INTO question_options (question_id, option_text, is_correct) VALUES (?, ?, ?)')
          .bind(questionId, opt.optionText, opt.isCorrect ? 1 : 0),
      );
      await this.db.batch(stmts);
    }
    return questionId;
  }

  async getQuestionPaper(examSubjectId: number): Promise<QuestionPaperRow | null> {
    return this.db
      .prepare(
        `SELECT
           id, exam_subject_id, title, object_key, file_url, mime_type, file_size_bytes,
           answer_key_url, answer_key_object_key, access_starts_at, access_ends_at, status
         FROM exam_question_papers
         WHERE exam_subject_id = ?
         LIMIT 1`,
      )
      .bind(examSubjectId)
      .first<QuestionPaperRow>();
  }

  async getPaperQuestions(paperId: number, includeAnswerKey: boolean) {
    const qRes = await this.db
      .prepare(
        `SELECT epq.sequence, epq.marks, qb.id AS question_id, qb.prompt, qb.question_type, qb.difficulty
         FROM exam_paper_questions epq
         JOIN question_bank qb ON qb.id = epq.question_id
         WHERE epq.paper_id = ?
         ORDER BY epq.sequence ASC`,
      )
      .bind(paperId)
      .all<{
        sequence: number;
        marks: number;
        question_id: number;
        prompt: string;
        question_type: string;
        difficulty: string;
      }>();

    const optRes = await this.db
      .prepare(
        `SELECT qo.id, qo.question_id, qo.option_text, qo.is_correct
         FROM question_options qo
         JOIN exam_paper_questions epq ON epq.question_id = qo.question_id
         WHERE epq.paper_id = ?
         ORDER BY qo.id ASC`,
      )
      .bind(paperId)
      .all<{ id: number; question_id: number; option_text: string; is_correct: number }>();

    const optsByQ = new Map<number, Array<{ id: number; option_text: string; is_correct?: number }>>();
    for (const o of optRes.results) {
      const list = optsByQ.get(o.question_id) ?? [];
      list.push({
        id: o.id,
        option_text: o.option_text,
        ...(includeAnswerKey ? { is_correct: o.is_correct } : {}),
      });
      optsByQ.set(o.question_id, list);
    }

    return qRes.results.map((q) => ({
      ...q,
      options: optsByQ.get(q.question_id) ?? [],
    }));
  }

  async upsertQuestionPaper(input: {
    examSubjectId: number;
    title: string;
    objectKey: string | null;
    fileUrl: string | null;
    mimeType: string | null;
    fileSizeBytes: number | null;
    answerKeyUrl: string | null;
    answerKeyObjectKey: string | null;
    accessStartsAt: string | null;
    accessEndsAt: string | null;
    status: string;
    questions?: Array<{ questionId: number; sequence: number; marks: number }>;
  }): Promise<number> {
    await this.db
      .prepare(
        `INSERT INTO exam_question_papers (
           exam_subject_id, title, object_key, file_url, mime_type, file_size_bytes,
           answer_key_url, answer_key_object_key, access_starts_at, access_ends_at, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(exam_subject_id) DO UPDATE SET
           title = excluded.title,
           object_key = excluded.object_key,
           file_url = excluded.file_url,
           mime_type = excluded.mime_type,
           file_size_bytes = excluded.file_size_bytes,
           answer_key_url = excluded.answer_key_url,
           answer_key_object_key = excluded.answer_key_object_key,
           access_starts_at = excluded.access_starts_at,
           access_ends_at = excluded.access_ends_at,
           status = excluded.status`,
      )
      .bind(
        input.examSubjectId,
        input.title,
        input.objectKey,
        input.fileUrl,
        input.mimeType,
        input.fileSizeBytes,
        input.answerKeyUrl,
        input.answerKeyObjectKey,
        input.accessStartsAt,
        input.accessEndsAt,
        input.status,
      )
      .run();

    const paper = await this.getQuestionPaper(input.examSubjectId);
    const paperId = paper!.id;

    if (input.questions !== undefined) {
      const stmts: D1PreparedStatement[] = [
        this.db.prepare('DELETE FROM exam_paper_questions WHERE paper_id = ?').bind(paperId),
      ];
      for (const q of input.questions) {
        stmts.push(
          this.db
            .prepare(
              'INSERT INTO exam_paper_questions (paper_id, question_id, sequence, marks) VALUES (?, ?, ?, ?)',
            )
            .bind(paperId, q.questionId, q.sequence, q.marks),
        );
      }
      await this.db.batch(stmts);
    }

    return paperId;
  }

  // -------------------------------------------------------------------------
  // 3. Exam Eligibility
  // -------------------------------------------------------------------------

  async listCandidates(examId: number): Promise<ExamCandidateRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           ec.id, ec.exam_id, ec.enrollment_id, st.id AS student_id,
           st.name AS student_name, st.admission_number,
           ec.eligibility_status, ec.reason, ec.updated_by, ec.updated_at,
           va.attendance_percent
         FROM exam_candidates ec
         JOIN enrollments e ON e.id = ec.enrollment_id
         JOIN students st ON st.id = e.student_id
         LEFT JOIN v_student_attendance va ON va.enrollment_id = ec.enrollment_id
         WHERE ec.exam_id = ?
         ORDER BY st.name ASC, ec.id ASC`,
      )
      .bind(examId)
      .all<ExamCandidateRow>();
    return res.results;
  }

  async getCandidateById(candidateId: number): Promise<ExamCandidateRow | null> {
    return this.db
      .prepare(
        `SELECT
           ec.id, ec.exam_id, ec.enrollment_id, st.id AS student_id,
           st.name AS student_name, st.admission_number,
           ec.eligibility_status, ec.reason, ec.updated_by, ec.updated_at,
           va.attendance_percent
         FROM exam_candidates ec
         JOIN enrollments e ON e.id = ec.enrollment_id
         JOIN students st ON st.id = e.student_id
         LEFT JOIN v_student_attendance va ON va.enrollment_id = ec.enrollment_id
         WHERE ec.id = ?
         LIMIT 1`,
      )
      .bind(candidateId)
      .first<ExamCandidateRow>();
  }

  async generateCandidatesFromBatch(
    examId: number,
    batchId: number,
    minAttendancePercent: number | undefined,
    actorId: number,
    nowIso: string,
  ): Promise<void> {
    const enrollments = await this.db
      .prepare(
        `SELECT e.id AS enrollment_id, va.attendance_percent
         FROM enrollments e
         LEFT JOIN v_student_attendance va ON va.enrollment_id = e.id
         WHERE e.batch_id = ? AND e.status = 'active'`,
      )
      .bind(batchId)
      .all<{ enrollment_id: number; attendance_percent: number | null }>();

    if (enrollments.results.length === 0) return;

    const stmts = enrollments.results.map((enr) => {
      const belowThreshold =
        minAttendancePercent !== undefined &&
        enr.attendance_percent !== null &&
        enr.attendance_percent < minAttendancePercent;
      const status = belowThreshold ? 'exempted' : 'eligible';
      const reason = belowThreshold
        ? `Attendance ${enr.attendance_percent}% below minimum ${minAttendancePercent}%`
        : null;

      return this.db
        .prepare(
          `INSERT INTO exam_candidates (exam_id, enrollment_id, eligibility_status, reason, updated_by, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(exam_id, enrollment_id) DO NOTHING`,
        )
        .bind(examId, enr.enrollment_id, status, reason, actorId, nowIso);
    });

    await this.db.batch(stmts);
  }

  async updateCandidateEligibility(
    candidateId: number,
    status: string,
    reason: string,
    actorId: number,
    nowIso: string,
  ): Promise<void> {
    await this.db
      .prepare(
        `UPDATE exam_candidates
         SET eligibility_status = ?, reason = ?, updated_by = ?, updated_at = ?
         WHERE id = ?`,
      )
      .bind(status, reason, actorId, nowIso, candidateId)
      .run();
  }

  // -------------------------------------------------------------------------
  // 4. Marks Entry & Corrections
  // -------------------------------------------------------------------------

  async listMarksForSubject(examId: number, examSubjectId: number): Promise<ExamMarkRow[]> {
    const res = await this.db
      .prepare(
        `SELECT
           em.id, ? AS exam_subject_id, ec.id AS candidate_id, ec.enrollment_id,
           st.id AS student_id, st.name AS student_name, st.admission_number,
           ec.eligibility_status, em.marks, em.theory_marks, em.practical_marks,
           em.internal_marks, em.status, COALESCE(em.is_exempted, 0) AS is_exempted,
           COALESCE(em.is_retest, 0) AS is_retest, em.prior_mark_id,
           em.remarks, em.version, em.entered_by, em.entered_at
         FROM exam_candidates ec
         JOIN enrollments e ON e.id = ec.enrollment_id
         JOIN students st ON st.id = e.student_id
         LEFT JOIN exam_marks em ON em.candidate_id = ec.id AND em.exam_subject_id = ?
         WHERE ec.exam_id = ?
         ORDER BY st.name ASC, ec.id ASC`,
      )
      .bind(examSubjectId, examSubjectId, examId)
      .all<ExamMarkRow>();
    return res.results;
  }

  async getMarkById(markId: number): Promise<(ExamMarkRow & { exam_id: number; max_marks: number }) | null> {
    return this.db
      .prepare(
        `SELECT
           em.id, em.exam_subject_id, es.exam_id, es.max_marks,
           em.candidate_id, ec.enrollment_id, st.id AS student_id,
           st.name AS student_name, st.admission_number, ec.eligibility_status,
           em.marks, em.theory_marks, em.practical_marks, em.internal_marks,
           em.status, em.is_exempted, em.is_retest, em.prior_mark_id,
           em.remarks, em.version, em.entered_by, em.entered_at
         FROM exam_marks em
         JOIN exam_subjects es ON es.id = em.exam_subject_id
         JOIN exam_candidates ec ON ec.id = em.candidate_id
         JOIN enrollments e ON e.id = ec.enrollment_id
         JOIN students st ON st.id = e.student_id
         WHERE em.id = ?
         LIMIT 1`,
      )
      .bind(markId)
      .first();
  }

  async upsertMarksBatch(
    examSubjectId: number,
    entries: Array<{
      candidateId: number;
      status: 'scored' | 'absent' | 'pending';
      marks: number | null;
      theoryMarks: number | null;
      practicalMarks: number | null;
      internalMarks: number | null;
      isExempted: number;
      isRetest: number;
      priorMarkId: number | null;
      remarks: string | null;
      enteredBy: number;
      enteredAt: string;
    }>,
  ): Promise<void> {
    const stmts = entries.map((e) =>
      this.db
        .prepare(
          `INSERT INTO exam_marks (
             exam_subject_id, candidate_id, marks, theory_marks, practical_marks,
             internal_marks, status, is_exempted, is_retest, prior_mark_id,
             remarks, version, entered_by, entered_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
           ON CONFLICT(exam_subject_id, candidate_id) DO UPDATE SET
             marks = excluded.marks,
             theory_marks = excluded.theory_marks,
             practical_marks = excluded.practical_marks,
             internal_marks = excluded.internal_marks,
             status = excluded.status,
             is_exempted = excluded.is_exempted,
             is_retest = excluded.is_retest,
             prior_mark_id = excluded.prior_mark_id,
             remarks = excluded.remarks,
             version = exam_marks.version + 1,
             entered_by = excluded.entered_by,
             entered_at = excluded.entered_at`,
        )
        .bind(
          examSubjectId,
          e.candidateId,
          e.marks,
          e.theoryMarks,
          e.practicalMarks,
          e.internalMarks,
          e.status,
          e.isExempted,
          e.isRetest,
          e.priorMarkId,
          e.remarks,
          e.enteredBy,
          e.enteredAt,
        ),
    );
    await this.db.batch(stmts);
  }

  async correctMarkBatch(params: {
    markId: number;
    examSubjectId: number;
    oldMarks: number | null;
    newMarks: number | null;
    theoryMarks: number | null;
    practicalMarks: number | null;
    internalMarks: number | null;
    status: 'scored' | 'absent' | 'pending';
    isExempted: number;
    remarks: string | null;
    reason: string;
    actorId: number;
    changedAt: string;
    createNewPublicationVersion: boolean;
  }): Promise<void> {
    const stmts: D1PreparedStatement[] = [
      this.db
        .prepare(
          `UPDATE exam_marks
           SET marks = ?, theory_marks = ?, practical_marks = ?, internal_marks = ?,
               status = ?, is_exempted = ?, remarks = ?, version = version + 1,
               entered_by = ?, entered_at = ?
           WHERE id = ?`,
        )
        .bind(
          params.newMarks,
          params.theoryMarks,
          params.practicalMarks,
          params.internalMarks,
          params.status,
          params.isExempted,
          params.remarks,
          params.actorId,
          params.changedAt,
          params.markId,
        ),
      this.db
        .prepare(
          `INSERT INTO marks_corrections (mark_id, changed_by, old_marks, new_marks, reason, changed_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          params.markId,
          params.actorId,
          params.oldMarks,
          params.newMarks,
          params.reason,
          params.changedAt,
        ),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'exam_marks', ?, 'post_publish_correction', ?, ?)`,
        )
        .bind(params.actorId, params.markId, params.reason, params.changedAt),
    ];

    if (params.createNewPublicationVersion) {
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO result_publications (exam_subject_id, confirmed_by, confirmed_at, release_at, status, version)
             SELECT ?, ?, ?, ?, 'published', COALESCE(MAX(version), 0) + 1
             FROM result_publications WHERE exam_subject_id = ?`,
          )
          .bind(
            params.examSubjectId,
            params.actorId,
            params.changedAt,
            params.changedAt,
            params.examSubjectId,
          ),
      );
    }

    await this.db.batch(stmts);
  }

  // -------------------------------------------------------------------------
  // 5 & 6. Grading Rules, Result Calculation & Publications
  // -------------------------------------------------------------------------

  async listGradingRules(): Promise<GradingRuleRow[]> {
    const res = await this.db
      .prepare(
        'SELECT id, grade, min_percent, max_percent, description, is_passing FROM grading_rules ORDER BY min_percent DESC',
      )
      .all<GradingRuleRow>();
    return res.results;
  }

  async replaceGradingRules(
    rules: Array<{
      grade: string;
      minPercent: number;
      maxPercent: number;
      description: string | null;
      isPassing: boolean;
    }>,
  ): Promise<void> {
    const stmts: D1PreparedStatement[] = [this.db.prepare('DELETE FROM grading_rules')];
    for (const r of rules) {
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO grading_rules (grade, min_percent, max_percent, description, is_passing)
             VALUES (?, ?, ?, ?, ?)`,
          )
          .bind(r.grade, r.minPercent, r.maxPercent, r.description, r.isPassing ? 1 : 0),
      );
    }
    await this.db.batch(stmts);
  }

  async getAllMarksForExam(examId: number): Promise<
    Array<{
      candidate_id: number;
      enrollment_id: number;
      student_id: number;
      student_name: string;
      admission_number: string;
      eligibility_status: string;
      attendance_percent: number | null;
      exam_subject_id: number;
      subject_id: number;
      subject_name: string;
      subject_code: string;
      max_marks: number;
      pass_marks: number;
      weightage: number;
      mark_id: number | null;
      marks: number | null;
      theory_marks: number | null;
      practical_marks: number | null;
      internal_marks: number | null;
      mark_status: string | null;
      is_exempted: number;
      is_retest: number;
      prior_mark_id: number | null;
    }>
  > {
    const res = await this.db
      .prepare(
        `SELECT
           ec.id AS candidate_id, ec.enrollment_id, st.id AS student_id,
           st.name AS student_name, st.admission_number, ec.eligibility_status,
           va.attendance_percent,
           es.id AS exam_subject_id, bs.subject_id, sub.name AS subject_name, sub.code AS subject_code,
           es.max_marks, es.pass_marks, es.weightage,
           em.id AS mark_id, em.marks, em.theory_marks, em.practical_marks, em.internal_marks,
           em.status AS mark_status, COALESCE(em.is_exempted, 0) AS is_exempted,
           COALESCE(em.is_retest, 0) AS is_retest, em.prior_mark_id
         FROM exam_candidates ec
         JOIN enrollments e ON e.id = ec.enrollment_id
         JOIN students st ON st.id = e.student_id
         LEFT JOIN v_student_attendance va ON va.enrollment_id = ec.enrollment_id
         JOIN exam_subjects es ON es.exam_id = ec.exam_id
         JOIN batch_subjects bs ON bs.id = es.batch_subject_id
         JOIN subjects sub ON sub.id = bs.subject_id
         LEFT JOIN exam_marks em ON em.exam_subject_id = es.id AND em.candidate_id = ec.id
         WHERE ec.exam_id = ?
         ORDER BY st.name ASC, es.starts_at ASC`,
      )
      .bind(examId)
      .all<{
        candidate_id: number;
        enrollment_id: number;
        student_id: number;
        student_name: string;
        admission_number: string;
        eligibility_status: string;
        attendance_percent: number | null;
        exam_subject_id: number;
        subject_id: number;
        subject_name: string;
        subject_code: string;
        max_marks: number;
        pass_marks: number;
        weightage: number;
        mark_id: number | null;
        marks: number | null;
        theory_marks: number | null;
        practical_marks: number | null;
        internal_marks: number | null;
        mark_status: string | null;
        is_exempted: number;
        is_retest: number;
        prior_mark_id: number | null;
      }>();
    return res.results;
  }

  async publishExamResultsBatch(
    examId: number,
    examSubjectIds: number[],
    actorId: number,
    confirmedAt: string,
    releaseAt: string,
  ): Promise<void> {
    const stmts: D1PreparedStatement[] = [
      this.db
        .prepare(
          `UPDATE examinations SET status = 'published', workflow_state = 'published' WHERE id = ?`,
        )
        .bind(examId),
    ];

    for (const esId of examSubjectIds) {
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO result_publications (exam_subject_id, confirmed_by, confirmed_at, release_at, status, version)
             SELECT ?, ?, ?, ?, 'published', COALESCE(MAX(version), 0) + 1
             FROM result_publications WHERE exam_subject_id = ?`,
          )
          .bind(esId, actorId, confirmedAt, releaseAt, esId),
      );
    }

    stmts.push(
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'examinations', ?, 'publish_results', 'Exam results published', ?)`,
        )
        .bind(actorId, examId, confirmedAt),
    );

    await this.db.batch(stmts);
  }
}
