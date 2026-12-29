import { AppError, nowUtcIso, requireRole, type AuthContext, type Env } from '../../core';
import type { z } from 'zod';
import { LearningRepository } from './repository';
import type {
  createAssignmentSchema,
  createChapterSchema,
  createDoubtReplySchema,
  createDoubtSchema,
  createMaterialSchema,
  createSubmissionSchema,
  createTopicSchema,
  gradeSubmissionSchema,
  listAssignmentsQuerySchema,
  listDoubtsQuerySchema,
  listMaterialsQuerySchema,
  listSubmissionsQuerySchema,
  publishAssignmentSchema,
  publishMaterialSchema,
  returnSubmissionSchema,
  syllabusQuerySchema,
  syllabusSummaryQuerySchema,
  updateAssignmentSchema,
  updateChapterSchema,
  updateMaterialSchema,
  updateTopicSchema,
} from './schemas';
import type {
  DoubtLifecycleStatus,
  DoubtRow,
  EffectiveAssignmentStatus,
  HomeworkRow,
  HomeworkSubmissionRow,
  SubmissionLifecycleStatus,
} from './types';

function computeAssignmentStatus(row: HomeworkRow, nowIso: string): EffectiveAssignmentStatus {
  if (row.is_archived === 1) return 'archived';
  if (row.status === 'closed') return 'closed';
  if (row.status === 'draft') return 'draft';
  if (row.publish_at && row.publish_at > nowIso) return 'scheduled';
  return 'published';
}

function computeSubmissionLifecycle(sub: HomeworkSubmissionRow | null): SubmissionLifecycleStatus {
  if (!sub) return 'pending';
  if (sub.status === 'reviewed') return 'reviewed';
  if (sub.status === 'returned') return 'returned';
  if (sub.attempt > 1) return 'resubmitted';
  if (sub.is_late === 1) return 'late';
  return 'submitted';
}

function computeDoubtLifecycle(row: DoubtRow): DoubtLifecycleStatus {
  if (row.status === 'resolved') return 'resolved';
  return row.is_reopened === 1 ? 'reopened' : 'open';
}

export class LearningService {
  private readonly repo: LearningRepository;

  constructor(private readonly env: Env) {
    this.repo = new LearningRepository(env.DB);
  }

  private async assertTeacherSubjectAccess(auth: AuthContext, subjectId: number): Promise<void> {
    if (auth.role !== 'TEACHER') return;
    if (!auth.teacherId) {
      throw new AppError(403, 'TEACHER_PROFILE_MISSING', 'No teacher profile linked to this user');
    }
    const ok = await this.repo.isTeacherAssignedToSubject(auth.teacherId, subjectId);
    if (!ok) {
      throw new AppError(403, 'FORBIDDEN_SUBJECT', 'You are not assigned to this subject');
    }
  }

  private async assertTeacherBatchSubjectAccess(auth: AuthContext, batchSubjectId: number): Promise<void> {
    if (auth.role !== 'TEACHER') return;
    if (!auth.teacherId) {
      throw new AppError(403, 'TEACHER_PROFILE_MISSING', 'No teacher profile linked to this user');
    }
    const ok = await this.repo.isTeacherAssignedToBatchSubject(auth.teacherId, batchSubjectId);
    if (!ok) {
      throw new AppError(403, 'FORBIDDEN_BATCH_SUBJECT', 'You are not assigned to this batch subject');
    }
  }

  private async resolveTeacherId(auth: AuthContext, subjectId?: number): Promise<number> {
    if (auth.teacherId) return auth.teacherId;
    if (subjectId !== undefined) {
      const assigned = await this.env.DB
        .prepare(
          `SELECT ta.teacher_id
           FROM teacher_assignments ta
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
    if (!fallback) {
      throw new AppError(400, 'NO_TEACHER_RECORD', 'No teacher record exists in the database');
    }
    return fallback.id;
  }

  // -------------------------------------------------------------------------
  // 1. Study Materials
  // -------------------------------------------------------------------------

  async listMaterials(query: z.infer<typeof listMaterialsQuerySchema>, auth: AuthContext) {
    const { rows, total } = await this.repo.listMaterials(query, auth);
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

  async getMaterial(materialId: number, auth: AuthContext) {
    const material = await this.repo.getMaterialById(materialId);
    if (!material) {
      throw new AppError(404, 'MATERIAL_NOT_FOUND', `Study material ${materialId} not found`);
    }
    const batchIds = await this.repo.getMaterialBatchIds(materialId);

    if (auth.role === 'STUDENT') {
      if (material.status !== 'published') {
        throw new AppError(403, 'FORBIDDEN_MATERIAL', 'Material is not published');
      }
      if (!auth.studentId) {
        throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked');
      }
      const enrollments = await this.repo.getStudentActiveEnrollments(auth.studentId);
      const enrolledBatches = new Set(enrollments.map((e) => e.batch_id));
      if (!batchIds.some((bid) => enrolledBatches.has(bid))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'Material is not assigned to your enrolled batch');
      }
    } else if (auth.role === 'TEACHER') {
      await this.assertTeacherSubjectAccess(auth, material.subject_id);
    }

    return { ...material, batchIds };
  }

  async createMaterial(input: z.infer<typeof createMaterialSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (!(await this.repo.subjectExists(input.subjectId))) {
      throw new AppError(404, 'SUBJECT_NOT_FOUND', `Subject ${input.subjectId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, input.subjectId);

    const teacherId = await this.resolveTeacherId(auth, input.subjectId);
    const now = nowUtcIso();
    const status = input.publishNow ? 'published' : 'draft';

    const id = await this.repo.createMaterial({
      subjectId: input.subjectId,
      teacherId,
      courseId: input.courseId ?? null,
      chapterId: input.chapterId ?? null,
      topicId: input.topicId ?? null,
      materialType: input.materialType,
      title: input.title,
      description: input.description ?? null,
      objectKey: input.storageKey ?? null,
      externalUrl: input.externalUrl ?? null,
      fileUrl: input.fileUrl ?? null,
      mimeType: input.mimeType ?? null,
      fileSizeBytes: input.fileSizeBytes ?? null,
      status,
      publishedAt: input.publishNow ? now : null,
      nowIso: now,
      batchIds: input.batchIds,
    });

    return this.getMaterial(id, auth);
  }

  async updateMaterial(
    materialId: number,
    input: z.infer<typeof updateMaterialSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getMaterialById(materialId);
    if (!existing) {
      throw new AppError(404, 'MATERIAL_NOT_FOUND', `Study material ${materialId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, existing.subject_id);

    const fields: Record<string, unknown> = { updated_at: nowUtcIso() };
    if (input.courseId !== undefined) fields.course_id = input.courseId;
    if (input.chapterId !== undefined) fields.chapter_id = input.chapterId;
    if (input.topicId !== undefined) fields.topic_id = input.topicId;
    if (input.materialType !== undefined) fields.material_type = input.materialType;
    if (input.title !== undefined) fields.title = input.title;
    if (input.description !== undefined) fields.description = input.description;
    if (input.fileUrl !== undefined) fields.file_url = input.fileUrl;
    if (input.storageKey !== undefined) fields.object_key = input.storageKey;
    if (input.externalUrl !== undefined) fields.external_url = input.externalUrl;
    if (input.mimeType !== undefined) fields.mime_type = input.mimeType;
    if (input.fileSizeBytes !== undefined) fields.file_size_bytes = input.fileSizeBytes;

    await this.repo.updateMaterial(materialId, fields, input.batchIds);
    return this.getMaterial(materialId, auth);
  }

  async setMaterialStatus(
    materialId: number,
    targetStatus: 'draft' | 'published' | 'archived',
    auth: AuthContext,
    batchIds?: number[],
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getMaterialById(materialId);
    if (!existing) {
      throw new AppError(404, 'MATERIAL_NOT_FOUND', `Study material ${materialId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, existing.subject_id);

    const now = nowUtcIso();
    const fields: Record<string, unknown> = {
      status: targetStatus,
      updated_at: now,
    };
    if (targetStatus === 'published' && !existing.published_at) {
      fields.published_at = now;
    }

    await this.repo.updateMaterial(materialId, fields, batchIds);
    return this.getMaterial(materialId, auth);
  }

  async deleteMaterial(materialId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getMaterialById(materialId);
    if (!existing) {
      throw new AppError(404, 'MATERIAL_NOT_FOUND', `Study material ${materialId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, existing.subject_id);
    await this.repo.softDeleteMaterial(materialId, nowUtcIso());
    return { deleted: true, id: materialId };
  }

  // -------------------------------------------------------------------------
  // 2. Homework & Assignments
  // -------------------------------------------------------------------------

  private formatAssignment(row: HomeworkRow, nowIso: string) {
    let attachments: unknown[] = [];
    if (row.attachments_json) {
      try {
        attachments = JSON.parse(row.attachments_json);
      } catch {
        attachments = [];
      }
    }
    return {
      ...row,
      effective_status: computeAssignmentStatus(row, nowIso),
      allow_late_submission: row.allow_late_submission === 1,
      is_ungraded: row.is_ungraded === 1,
      is_archived: row.is_archived === 1,
      attachments,
    };
  }

  async listAssignments(query: z.infer<typeof listAssignmentsQuerySchema>, auth: AuthContext) {
    const now = nowUtcIso();
    const { rows, total } = await this.repo.listAssignments(query, auth, now);
    return {
      items: rows.map((r) => this.formatAssignment(r, now)),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getAssignment(assignmentId: number, auth: AuthContext) {
    const now = nowUtcIso();
    const row = await this.repo.getAssignmentById(assignmentId);
    if (!row) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found`);
    }

    const effectiveStatus = computeAssignmentStatus(row, now);
    if (auth.role === 'STUDENT') {
      if (effectiveStatus === 'draft' || effectiveStatus === 'scheduled' || effectiveStatus === 'archived') {
        throw new AppError(403, 'FORBIDDEN_ASSIGNMENT', 'Assignment is not available');
      }
      if (!auth.studentId) {
        throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked');
      }
      const enrollment = await this.repo.getStudentEnrollmentForBatch(auth.studentId, row.batch_id);
      if (!enrollment) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not enrolled in this batch');
      }
    } else if (auth.role === 'TEACHER') {
      await this.assertTeacherBatchSubjectAccess(auth, row.batch_subject_id);
    }

    return this.formatAssignment(row, now);
  }

  async createAssignment(input: z.infer<typeof createAssignmentSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const bs = await this.repo.getBatchSubjectInfo(input.batchSubjectId);
    if (!bs) {
      throw new AppError(404, 'BATCH_SUBJECT_NOT_FOUND', `Batch subject ${input.batchSubjectId} not found`);
    }
    await this.assertTeacherBatchSubjectAccess(auth, input.batchSubjectId);

    const teacherId = await this.resolveTeacherId(auth, bs.subject_id);
    const now = nowUtcIso();
    const shouldPublish = Boolean(input.publishNow || input.publishAt);
    const isUngraded = input.maxMarks === null || input.maxMarks === undefined ? 1 : 0;

    const id = await this.repo.createAssignment({
      batchSubjectId: input.batchSubjectId,
      teacherId,
      chapterId: input.chapterId ?? null,
      topicId: input.topicId ?? null,
      title: input.title,
      instructions: input.instructions ?? null,
      objectKey: input.attachments?.[0]?.storageKey ?? null,
      attachmentsJson: input.attachments ? JSON.stringify(input.attachments) : null,
      dueAt: input.dueAt,
      maxMarks: input.maxMarks ?? 10,
      isUngraded,
      allowLateSubmission: input.allowLateSubmission ? 1 : 0,
      publishAt: input.publishAt ?? null,
      publishedAt: shouldPublish ? (input.publishAt ?? now) : null,
      status: shouldPublish ? 'published' : 'draft',
      nowIso: now,
    });

    return this.getAssignment(id, auth);
  }

  async updateAssignment(
    assignmentId: number,
    input: z.infer<typeof updateAssignmentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getAssignmentById(assignmentId);
    if (!existing) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found`);
    }
    await this.assertTeacherBatchSubjectAccess(auth, existing.batch_subject_id);

    const now = nowUtcIso();
    const fields: Record<string, unknown> = { updated_at: now };
    if (input.chapterId !== undefined) fields.chapter_id = input.chapterId;
    if (input.topicId !== undefined) fields.topic_id = input.topicId;
    if (input.title !== undefined) fields.title = input.title;
    if (input.instructions !== undefined) fields.instructions = input.instructions;
    if (input.attachments !== undefined) {
      fields.attachments_json = input.attachments ? JSON.stringify(input.attachments) : null;
      fields.object_key = input.attachments?.[0]?.storageKey ?? null;
    }
    if (input.dueAt !== undefined) fields.due_at = input.dueAt;
    if (input.maxMarks !== undefined) {
      if (input.maxMarks === null) {
        fields.is_ungraded = 1;
      } else {
        fields.is_ungraded = 0;
        fields.max_marks = input.maxMarks;
      }
    }
    if (input.allowLateSubmission !== undefined) {
      fields.allow_late_submission = input.allowLateSubmission ? 1 : 0;
    }
    if (input.publishAt !== undefined) fields.publish_at = input.publishAt;
    if (input.status !== undefined) {
      fields.status = input.status;
      if (input.status === 'published' && !existing.published_at) {
        fields.published_at = now;
      }
    }

    await this.repo.updateAssignment(assignmentId, fields);
    return this.getAssignment(assignmentId, auth);
  }

  async publishAssignment(
    assignmentId: number,
    input: z.infer<typeof publishAssignmentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getAssignmentById(assignmentId);
    if (!existing) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found`);
    }
    await this.assertTeacherBatchSubjectAccess(auth, existing.batch_subject_id);

    const now = nowUtcIso();
    await this.repo.updateAssignment(assignmentId, {
      status: 'published',
      is_archived: 0,
      publish_at: input?.publishAt ?? null,
      published_at: input?.publishAt ?? existing.published_at ?? now,
      updated_at: now,
    });
    return this.getAssignment(assignmentId, auth);
  }

  async archiveAssignment(assignmentId: number, archive: boolean, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getAssignmentById(assignmentId);
    if (!existing) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found`);
    }
    await this.assertTeacherBatchSubjectAccess(auth, existing.batch_subject_id);
    await this.repo.updateAssignment(assignmentId, {
      is_archived: archive ? 1 : 0,
      updated_at: nowUtcIso(),
    });
    return this.getAssignment(assignmentId, auth);
  }

  async deleteAssignment(assignmentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const existing = await this.repo.getAssignmentById(assignmentId);
    if (!existing) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found`);
    }
    await this.assertTeacherBatchSubjectAccess(auth, existing.batch_subject_id);
    await this.repo.updateAssignment(assignmentId, {
      deleted_at: nowUtcIso(),
      updated_at: nowUtcIso(),
    });
    return { deleted: true, id: assignmentId };
  }

  // -------------------------------------------------------------------------
  // 3. Student Submissions
  // -------------------------------------------------------------------------

  async listSubmissions(
    assignmentId: number,
    query: z.infer<typeof listSubmissionsQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const assignment = await this.repo.getAssignmentById(assignmentId);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found`);
    }
    await this.assertTeacherBatchSubjectAccess(auth, assignment.batch_subject_id);

    const { rows, total, summary } = await this.repo.listSubmissionsForAssignment(assignmentId, query);
    return {
      items: rows.map((r) => ({
        ...r,
        lifecycle_status: computeSubmissionLifecycle(r),
      })),
      summary,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async submitAssignment(
    assignmentId: number,
    input: z.infer<typeof createSubmissionSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'STUDENT');
    if (!auth.studentId) {
      throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked to this user');
    }

    const assignment = await this.repo.getAssignmentById(assignmentId);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found`);
    }

    const enrollment = await this.repo.getStudentEnrollmentForBatch(auth.studentId, assignment.batch_id);
    if (!enrollment) {
      throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not enrolled in this assignment batch');
    }

    const now = nowUtcIso();
    const effectiveStatus = computeAssignmentStatus(assignment, now);
    if (effectiveStatus !== 'published') {
      throw new AppError(
        409,
        'ASSIGNMENT_NOT_OPEN',
        `Cannot submit to an assignment with status '${effectiveStatus}'`,
      );
    }

    const isLate = now > assignment.due_at ? 1 : 0;
    if (isLate && assignment.allow_late_submission === 0) {
      throw new AppError(
        409,
        'LATE_SUBMISSION_DISABLED',
        'Deadline has passed and late submissions are not allowed',
      );
    }

    const latest = await this.repo.getLatestSubmissionForEnrollment(assignmentId, enrollment.id);
    if (latest) {
      if (latest.status === 'reviewed') {
        throw new AppError(409, 'SUBMISSION_ALREADY_GRADED', 'Graded submissions cannot be modified');
      }
      if (latest.status === 'submitted') {
        await this.repo.updateSubmissionContent(latest.id, {
          submittedAt: now,
          objectKey: input.storageKey ?? null,
          fileUrl: input.fileUrl ?? null,
          mimeType: input.mimeType ?? null,
          fileSizeBytes: input.fileSizeBytes ?? null,
          answerText: input.answerText ?? null,
          isLate,
        });
        const updated = await this.repo.getSubmissionById(latest.id);
        return { ...updated, lifecycle_status: computeSubmissionLifecycle(updated) };
      }
      // status === 'returned' -> new resubmission attempt
      const newId = await this.repo.createSubmission({
        homeworkId: assignmentId,
        enrollmentId: enrollment.id,
        attempt: latest.attempt + 1,
        submittedAt: now,
        objectKey: input.storageKey ?? null,
        fileUrl: input.fileUrl ?? null,
        mimeType: input.mimeType ?? null,
        fileSizeBytes: input.fileSizeBytes ?? null,
        answerText: input.answerText ?? null,
        isLate,
      });
      const created = await this.repo.getSubmissionById(newId);
      return { ...created, lifecycle_status: computeSubmissionLifecycle(created) };
    }

    const id = await this.repo.createSubmission({
      homeworkId: assignmentId,
      enrollmentId: enrollment.id,
      attempt: 1,
      submittedAt: now,
      objectKey: input.storageKey ?? null,
      fileUrl: input.fileUrl ?? null,
      mimeType: input.mimeType ?? null,
      fileSizeBytes: input.fileSizeBytes ?? null,
      answerText: input.answerText ?? null,
      isLate,
    });
    const created = await this.repo.getSubmissionById(id);
    return { ...created, lifecycle_status: computeSubmissionLifecycle(created) };
  }

  async getSubmission(submissionId: number, auth: AuthContext) {
    const sub = await this.repo.getSubmissionById(submissionId);
    if (!sub) {
      throw new AppError(404, 'SUBMISSION_NOT_FOUND', `Submission ${submissionId} not found`);
    }

    if (auth.role === 'STUDENT') {
      if (sub.student_id !== auth.studentId) {
        throw new AppError(403, 'FORBIDDEN_SUBMISSION', 'You can only view your own submissions');
      }
    } else if (auth.role === 'TEACHER') {
      const assignment = await this.repo.getAssignmentById(sub.homework_id);
      if (assignment) {
        await this.assertTeacherBatchSubjectAccess(auth, assignment.batch_subject_id);
      }
    }

    return { ...sub, lifecycle_status: computeSubmissionLifecycle(sub) };
  }

  async returnSubmission(
    submissionId: number,
    input: z.infer<typeof returnSubmissionSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const sub = await this.repo.getSubmissionById(submissionId);
    if (!sub) {
      throw new AppError(404, 'SUBMISSION_NOT_FOUND', `Submission ${submissionId} not found`);
    }
    const assignment = await this.repo.getAssignmentById(sub.homework_id);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Linked assignment not found');
    }
    await this.assertTeacherBatchSubjectAccess(auth, assignment.batch_subject_id);

    await this.repo.returnSubmission(submissionId, input.feedback, auth.userId, nowUtcIso());
    return this.getSubmission(submissionId, auth);
  }

  async gradeSubmission(
    submissionId: number,
    input: z.infer<typeof gradeSubmissionSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const sub = await this.repo.getSubmissionById(submissionId);
    if (!sub) {
      throw new AppError(404, 'SUBMISSION_NOT_FOUND', `Submission ${submissionId} not found`);
    }
    const assignment = await this.repo.getAssignmentById(sub.homework_id);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Linked assignment not found');
    }
    await this.assertTeacherBatchSubjectAccess(auth, assignment.batch_subject_id);

    if (assignment.is_ungraded === 0) {
      if (input.score === undefined || input.score === null) {
        throw new AppError(400, 'SCORE_REQUIRED', 'Score is required for graded assignments');
      }
      if (input.score < 0 || input.score > assignment.max_marks) {
        throw new AppError(
          400,
          'INVALID_SCORE',
          `Score must be between 0 and ${assignment.max_marks}`,
        );
      }
    }

    await this.repo.gradeSubmission(
      submissionId,
      input.score ?? null,
      input.feedback ?? null,
      auth.userId,
      nowUtcIso(),
    );
    return this.getSubmission(submissionId, auth);
  }

  // -------------------------------------------------------------------------
  // 4. Doubt Management
  // -------------------------------------------------------------------------

  async listDoubts(query: z.infer<typeof listDoubtsQuerySchema>, auth: AuthContext) {
    if (auth.role === 'STUDENT' && query.studentId && query.studentId !== auth.studentId) {
      throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own doubts');
    }
    const { rows, total } = await this.repo.listDoubts(query, auth);
    return {
      items: rows.map((r) => ({ ...r, lifecycle_status: computeDoubtLifecycle(r) })),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  private async assertDoubtAccess(doubt: DoubtRow, auth: AuthContext): Promise<void> {
    if (auth.role === 'STUDENT') {
      if (doubt.student_id !== auth.studentId) {
        throw new AppError(403, 'FORBIDDEN_DOUBT', 'You can only access your own doubt threads');
      }
    } else if (auth.role === 'TEACHER') {
      await this.assertTeacherBatchSubjectAccess(auth, doubt.batch_subject_id);
    }
  }

  async getDoubt(doubtId: number, auth: AuthContext) {
    const doubt = await this.repo.getDoubtById(doubtId);
    if (!doubt) {
      throw new AppError(404, 'DOUBT_NOT_FOUND', `Doubt thread ${doubtId} not found`);
    }
    await this.assertDoubtAccess(doubt, auth);
    const replies = await this.repo.getDoubtReplies(doubtId);
    return {
      ...doubt,
      lifecycle_status: computeDoubtLifecycle(doubt),
      replies,
    };
  }

  async createDoubt(input: z.infer<typeof createDoubtSchema>, auth: AuthContext) {
    requireRole(auth, 'STUDENT');
    if (!auth.studentId) {
      throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked');
    }
    const bs = await this.repo.getBatchSubjectInfo(input.batchSubjectId);
    if (!bs) {
      throw new AppError(404, 'BATCH_SUBJECT_NOT_FOUND', `Batch subject ${input.batchSubjectId} not found`);
    }
    const enrollment = await this.repo.getStudentEnrollmentForBatch(auth.studentId, bs.batch_id);
    if (!enrollment) {
      throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not enrolled in this batch');
    }

    const id = await this.repo.createDoubt({
      enrollmentId: enrollment.id,
      batchSubjectId: input.batchSubjectId,
      chapterId: input.chapterId ?? null,
      topicId: input.topicId ?? null,
      question: input.question,
      fileUrl: input.fileUrl ?? null,
      storageKey: input.storageKey ?? null,
      mimeType: input.mimeType ?? null,
      fileSizeBytes: input.fileSizeBytes ?? null,
      createdAt: nowUtcIso(),
    });
    return this.getDoubt(id, auth);
  }

  async addDoubtReply(
    doubtId: number,
    input: z.infer<typeof createDoubtReplySchema>,
    auth: AuthContext,
  ) {
    const doubt = await this.repo.getDoubtById(doubtId);
    if (!doubt) {
      throw new AppError(404, 'DOUBT_NOT_FOUND', `Doubt thread ${doubtId} not found`);
    }
    await this.assertDoubtAccess(doubt, auth);

    await this.repo.addDoubtReply({
      doubtId,
      authorId: auth.userId,
      reply: input.reply,
      fileUrl: input.fileUrl ?? null,
      storageKey: input.storageKey ?? null,
      mimeType: input.mimeType ?? null,
      fileSizeBytes: input.fileSizeBytes ?? null,
      createdAt: nowUtcIso(),
    });
    return this.getDoubt(doubtId, auth);
  }

  async resolveDoubt(doubtId: number, auth: AuthContext) {
    const doubt = await this.repo.getDoubtById(doubtId);
    if (!doubt) {
      throw new AppError(404, 'DOUBT_NOT_FOUND', `Doubt thread ${doubtId} not found`);
    }
    await this.assertDoubtAccess(doubt, auth);
    if (doubt.status === 'resolved') {
      throw new AppError(409, 'DOUBT_ALREADY_RESOLVED', 'Doubt thread is already resolved');
    }
    await this.repo.resolveDoubt(doubtId, auth.userId, nowUtcIso());
    return this.getDoubt(doubtId, auth);
  }

  async reopenDoubt(doubtId: number, auth: AuthContext) {
    const doubt = await this.repo.getDoubtById(doubtId);
    if (!doubt) {
      throw new AppError(404, 'DOUBT_NOT_FOUND', `Doubt thread ${doubtId} not found`);
    }
    await this.assertDoubtAccess(doubt, auth);
    if (doubt.status === 'open') {
      throw new AppError(409, 'DOUBT_ALREADY_OPEN', 'Doubt thread is already open');
    }
    await this.repo.reopenDoubt(doubtId, auth.userId, nowUtcIso());
    return this.getDoubt(doubtId, auth);
  }

  // -------------------------------------------------------------------------
  // 5. Syllabus & Learning Plan
  // -------------------------------------------------------------------------

  async getSyllabus(query: z.infer<typeof syllabusQuerySchema>) {
    const { chapters, topics } = await this.repo.getSyllabusBySubject(query.subjectId);
    const topicsByChapter = new Map<number, typeof topics>();
    for (const t of topics) {
      const list = topicsByChapter.get(t.chapter_id) ?? [];
      list.push(t);
      topicsByChapter.set(t.chapter_id, list);
    }
    return {
      subjectId: query.subjectId,
      chapters: chapters.map((ch) => ({
        ...ch,
        topics: topicsByChapter.get(ch.id) ?? [],
      })),
    };
  }

  async getSyllabusSummary(query: z.infer<typeof syllabusSummaryQuerySchema>) {
    const rows = await this.repo.getSyllabusSummary(query.subjectId);
    const subjectMap = new Map<
      number,
      {
        subjectId: number;
        subjectName: string;
        totalTopics: number;
        taughtTopics: number;
        inProgressTopics: number;
        completionPercent: number;
        chapters: Array<{
          chapterId: number;
          chapterName: string;
          sequence: number;
          totalTopics: number;
          taughtTopics: number;
          inProgressTopics: number;
          completionPercent: number;
        }>;
      }
    >();

    for (const r of rows) {
      const sub = subjectMap.get(r.subject_id) ?? {
        subjectId: r.subject_id,
        subjectName: r.subject_name,
        totalTopics: 0,
        taughtTopics: 0,
        inProgressTopics: 0,
        completionPercent: 0,
        chapters: [],
      };
      const chPct = r.total_topics > 0 ? Math.round((r.taught_topics / r.total_topics) * 10000) / 100 : 0;
      sub.totalTopics += r.total_topics;
      sub.taughtTopics += r.taught_topics;
      sub.inProgressTopics += r.in_progress_topics;
      sub.chapters.push({
        chapterId: r.chapter_id,
        chapterName: r.chapter_name,
        sequence: r.chapter_sequence,
        totalTopics: r.total_topics,
        taughtTopics: r.taught_topics,
        inProgressTopics: r.in_progress_topics,
        completionPercent: chPct,
      });
      subjectMap.set(r.subject_id, sub);
    }

    const subjects = Array.from(subjectMap.values()).map((s) => ({
      ...s,
      completionPercent:
        s.totalTopics > 0 ? Math.round((s.taughtTopics / s.totalTopics) * 10000) / 100 : 0,
    }));

    return { subjects };
  }

  async createChapter(input: z.infer<typeof createChapterSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (!(await this.repo.subjectExists(input.subjectId))) {
      throw new AppError(404, 'SUBJECT_NOT_FOUND', `Subject ${input.subjectId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, input.subjectId);
    const id = await this.repo.createChapter({
      subjectId: input.subjectId,
      name: input.name,
      sequence: input.sequence,
      description: input.description ?? null,
      plannedCompletionDate: input.plannedCompletionDate ?? null,
    });
    return this.repo.getChapterById(id);
  }

  async updateChapter(
    chapterId: number,
    input: z.infer<typeof updateChapterSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const chapter = await this.repo.getChapterById(chapterId);
    if (!chapter) {
      throw new AppError(404, 'CHAPTER_NOT_FOUND', `Syllabus chapter ${chapterId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, chapter.subject_id);

    const fields: Record<string, unknown> = {};
    if (input.name !== undefined) fields.name = input.name;
    if (input.sequence !== undefined) fields.sequence = input.sequence;
    if (input.description !== undefined) fields.description = input.description;
    if (input.plannedCompletionDate !== undefined) {
      fields.planned_completion_date = input.plannedCompletionDate;
    }

    await this.repo.updateChapter(chapterId, fields);
    return this.repo.getChapterById(chapterId);
  }

  async deleteChapter(chapterId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const chapter = await this.repo.getChapterById(chapterId);
    if (!chapter) {
      throw new AppError(404, 'CHAPTER_NOT_FOUND', `Syllabus chapter ${chapterId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, chapter.subject_id);
    await this.repo.deleteChapter(chapterId);
    return { deleted: true, id: chapterId };
  }

  async createTopic(input: z.infer<typeof createTopicSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const chapter = await this.repo.getChapterById(input.chapterId);
    if (!chapter) {
      throw new AppError(404, 'CHAPTER_NOT_FOUND', `Syllabus chapter ${input.chapterId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, chapter.subject_id);

    const id = await this.repo.createTopic({
      chapterId: input.chapterId,
      name: input.name,
      sequence: input.sequence,
      learningObjective: input.learningObjective ?? null,
      plannedCompletionDate: input.plannedCompletionDate ?? null,
    });
    return this.repo.getTopicWithSubject(id);
  }

  async updateTopic(topicId: number, input: z.infer<typeof updateTopicSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const topic = await this.repo.getTopicWithSubject(topicId);
    if (!topic) {
      throw new AppError(404, 'TOPIC_NOT_FOUND', `Syllabus topic ${topicId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, topic.subject_id);

    const fields: Record<string, unknown> = {};
    if (input.name !== undefined) fields.name = input.name;
    if (input.sequence !== undefined) fields.sequence = input.sequence;
    if (input.learningObjective !== undefined) fields.learning_objective = input.learningObjective;
    if (input.plannedCompletionDate !== undefined) {
      fields.planned_completion_date = input.plannedCompletionDate;
    }
    if (input.status !== undefined) {
      fields.status = input.status;
      if (input.status === 'taught') {
        fields.completed_at = nowUtcIso();
        fields.taught_by = auth.userId;
      } else {
        fields.completed_at = null;
        fields.taught_by = null;
      }
    }

    await this.repo.updateTopic(topicId, fields);
    return this.repo.getTopicWithSubject(topicId);
  }

  async deleteTopic(topicId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const topic = await this.repo.getTopicWithSubject(topicId);
    if (!topic) {
      throw new AppError(404, 'TOPIC_NOT_FOUND', `Syllabus topic ${topicId} not found`);
    }
    await this.assertTeacherSubjectAccess(auth, topic.subject_id);
    await this.repo.deleteTopic(topicId);
    return { deleted: true, id: topicId };
  }

  // -------------------------------------------------------------------------
  // 6. Student Resource Access (Dashboard Feed)
  // -------------------------------------------------------------------------

  async getStudentDashboard(auth: AuthContext) {
    requireRole(auth, 'STUDENT');
    if (!auth.studentId) {
      throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked to this user');
    }

    const now = nowUtcIso();
    const assignments = await this.repo.getStudentDashboardAssignments(auth.studentId, now);

    const pendingOrOverdueCount = assignments.filter(
      (a) => !a.submission_id || a.submission_status === 'returned',
    ).length;

    const materialsRes = await this.repo.listMaterials({ page: 1, limit: 10 }, auth);
    const doubtsRes = await this.repo.listDoubts({ page: 1, limit: 10 }, auth);

    const enrolledSubjectIds = await this.repo.getStudentEnrolledSubjects(auth.studentId);
    const allSummary = await this.getSyllabusSummary({});
    const syllabusProgress = allSummary.subjects.filter((s) =>
      enrolledSubjectIds.includes(s.subjectId),
    );

    return {
      upcomingAssignments: assignments.map((a) => ({
        ...a,
        submission_lifecycle: a.submission_id
          ? a.submission_status === 'reviewed'
            ? 'reviewed'
            : a.submission_status === 'returned'
              ? 'returned'
              : (a.submission_attempt ?? 1) > 1
                ? 'resubmitted'
                : a.is_late === 1
                  ? 'late'
                  : 'submitted'
          : 'pending',
      })),
      pendingOrOverdueCount,
      recentMaterials: materialsRes.rows,
      recentDoubts: doubtsRes.rows.map((d) => ({
        ...d,
        lifecycle_status: computeDoubtLifecycle(d),
      })),
      syllabusProgress,
    };
  }
}
