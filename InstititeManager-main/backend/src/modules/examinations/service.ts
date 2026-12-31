import { addMinutesUtcIso, AppError, nowUtcIso, requireRole, type AuthContext, type Env } from '../../core';
import type { z } from 'zod';
import { ExaminationRepository } from './repository';
import type {
  bulkMarksEntrySchema,
  correctMarkSchema,
  createExamSchema,
  createExamTypeSchema,
  createQuestionSchema,
  examWorkflowActionSchema,
  generateCandidatesSchema,
  listExamsQuerySchema,
  listQuestionBankQuerySchema,
  scheduleExamSubjectSchema,
  updateCandidateEligibilitySchema,
  updateExamSchema,
  updateExamSubjectSchema,
  upsertGradingRulesSchema,
  upsertQuestionPaperSchema,
} from './schemas';
import type { GradingRuleRow, RoundingMode } from './types';

function applyRounding(value: number, mode: RoundingMode): number {
  if (mode === 'floor') return Math.floor(value);
  if (mode === 'ceil') return Math.ceil(value);
  return Math.round(value);
}

function matchGrade(percent: number, rules: GradingRuleRow[]): { grade: string | null; isPassing: boolean } {
  const rounded = Math.round(percent);
  for (const r of rules) {
    if (rounded >= r.min_percent && rounded <= r.max_percent) {
      return { grade: r.grade, isPassing: r.is_passing === 1 };
    }
  }
  return { grade: null, isPassing: true };
}

export class ExaminationService {
  private readonly repo: ExaminationRepository;

  constructor(private readonly env: Env) {
    this.repo = new ExaminationRepository(env.DB);
  }

  private async resolveTeacherId(auth: AuthContext, subjectId?: number): Promise<number> {
    if (auth.teacherId) return auth.teacherId;
    if (subjectId !== undefined) {
      const assigned = await this.env.DB
        .prepare(
          `SELECT ta.teacher_id FROM teacher_assignments ta
           JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
           WHERE bs.subject_id = ? LIMIT 1`,
        )
        .bind(subjectId)
        .first<{ teacher_id: number }>();
      if (assigned) return assigned.teacher_id;
    }
    const fallback = await this.env.DB
      .prepare('SELECT id FROM teachers ORDER BY id ASC LIMIT 1')
      .first<{ id: number }>();
    if (!fallback) throw new AppError(400, 'NO_TEACHER_RECORD', 'No teacher record exists');
    return fallback.id;
  }

  // -------------------------------------------------------------------------
  // 1. Exam Setup & Schedule
  // -------------------------------------------------------------------------

  async listExamTypes() {
    return this.repo.listExamTypes();
  }

  async createExamType(input: z.infer<typeof createExamTypeSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    return this.repo.createExamType(input.name);
  }

  async listExams(query: z.infer<typeof listExamsQuerySchema>, auth: AuthContext) {
    const { rows, total } = await this.repo.listExams(query, auth);
    return {
      items: rows.map((r) => ({ ...r, is_locked: r.is_locked === 1 })),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getExam(examId: number, auth: AuthContext) {
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);

    if (auth.role === 'STUDENT') {
      if (exam.status === 'draft' || exam.status === 'cancelled') {
        throw new AppError(403, 'FORBIDDEN_EXAM', 'Examination is not published');
      }
      if (!auth.studentId || !(await this.repo.isStudentEnrolledInBatch(auth.studentId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not enrolled in this batch');
      }
    } else if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }

    const subjects = await this.repo.getExamSubjects(examId);
    return {
      ...exam,
      is_locked: exam.is_locked === 1,
      subjects,
    };
  }

  async createExam(input: z.infer<typeof createExamSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const id = await this.repo.createExam({
      batchId: input.batchId,
      examTypeId: input.examTypeId,
      title: input.title,
      status: input.status,
      roundingMode: input.roundingMode,
    });
    return this.getExam(id, auth);
  }

  async updateExam(examId: number, input: z.infer<typeof updateExamSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (exam.is_locked === 1) {
      throw new AppError(409, 'EXAM_LOCKED', 'Locked examination cannot be edited until unlocked');
    }

    const fields: Record<string, unknown> = {};
    if (input.title !== undefined) fields.title = input.title;
    if (input.examTypeId !== undefined) fields.exam_type_id = input.examTypeId;
    if (input.status !== undefined) fields.status = input.status;
    if (input.roundingMode !== undefined) fields.rounding_mode = input.roundingMode;

    await this.repo.updateExam(examId, fields);
    return this.getExam(examId, auth);
  }

  async scheduleExamSubject(
    examId: number,
    input: z.infer<typeof scheduleExamSubjectSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (exam.is_locked === 1) throw new AppError(409, 'EXAM_LOCKED', 'Examination is locked');

    const bs = await this.repo.getBatchSubjectInfo(input.batchSubjectId);
    if (!bs || bs.batch_id !== exam.batch_id) {
      throw new AppError(400, 'INVALID_BATCH_SUBJECT', 'Batch subject does not belong to this exam batch');
    }

    const endsAt = addMinutesUtcIso(input.startsAt, input.durationMinutes);
    const overlaps = await this.repo.findScheduleOverlaps({
      batchId: exam.batch_id,
      roomId: input.roomId ?? null,
      startsAt: input.startsAt,
      endsAt,
    });

    const id = await this.repo.createExamSubject({
      examId,
      batchSubjectId: input.batchSubjectId,
      maxMarks: input.maxMarks,
      passMarks: input.passMarks,
      startsAt: input.startsAt,
      endsAt,
      durationMinutes: input.durationMinutes,
      roomId: input.roomId ?? null,
      weightage: input.weightage,
    });

    const subject = await this.repo.getExamSubjectById(id);
    return {
      subject,
      overlapWarnings: overlaps,
    };
  }

  async updateExamSubject(
    examId: number,
    examSubjectId: number,
    input: z.infer<typeof updateExamSubjectSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (exam.is_locked === 1) throw new AppError(409, 'EXAM_LOCKED', 'Examination is locked');

    const existing = await this.repo.getExamSubjectById(examSubjectId);
    if (!existing || existing.exam_id !== examId) {
      throw new AppError(404, 'EXAM_SUBJECT_NOT_FOUND', 'Exam subject not found');
    }

    const maxMarks = input.maxMarks ?? existing.max_marks;
    const passMarks = input.passMarks ?? existing.pass_marks;
    if (passMarks > maxMarks) {
      throw new AppError(400, 'INVALID_PASS_MARKS', 'passMarks cannot exceed maxMarks');
    }

    const startsAt = input.startsAt ?? existing.starts_at;
    const durationMinutes = input.durationMinutes ?? existing.duration_minutes;
    const endsAt = addMinutesUtcIso(startsAt, durationMinutes);
    const roomId = input.roomId !== undefined ? input.roomId : existing.room_id;

    const overlaps = await this.repo.findScheduleOverlaps({
      batchId: exam.batch_id,
      roomId,
      startsAt,
      endsAt,
      excludeExamSubjectId: examSubjectId,
    });

    const fields: Record<string, unknown> = {
      starts_at: startsAt,
      ends_at: endsAt,
      duration_minutes: durationMinutes,
      max_marks: maxMarks,
      pass_marks: passMarks,
      room_id: roomId,
    };
    if (input.weightage !== undefined) fields.weightage = input.weightage;

    await this.repo.updateExamSubject(examSubjectId, fields);
    return {
      subject: await this.repo.getExamSubjectById(examSubjectId),
      overlapWarnings: overlaps,
    };
  }

  // -------------------------------------------------------------------------
  // 2. Question Bank & Question Papers
  // -------------------------------------------------------------------------

  async listQuestionBank(query: z.infer<typeof listQuestionBankQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const { rows, total } = await this.repo.listQuestionBank(query, auth);
    return {
      items: rows,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async createQuestion(input: z.infer<typeof createQuestionSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToSubject(auth.teacherId, input.subjectId))) {
        throw new AppError(403, 'FORBIDDEN_SUBJECT', 'You are not assigned to this subject');
      }
    }
    const teacherId = await this.resolveTeacherId(auth, input.subjectId);
    const id = await this.repo.createQuestion({
      subjectId: input.subjectId,
      teacherId,
      chapterId: input.chapterId ?? null,
      topicId: input.topicId ?? null,
      prompt: input.prompt,
      questionType: input.questionType,
      marks: input.marks,
      difficulty: input.difficulty,
      options: input.options,
    });
    return { id, ...input, teacherId };
  }

  async getQuestionPaper(examSubjectId: number, auth: AuthContext) {
    const es = await this.repo.getExamSubjectById(examSubjectId);
    if (!es) throw new AppError(404, 'EXAM_SUBJECT_NOT_FOUND', `Exam subject ${examSubjectId} not found`);

    const paper = await this.repo.getQuestionPaper(examSubjectId);
    if (!paper) throw new AppError(404, 'PAPER_NOT_FOUND', 'No question paper found for this exam subject');

    if (auth.role === 'STUDENT') {
      if (!auth.studentId || !(await this.repo.isStudentEnrolledInBatch(auth.studentId, es.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not enrolled in this batch');
      }
      if (paper.status !== 'approved') {
        throw new AppError(403, 'PAPER_NOT_APPROVED', 'Question paper is not available');
      }
      const now = nowUtcIso();
      const windowStart = paper.access_starts_at ?? es.starts_at;
      if (now < windowStart) {
        throw new AppError(
          403,
          'PAPER_ACCESS_WINDOW_NOT_OPEN',
          `Question paper is locked until ${windowStart}`,
        );
      }
      if (paper.access_ends_at && now > paper.access_ends_at) {
        throw new AppError(403, 'PAPER_ACCESS_WINDOW_CLOSED', 'Question paper access window has closed');
      }

      const questions = await this.repo.getPaperQuestions(paper.id, false);
      return {
        id: paper.id,
        exam_subject_id: paper.exam_subject_id,
        title: paper.title,
        file_url: paper.file_url,
        mime_type: paper.mime_type,
        file_size_bytes: paper.file_size_bytes,
        status: paper.status,
        questions,
      };
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatchSubject(auth.teacherId, es.batch_subject_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH_SUBJECT', 'You are not assigned to this subject');
      }
    }

    const questions = await this.repo.getPaperQuestions(paper.id, true);
    return { ...paper, questions };
  }

  async upsertQuestionPaper(
    examSubjectId: number,
    input: z.infer<typeof upsertQuestionPaperSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const es = await this.repo.getExamSubjectById(examSubjectId);
    if (!es) throw new AppError(404, 'EXAM_SUBJECT_NOT_FOUND', `Exam subject ${examSubjectId} not found`);

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatchSubject(auth.teacherId, es.batch_subject_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH_SUBJECT', 'You are not assigned to this subject');
      }
    }

    await this.repo.upsertQuestionPaper({
      examSubjectId,
      title: input.title,
      objectKey: input.storageKey ?? null,
      fileUrl: input.fileUrl ?? null,
      mimeType: input.mimeType ?? null,
      fileSizeBytes: input.fileSizeBytes ?? null,
      answerKeyUrl: input.answerKeyUrl ?? null,
      answerKeyObjectKey: input.answerKeyStorageKey ?? null,
      accessStartsAt: input.accessStartsAt ?? null,
      accessEndsAt: input.accessEndsAt ?? null,
      status: input.status,
      questions: input.questions,
    });

    return this.getQuestionPaper(examSubjectId, auth);
  }

  // -------------------------------------------------------------------------
  // 3. Exam Eligibility
  // -------------------------------------------------------------------------

  async listCandidates(examId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }
    return this.repo.listCandidates(examId);
  }

  async generateCandidates(
    examId: number,
    input: z.infer<typeof generateCandidatesSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (exam.is_locked === 1) throw new AppError(409, 'EXAM_LOCKED', 'Examination is locked');

    await this.repo.generateCandidatesFromBatch(
      examId,
      exam.batch_id,
      input?.minAttendancePercent,
      auth.userId,
      nowUtcIso(),
    );
    return this.repo.listCandidates(examId);
  }

  async updateCandidateEligibility(
    examId: number,
    candidateId: number,
    input: z.infer<typeof updateCandidateEligibilitySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (exam.is_locked === 1) throw new AppError(409, 'EXAM_LOCKED', 'Examination is locked');
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }

    const candidate = await this.repo.getCandidateById(candidateId);
    if (!candidate || candidate.exam_id !== examId) {
      throw new AppError(404, 'CANDIDATE_NOT_FOUND', 'Candidate not found for this exam');
    }

    await this.repo.updateCandidateEligibility(
      candidateId,
      input.eligibilityStatus,
      input.reason,
      auth.userId,
      nowUtcIso(),
    );
    return this.repo.getCandidateById(candidateId);
  }

  // -------------------------------------------------------------------------
  // 4. Marks Entry
  // -------------------------------------------------------------------------

  async listMarks(examSubjectId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const es = await this.repo.getExamSubjectById(examSubjectId);
    if (!es) throw new AppError(404, 'EXAM_SUBJECT_NOT_FOUND', 'Exam subject not found');
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatchSubject(auth.teacherId, es.batch_subject_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH_SUBJECT', 'You are not assigned to this subject');
      }
    }

    const rows = await this.repo.listMarksForSubject(es.exam_id, examSubjectId);
    return rows.map((r) => ({
      ...r,
      is_missing: r.id === null || r.status === 'pending',
    }));
  }

  async bulkEnterMarks(
    examSubjectId: number,
    input: z.infer<typeof bulkMarksEntrySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const es = await this.repo.getExamSubjectById(examSubjectId);
    if (!es) throw new AppError(404, 'EXAM_SUBJECT_NOT_FOUND', 'Exam subject not found');

    const exam = await this.repo.getExamById(es.exam_id);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', 'Examination not found');
    if (exam.is_locked === 1) {
      throw new AppError(409, 'EXAM_LOCKED', 'Cannot modify marks on a locked examination');
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatchSubject(auth.teacherId, es.batch_subject_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH_SUBJECT', 'You are not assigned to this subject');
      }
    }

    const now = nowUtcIso();
    const mapped = input.entries.map((entry) => {
      if (entry.status === 'absent') {
        return {
          candidateId: entry.candidateId,
          status: 'absent' as const,
          marks: null,
          theoryMarks: null,
          practicalMarks: null,
          internalMarks: null,
          isExempted: 0,
          isRetest: entry.isRetest ? 1 : 0,
          priorMarkId: entry.priorMarkId ?? null,
          remarks: entry.remarks ?? null,
          enteredBy: auth.userId,
          enteredAt: now,
        };
      }
      if (entry.status === 'exempted') {
        return {
          candidateId: entry.candidateId,
          status: 'pending' as const,
          marks: null,
          theoryMarks: null,
          practicalMarks: null,
          internalMarks: null,
          isExempted: 1,
          isRetest: entry.isRetest ? 1 : 0,
          priorMarkId: entry.priorMarkId ?? null,
          remarks: entry.remarks ?? 'Exempted',
          enteredBy: auth.userId,
          enteredAt: now,
        };
      }

      const hasComponents =
        entry.theoryMarks !== undefined ||
        entry.practicalMarks !== undefined ||
        entry.internalMarks !== undefined;
      const totalMarks =
        entry.marks !== undefined && entry.marks !== null
          ? entry.marks
          : hasComponents
            ? (entry.theoryMarks ?? 0) + (entry.practicalMarks ?? 0) + (entry.internalMarks ?? 0)
            : null;

      if (totalMarks === null || totalMarks < 0 || totalMarks > es.max_marks) {
        throw new AppError(
          400,
          'INVALID_MARKS',
          `Marks for candidate ${entry.candidateId} must be between 0 and ${es.max_marks}`,
        );
      }

      return {
        candidateId: entry.candidateId,
        status: 'scored' as const,
        marks: totalMarks,
        theoryMarks: entry.theoryMarks ?? null,
        practicalMarks: entry.practicalMarks ?? null,
        internalMarks: entry.internalMarks ?? null,
        isExempted: 0,
        isRetest: entry.isRetest ? 1 : 0,
        priorMarkId: entry.priorMarkId ?? null,
        remarks: entry.remarks ?? null,
        enteredBy: auth.userId,
        enteredAt: now,
      };
    });

    await this.repo.upsertMarksBatch(examSubjectId, mapped);
    return this.listMarks(examSubjectId, auth);
  }

  // -------------------------------------------------------------------------
  // 5 & 6. Result Calculation, Workflow, Report Cards & Corrections
  // -------------------------------------------------------------------------

  async listGradingRules() {
    return this.repo.listGradingRules();
  }

  async replaceGradingRules(input: z.infer<typeof upsertGradingRulesSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    await this.repo.replaceGradingRules(
      input.rules.map((r) => ({
        grade: r.grade,
        minPercent: r.minPercent,
        maxPercent: r.maxPercent,
        description: r.description ?? null,
        isPassing: r.isPassing,
      })),
    );
    return this.repo.listGradingRules();
  }

  private async computeExamResults(examId: number) {
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);

    const [rows, rules] = await Promise.all([
      this.repo.getAllMarksForExam(examId),
      this.repo.listGradingRules(),
    ]);

    const byStudent = new Map<
      number,
      {
        candidateId: number;
        enrollmentId: number;
        studentId: number;
        studentName: string;
        admissionNumber: string;
        eligibilityStatus: string;
        attendancePercent: number | null;
        weightedObtained: number;
        weightedMax: number;
        rawObtained: number;
        rawMax: number;
        hasFail: boolean;
        hasPending: boolean;
        subjects: Array<Record<string, unknown>>;
      }
    >();

    for (const r of rows) {
      const st = byStudent.get(r.student_id) ?? {
        candidateId: r.candidate_id,
        enrollmentId: r.enrollment_id,
        studentId: r.student_id,
        studentName: r.student_name,
        admissionNumber: r.admission_number,
        eligibilityStatus: r.eligibility_status,
        attendancePercent: r.attendance_percent,
        weightedObtained: 0,
        weightedMax: 0,
        rawObtained: 0,
        rawMax: 0,
        hasFail: false,
        hasPending: false,
        subjects: [],
      };

      const isExempted = r.is_exempted === 1 || r.eligibility_status === 'exempted';
      const isAbsent = r.mark_status === 'absent';
      const isScored = r.mark_status === 'scored' && r.marks !== null;

      let outcome = 'pending';
      if (isExempted) {
        outcome = 'exempted';
      } else if (isAbsent) {
        outcome = 'absent';
        st.hasFail = true;
        st.weightedMax += r.max_marks * r.weightage;
        st.rawMax += r.max_marks;
      } else if (isScored) {
        const passed = r.marks! >= r.pass_marks;
        outcome = passed ? 'pass' : 'fail';
        if (!passed) st.hasFail = true;
        st.weightedObtained += r.marks! * r.weightage;
        st.weightedMax += r.max_marks * r.weightage;
        st.rawObtained += r.marks!;
        st.rawMax += r.max_marks;
      } else {
        st.hasPending = true;
        st.weightedMax += r.max_marks * r.weightage;
        st.rawMax += r.max_marks;
      }

      const subPercent = isScored
        ? Math.round((r.marks! / r.max_marks) * 10000) / 100
        : null;

      st.subjects.push({
        examSubjectId: r.exam_subject_id,
        subjectId: r.subject_id,
        subjectName: r.subject_name,
        subjectCode: r.subject_code,
        marks: r.marks,
        theoryMarks: r.theory_marks,
        practicalMarks: r.practical_marks,
        internalMarks: r.internal_marks,
        maxMarks: r.max_marks,
        passMarks: r.pass_marks,
        weightage: r.weightage,
        percentage: subPercent,
        outcome,
        isRetest: r.is_retest === 1,
        priorMarkId: r.prior_mark_id,
      });

      byStudent.set(r.student_id, st);
    }

    const cards = Array.from(byStudent.values()).map((st) => {
      const rawPct = st.weightedMax > 0 ? (st.weightedObtained / st.weightedMax) * 100 : 0;
      const finalPct = applyRounding(rawPct, exam.rounding_mode);
      const gradeInfo = matchGrade(finalPct, rules);
      const overallOutcome = st.hasPending
        ? 'pending'
        : st.hasFail || !gradeInfo.isPassing
          ? 'fail'
          : 'pass';

      return {
        ...st,
        totalMarksObtained: Math.round(st.rawObtained * 100) / 100,
        totalMaxMarks: st.rawMax,
        percentage: Math.round(rawPct * 100) / 100,
        roundedPercentage: finalPct,
        grade: gradeInfo.grade,
        outcome: overallOutcome,
        rank: null as number | null,
      };
    });

    // Assign ranks among non-pending students sorted by percentage descending
    const ranked = cards
      .filter((c) => c.outcome !== 'pending')
      .sort((a, b) => b.percentage - a.percentage);

    let currentRank = 0;
    let prevPct: number | null = null;
    ranked.forEach((c, idx) => {
      if (prevPct === null || c.percentage < prevPct) {
        currentRank = idx + 1;
        prevPct = c.percentage;
      }
      c.rank = currentRank;
    });

    return { exam, cards };
  }

  async previewResults(examId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }
    return this.computeExamResults(examId);
  }

  async transitionWorkflow(
    examId: number,
    input: z.infer<typeof examWorkflowActionSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);

    const now = nowUtcIso();
    if (input.action === 'verify') {
      if (exam.is_locked === 1) throw new AppError(409, 'EXAM_LOCKED', 'Exam is locked');
      await this.repo.updateExam(examId, {
        workflow_state: 'verified',
        status: 'completed',
        verified_by: auth.userId,
        verified_at: now,
      });
    } else if (input.action === 'publish') {
      if (exam.is_locked === 1) throw new AppError(409, 'EXAM_LOCKED', 'Exam is locked');
      const subjects = await this.repo.getExamSubjects(examId);
      if (subjects.length === 0) {
        throw new AppError(400, 'NO_EXAM_SUBJECTS', 'Cannot publish an exam with no subjects');
      }
      await this.repo.publishExamResultsBatch(
        examId,
        subjects.map((s) => s.id),
        auth.userId,
        now,
        input.releaseAt ?? now,
      );
    } else if (input.action === 'lock') {
      await this.repo.updateExam(examId, {
        workflow_state: 'locked',
        is_locked: 1,
        locked_by: auth.userId,
        locked_at: now,
      });
    } else if (input.action === 'unlock') {
      await this.repo.updateExam(examId, {
        workflow_state: exam.status === 'published' ? 'published' : 'verified',
        is_locked: 0,
      });
    }

    return this.getExam(examId, auth);
  }

  async correctMark(
    markId: number,
    input: z.infer<typeof correctMarkSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getMarkById(markId);
    if (!existing) throw new AppError(404, 'MARK_NOT_FOUND', `Mark ${markId} not found`);

    const exam = await this.repo.getExamById(existing.exam_id);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', 'Examination not found');
    if (exam.is_locked === 1) {
      throw new AppError(409, 'EXAM_LOCKED', 'Examination is locked; an Admin must unlock it first');
    }

    const es = await this.repo.getExamSubjectById(existing.exam_subject_id);
    if (auth.role === 'TEACHER' && es) {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatchSubject(auth.teacherId, es.batch_subject_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH_SUBJECT', 'You are not assigned to this subject');
      }
    }

    let newMarks: number | null = null;
    let dbStatus: 'scored' | 'absent' | 'pending' = 'scored';
    let isExempted = 0;

    if (input.status === 'absent') {
      dbStatus = 'absent';
    } else if (input.status === 'exempted') {
      dbStatus = 'pending';
      isExempted = 1;
    } else {
      const hasComponents =
        input.theoryMarks !== undefined ||
        input.practicalMarks !== undefined ||
        input.internalMarks !== undefined;
      newMarks =
        input.marks !== undefined && input.marks !== null
          ? input.marks
          : hasComponents
            ? (input.theoryMarks ?? 0) + (input.practicalMarks ?? 0) + (input.internalMarks ?? 0)
            : null;
      if (newMarks === null || newMarks < 0 || newMarks > existing.max_marks) {
        throw new AppError(400, 'INVALID_MARKS', `Marks must be between 0 and ${existing.max_marks}`);
      }
    }

    await this.repo.correctMarkBatch({
      markId,
      examSubjectId: existing.exam_subject_id,
      oldMarks: existing.marks,
      newMarks,
      theoryMarks: input.theoryMarks ?? null,
      practicalMarks: input.practicalMarks ?? null,
      internalMarks: input.internalMarks ?? null,
      status: dbStatus,
      isExempted,
      remarks: input.remarks ?? existing.remarks,
      reason: input.reason,
      actorId: auth.userId,
      changedAt: nowUtcIso(),
      createNewPublicationVersion: exam.status === 'published',
    });

    return this.repo.getMarkById(markId);
  }

  async getReportCards(examId: number, auth: AuthContext, targetStudentId?: number) {
    const exam = await this.repo.getExamById(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);

    if (auth.role === 'STUDENT') {
      if (exam.status !== 'published') {
        throw new AppError(403, 'RESULTS_NOT_PUBLISHED', 'Exam results have not been published yet');
      }
      if (!auth.studentId) {
        throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked');
      }
      if (targetStudentId !== undefined && targetStudentId !== auth.studentId) {
        throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own report card');
      }
    } else if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }

    const { cards } = await this.computeExamResults(examId);
    if (auth.role === 'STUDENT') {
      const own = cards.find((c) => c.studentId === auth.studentId);
      if (!own) throw new AppError(404, 'REPORT_CARD_NOT_FOUND', 'No report card found for student');
      return { exam, reportCard: own };
    }

    if (targetStudentId !== undefined) {
      const one = cards.find((c) => c.studentId === targetStudentId);
      if (!one) throw new AppError(404, 'REPORT_CARD_NOT_FOUND', 'No report card found for student');
      return { exam, reportCard: one };
    }

    return { exam, reportCards: cards };
  }
}
