import { AppError, getKolkataDateString, nowUtcIso, requireRole, type AuthContext, type Env } from '../../core';
import {
  addDocumentSchema,
  assignBatchSchema,
  guardianInputSchema,
  listHistoryQuerySchema,
  listStudentsQuerySchema,
  transferBatchSchema,
  updateGuardianSchema,
  updateLoginStatusSchema,
  updateStudentProfileSchema,
  updateStudentStatusSchema,
  withdrawStudentSchema,
} from './schemas';
import { StudentsRepository } from './repository';
import type { GuardianRow, StudentProfileRow } from './types';

function paginationMeta(total: number, page: number, limit: number) {
  return { total, page, limit, totalPages: Math.ceil(total / limit) };
}

function formatGuardian(guardian: GuardianRow) {
  return {
    id: guardian.id,
    name: guardian.name,
    email: guardian.email,
    phone: guardian.phone,
    relationship: guardian.relationship,
    isPrimary: guardian.is_primary === 1,
    verifiedAt: guardian.verified_at,
    whatsappOptIn: guardian.whatsapp_opt_in === 1,
  };
}

function formatProfile(row: StudentProfileRow) {
  return {
    id: row.id,
    userId: row.user_id,
    admissionNumber: row.admission_number,
    name: row.name,
    personalInformation: {
      fullName: row.user_full_name,
      email: row.user_email,
      phone: row.user_phone,
      profileImageUrl: row.user_profile_image_url,
      school: row.school,
      board: row.board,
    },
    status: row.status,
    login: {
      status: row.user_status,
      lastLoginAt: row.user_last_login_at,
      createdAt: row.user_created_at,
    },
    primaryWhatsappNumber: row.primary_guardian_phone,
    whatsappNotificationsEnabled:
      row.primary_guardian_whatsapp_opt_in === 1 && row.primary_guardian_phone !== null,
    academicSummary: {
      enrollmentId: row.active_enrollment_id,
      batchId: row.active_batch_id,
      batchName: row.active_batch_name,
      courseName: row.active_course_name,
      academicYearName: row.active_academic_year_name,
    },
    documentCount: row.document_count,
  };
}

export class StudentsService {
  private readonly repo: StudentsRepository;

  constructor(env: Env) {
    this.repo = new StudentsRepository(env.DB);
  }

  async list(query: ReturnType<typeof listStudentsQuerySchema.parse>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const { rows, total } = await this.repo.listStudents(query);
    return { items: rows.map(formatProfile), meta: paginationMeta(total, query.page, query.limit) };
  }

  async get(studentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    this.assertSelfAccess(auth, studentId);
    const student = await this.requireStudent(studentId);
    const [guardians, academicRecords, documents] = await Promise.all([
      this.repo.listGuardians(studentId),
      this.repo.listAcademicRecords(studentId),
      this.repo.listDocuments(studentId),
    ]);
    return {
      ...formatProfile(student),
      guardians: guardians.map(formatGuardian),
      academicRecords,
      documents,
    };
  }

  async getOwnProfile(auth: AuthContext) {
    requireRole(auth, 'STUDENT');
    if (auth.studentId === null) {
      throw new AppError(404, 'STUDENT_PROFILE_NOT_FOUND', 'No student profile is linked to this account');
    }
    return this.get(auth.studentId, auth);
  }

  async updateProfile(studentId: number, input: ReturnType<typeof updateStudentProfileSchema.parse>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const existing = await this.requireStudent(studentId);
    if (input.email && (await this.repo.emailExists(input.email, existing.user_id))) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', `Email ${input.email} is already registered`);
    }
    const studentFields: Record<string, string | null> = {};
    const userFields: Record<string, string | null> = { updated_at: nowUtcIso() };
    if (input.fullName !== undefined) {
      studentFields.name = input.fullName;
      userFields.full_name = input.fullName;
    }
    if (input.school !== undefined) studentFields.school = input.school;
    if (input.board !== undefined) studentFields.board = input.board;
    if (input.email !== undefined) userFields.email = input.email;
    if (input.phone !== undefined) userFields.phone = input.phone;
    if (input.profileImageUrl !== undefined) userFields.profile_image_url = input.profileImageUrl;
    await this.repo.updateProfile(studentId, existing.user_id, studentFields, userFields, {
      actorId: auth.userId,
      reason: input.reason ?? null,
      createdAt: nowUtcIso(),
    });
    return this.get(studentId, auth);
  }

  async updateStudentStatus(studentId: number, input: ReturnType<typeof updateStudentStatusSchema.parse>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    await this.requireStudent(studentId);
    await this.repo.updateStudentStatus(studentId, input.status, {
      actorId: auth.userId,
      reason: input.reason ?? null,
      createdAt: nowUtcIso(),
    });
    return this.get(studentId, auth);
  }

  async updateLoginStatus(studentId: number, input: ReturnType<typeof updateLoginStatusSchema.parse>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const student = await this.requireStudent(studentId);
    const now = nowUtcIso();
    await this.repo.updateLoginStatus(student.user_id, studentId, input.status, {
      actorId: auth.userId,
      reason: input.reason ?? null,
      createdAt: now,
    });
    const updated = await this.requireStudent(studentId);
    return {
      studentId,
      status: updated.user_status,
      lastLoginAt: updated.user_last_login_at,
      createdAt: updated.user_created_at,
    };
  }

  async addGuardian(studentId: number, input: ReturnType<typeof guardianInputSchema.parse>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    await this.requireStudent(studentId);
    const guardians = await this.repo.listGuardians(studentId);
    const duplicate = guardians.find(
      (g) =>
        g.name.trim().toLowerCase() === input.name.trim().toLowerCase() &&
        (g.phone ?? null) === (input.phone ?? null),
    );
    if (duplicate) {
      throw new AppError(409, 'GUARDIAN_DUPLICATE', 'A guardian with the same name and phone is already linked to this student');
    }
    const isPrimary = input.isPrimary || guardians.length === 0;
    await this.repo.addGuardian({
      studentId,
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      verifiedAt: input.verifiedAt ?? null,
      whatsappOptIn: input.whatsappOptIn,
      relationship: input.relationship,
      isPrimary,
    });
    await this.repo.insertAudit(studentId, 'guardian_added', {
      actorId: auth.userId,
      reason: isPrimary ? 'Primary guardian contact' : null,
      createdAt: nowUtcIso(),
    });
    return (await this.repo.listGuardians(studentId)).map(formatGuardian);
  }

  async updateGuardian(
    studentId: number,
    guardianId: number,
    input: ReturnType<typeof updateGuardianSchema.parse>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const current = await this.repo.getGuardian(studentId, guardianId);
    if (!current) {
      throw new AppError(404, 'GUARDIAN_NOT_FOUND', `Guardian ${guardianId} is not linked to student ${studentId}`);
    }
    const nextOptIn = input.whatsappOptIn ?? current.whatsapp_opt_in === 1;
    const nextPhone = input.phone !== undefined ? input.phone : current.phone;
    const nextVerifiedAt = input.verifiedAt !== undefined ? input.verifiedAt : current.verified_at;
    if (nextOptIn && (!nextPhone || !nextVerifiedAt)) {
      throw new AppError(400, 'WHATSAPP_OPT_IN_INVALID', 'whatsappOptIn requires both phone and verifiedAt to be set');
    }
    if (input.isPrimary === false && current.is_primary === 1) {
      const guardians = await this.repo.listGuardians(studentId);
      if (!guardians.some((guardian) => guardian.id !== guardianId && guardian.is_primary === 1)) {
        throw new AppError(400, 'PRIMARY_GUARDIAN_REQUIRED', 'A student with guardians must have one primary contact');
      }
    }

    const fields: Record<string, string | number | null> = {};
    if (input.name !== undefined) fields.name = input.name;
    if (input.email !== undefined) fields.email = input.email;
    if (input.phone !== undefined) fields.phone = input.phone;
    if (input.verifiedAt !== undefined) fields.verified_at = input.verifiedAt;
    if (input.whatsappOptIn !== undefined) fields.whatsapp_opt_in = input.whatsappOptIn ? 1 : 0;
    await this.repo.updateGuardian(studentId, guardianId, fields, input.relationship, input.isPrimary);
    await this.repo.insertAudit(studentId, 'guardian_updated', {
      actorId: auth.userId,
      reason: null,
      createdAt: nowUtcIso(),
    });
    const updated = await this.repo.getGuardian(studentId, guardianId);
    return updated ? formatGuardian(updated) : null;
  }

  async listDocuments(studentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    this.assertSelfAccess(auth, studentId);
    await this.requireStudent(studentId);
    return this.repo.listDocuments(studentId);
  }

  async addDocument(studentId: number, input: ReturnType<typeof addDocumentSchema.parse>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    await this.requireStudent(studentId);
    const id = await this.repo.addDocument(studentId, input.documentType, input.objectKey, nowUtcIso(), auth.userId);
    return this.repo.getDocument(id);
  }

  async deleteDocument(documentId: number, reason: string | null, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const document = await this.repo.getDocument(documentId);
    if (!document) throw new AppError(404, 'DOCUMENT_NOT_FOUND', `Document ${documentId} not found`);
    await this.repo.deleteDocument(document, { actorId: auth.userId, reason, createdAt: nowUtcIso() });
    return { deleted: true, id: documentId, studentId: document.student_id };
  }

  async listHistory(
    studentId: number,
    query: ReturnType<typeof listHistoryQuerySchema.parse>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    this.assertSelfAccess(auth, studentId);
    await this.requireStudent(studentId);
    const result = await this.repo.listHistory({ studentId, ...query });
    return {
      items: result.rows,
      meta: paginationMeta(result.total, query.page, query.limit),
    };
  }

  async assignBatch(
    studentId: number,
    input: ReturnType<typeof assignBatchSchema.parse>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const student = await this.requireStudent(studentId);
    if (student.status !== 'active') {
      throw new AppError(409, 'STUDENT_NOT_ACTIVE', `Only active students can be assigned a batch (current: ${student.status})`);
    }
    const batch = await this.repo.getBatchSeatInfo(input.batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.batchId} not found`);
    if (batch.status !== 'active') throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${batch.name} is archived`);
    if (batch.available_seats <= 0) {
      throw new AppError(409, 'BATCH_CAPACITY_FULL', `Batch ${batch.name} has no available seats`);
    }
    if (await this.repo.hasActiveEnrollmentInBatch(studentId, input.batchId)) {
      throw new AppError(409, 'ALREADY_ENROLLED_IN_BATCH', 'Student already has an active enrollment in this batch');
    }
    const startDate = input.startDate ?? getKolkataDateString();
    const enrollmentId = await this.repo.assignBatchAtomic({
      studentId,
      batchId: input.batchId,
      startDate,
      audit: { actorId: auth.userId, reason: input.reason ?? null, createdAt: nowUtcIso() },
    });
    if (enrollmentId === null) {
      throw new AppError(409, 'ALLOCATION_CONFLICT', 'Batch capacity or enrollment changed; please retry');
    }
    return { enrollmentId, studentId, batchId: input.batchId, startDate, status: 'active' as const };
  }

  async transferBatch(
    studentId: number,
    enrollmentId: number,
    input: ReturnType<typeof transferBatchSchema.parse>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    await this.requireStudent(studentId);
    const enrollment = await this.repo.getEnrollmentForStudent(studentId, enrollmentId);
    if (!enrollment) {
      throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${enrollmentId} not found for student ${studentId}`);
    }
    if (enrollment.status !== 'active') {
      throw new AppError(409, 'ENROLLMENT_NOT_ACTIVE', `Only active enrollments can be transferred (current: ${enrollment.status})`);
    }
    if (enrollment.batch_id === input.newBatchId) {
      throw new AppError(400, 'SAME_BATCH_TRANSFER', 'Destination batch must differ from current batch');
    }
    const targetBatch = await this.repo.getBatchSeatInfo(input.newBatchId);
    if (!targetBatch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.newBatchId} not found`);
    if (targetBatch.status !== 'active') {
      throw new AppError(409, 'BATCH_ARCHIVED', `Destination batch ${targetBatch.name} is archived`);
    }
    if (targetBatch.available_seats <= 0) {
      throw new AppError(409, 'BATCH_CAPACITY_FULL', `Destination batch ${targetBatch.name} has no available seats`);
    }
    if (await this.repo.hasActiveEnrollmentInBatch(studentId, input.newBatchId)) {
      throw new AppError(409, 'ALREADY_ENROLLED_IN_BATCH', 'Student is already active in destination batch');
    }
    const effectiveDate = input.effectiveDate ?? getKolkataDateString();
    if (effectiveDate < enrollment.start_date) {
      throw new AppError(400, 'INVALID_TRANSFER_DATE', `effectiveDate cannot precede enrollment start_date (${enrollment.start_date})`);
    }
    const newEnrollmentId = await this.repo.transferBatchAtomic({
      studentId,
      oldEnrollmentId: enrollmentId,
      oldBatchId: enrollment.batch_id,
      newBatchId: input.newBatchId,
      effectiveDate,
      reason: input.reason,
      actorId: auth.userId,
      now: nowUtcIso(),
    });
    if (newEnrollmentId === null) {
      throw new AppError(409, 'TRANSFER_CONFLICT', 'Destination batch capacity or enrollment state changed; please retry');
    }
    return {
      studentId,
      previousEnrollmentId: enrollmentId,
      newEnrollmentId,
      newBatchId: input.newBatchId,
      effectiveDate,
    };
  }

  async withdrawStudent(
    studentId: number,
    input: ReturnType<typeof withdrawStudentSchema.parse>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const student = await this.requireStudent(studentId);
    await this.repo.withdrawStudent({
      studentId,
      userId: student.user_id,
      endDate: input.endDate ?? getKolkataDateString(),
      deactivateLogin: input.deactivateLogin,
      audit: { actorId: auth.userId, reason: input.reason, createdAt: nowUtcIso() },
    });
    return this.get(studentId, auth);
  }

  private async requireStudent(studentId: number): Promise<StudentProfileRow> {
    const student = await this.repo.getStudent(studentId);
    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);
    return student;
  }

  private assertSelfAccess(auth: AuthContext, studentId: number): void {
    if (auth.role === 'STUDENT' && auth.studentId !== studentId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own student data');
    }
  }
}
