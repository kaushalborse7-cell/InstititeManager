import { AppError, getKolkataDateString, nowUtcIso, requireRole, type AuthContext, type Env } from '../../core';
import type { z } from 'zod';
import { buildAdmissionConfirmationPdf } from './pdf';
import { AdmissionsRepository } from './repository';
import type {
  addDocumentSchema,
  cancelAdmissionSchema,
  confirmAdmissionSchema,
  createAdmissionFormSchema,
  createDemoSchema,
  createEnquirySchema,
  createEnrollmentSchema,
  createFollowupSchema,
  createRegistrationSchema,
  deleteDocumentSchema,
  guardianInputSchema,
  listAdmissionFormsQuerySchema,
  listBatchAvailabilityQuerySchema,
  listDemosQuerySchema,
  listEnquiriesQuerySchema,
  listEnrollmentsQuerySchema,
  listFollowupsQuerySchema,
  listRegistrationsQuerySchema,
  transferEnrollmentSchema,
  updateAdmissionFormSchema,
  updateDemoSchema,
  updateEnquirySchema,
  updateEnrollmentStatusSchema,
  updateFollowupSchema,
  updateGuardianSchema,
  updateRegistrationSchema,
  verifyDocumentSchema,
} from './schemas';
import type { GuardianRow } from './types';

function formatGuardian(row: GuardianRow) {
  return {
    ...row,
    whatsapp_opt_in: row.whatsapp_opt_in === 1,
    is_primary: row.is_primary === 1,
  };
}

function buildPaginationMeta(total: number, page: number, limit: number) {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export class AdmissionsService {
  private readonly repo: AdmissionsRepository;

  constructor(private readonly env: Env) {
    this.repo = new AdmissionsRepository(env.DB);
  }

  // -------------------------------------------------------------------------
  // 1. Admission Enquiries
  // -------------------------------------------------------------------------

  async listEnquiries(query: z.infer<typeof listEnquiriesQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const { rows, total, statusCounts } = await this.repo.listEnquiries(query);
    return {
      items: rows,
      statusCounts,
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async getEnquiry(enquiryId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const enquiry = await this.repo.getEnquiryById(enquiryId);
    if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', `Enquiry ${enquiryId} not found`);

    const [followups, demos, auditLogs] = await Promise.all([
      this.repo.getFollowupsForEnquiry(enquiryId),
      this.repo.getDemosForEnquiry(enquiryId),
      this.repo.listAuditLogs('enquiry', enquiryId),
    ]);

    return { ...enquiry, followups, demos, auditLogs };
  }

  async createEnquiry(input: z.infer<typeof createEnquirySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');

    if (!(await this.repo.courseExists(input.courseId))) {
      throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${input.courseId} not found`);
    }

    const branchId = input.branchId ?? (await this.repo.getDefaultBranchId());
    if (!branchId) {
      throw new AppError(400, 'NO_BRANCH_AVAILABLE', 'No branch record exists in the database');
    }
    if (input.branchId !== undefined && !(await this.repo.branchExists(input.branchId))) {
      throw new AppError(404, 'BRANCH_NOT_FOUND', `Branch ${input.branchId} not found`);
    }

    const now = nowUtcIso();
    const id = await this.repo.createEnquiry({
      name: input.name,
      courseId: input.courseId,
      branchId,
      source: input.source,
      status: input.status,
      createdAt: now,
    });

    await this.repo.insertAuditLog({
      actorId: auth.userId,
      entityType: 'enquiry',
      entityId: id,
      action: 'created',
      reason: `Source: ${input.source}`,
      createdAt: now,
    });

    return this.getEnquiry(id, auth);
  }

  async updateEnquiry(
    enquiryId: number,
    input: z.infer<typeof updateEnquirySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getEnquiryById(enquiryId);
    if (!existing) throw new AppError(404, 'ENQUIRY_NOT_FOUND', `Enquiry ${enquiryId} not found`);

    if (input.courseId !== undefined && !(await this.repo.courseExists(input.courseId))) {
      throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${input.courseId} not found`);
    }
    if (input.branchId !== undefined && !(await this.repo.branchExists(input.branchId))) {
      throw new AppError(404, 'BRANCH_NOT_FOUND', `Branch ${input.branchId} not found`);
    }
    if (existing.status === 'converted' && input.status && input.status !== 'converted') {
      throw new AppError(
        409,
        'ENQUIRY_ALREADY_CONVERTED',
        'Converted enquiry status cannot be reverted',
      );
    }

    const fields: Record<string, unknown> = {};
    if (input.name !== undefined) fields.name = input.name;
    if (input.courseId !== undefined) fields.course_id = input.courseId;
    if (input.branchId !== undefined) fields.branch_id = input.branchId;
    if (input.source !== undefined) fields.source = input.source;
    if (input.status !== undefined) fields.status = input.status;

    await this.repo.updateEnquiry(enquiryId, fields);
    await this.repo.insertAuditLog({
      actorId: auth.userId,
      entityType: 'enquiry',
      entityId: enquiryId,
      action: input.status ? `status_${input.status}` : 'updated',
      reason: input.reason ?? null,
      createdAt: nowUtcIso(),
    });

    return this.getEnquiry(enquiryId, auth);
  }

  async closeEnquiry(enquiryId: number, reason: string | null, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getEnquiryById(enquiryId);
    if (!existing) throw new AppError(404, 'ENQUIRY_NOT_FOUND', `Enquiry ${enquiryId} not found`);
    if (existing.status === 'converted') {
      throw new AppError(409, 'ENQUIRY_ALREADY_CONVERTED', 'Converted enquiry cannot be closed');
    }
    if (existing.status === 'closed') {
      throw new AppError(409, 'ENQUIRY_ALREADY_CLOSED', 'Enquiry is already closed');
    }

    await this.repo.closeEnquiryWithAudit(enquiryId, auth.userId, reason, nowUtcIso());
    return this.getEnquiry(enquiryId, auth);
  }

  // -------------------------------------------------------------------------
  // 2. Enquiry Follow-ups
  // -------------------------------------------------------------------------

  async listFollowups(query: z.infer<typeof listFollowupsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const nowIso = nowUtcIso();
    const { rows, total } = await this.repo.listFollowups({
      ...query,
      nowIso,
    });
    return {
      items: rows.map((r) => ({
        ...r,
        is_overdue: r.status === 'pending' && r.due_at < nowIso,
      })),
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async createFollowup(
    enquiryId: number,
    input: z.infer<typeof createFollowupSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const enquiry = await this.repo.getEnquiryById(enquiryId);
    if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', `Enquiry ${enquiryId} not found`);
    if (enquiry.status === 'closed') {
      throw new AppError(409, 'ENQUIRY_CLOSED', 'Cannot schedule follow-up for a closed enquiry');
    }

    const ownerId = input.ownerId ?? auth.userId;
    if (!(await this.repo.userExists(ownerId))) {
      throw new AppError(404, 'USER_NOT_FOUND', `Owner user ${ownerId} not found`);
    }

    const id = await this.repo.createFollowup({
      enquiryId,
      ownerId,
      dueAt: input.dueAt,
      status: input.status,
      remarks: input.remarks ?? null,
      promoteEnquiryFromNew: enquiry.status === 'new',
    });

    const created = await this.repo.getFollowupById(id);
    if (!created) throw new AppError(500, 'FOLLOWUP_CREATE_FAILED', 'Unable to load created follow-up');
    return created;
  }

  async updateFollowup(
    followupId: number,
    input: z.infer<typeof updateFollowupSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getFollowupById(followupId);
    if (!existing) throw new AppError(404, 'FOLLOWUP_NOT_FOUND', `Follow-up ${followupId} not found`);

    if (input.ownerId !== undefined && !(await this.repo.userExists(input.ownerId))) {
      throw new AppError(404, 'USER_NOT_FOUND', `Owner user ${input.ownerId} not found`);
    }

    const fields: Record<string, unknown> = {};
    if (input.ownerId !== undefined) fields.owner_id = input.ownerId;
    if (input.dueAt !== undefined) fields.due_at = input.dueAt;
    if (input.status !== undefined) fields.status = input.status;
    if (input.remarks !== undefined) fields.remarks = input.remarks;

    await this.repo.updateFollowup(followupId, fields);
    return this.repo.getFollowupById(followupId);
  }

  // -------------------------------------------------------------------------
  // 3. Demo Lecture Booking
  // -------------------------------------------------------------------------

  async listDemos(query: z.infer<typeof listDemosQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const { rows, total } = await this.repo.listDemos(query, auth);
    return {
      items: rows,
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async createDemo(input: z.infer<typeof createDemoSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const enquiry = await this.repo.getEnquiryById(input.enquiryId);
    if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', `Enquiry ${input.enquiryId} not found`);
    if (enquiry.status === 'closed') {
      throw new AppError(409, 'ENQUIRY_CLOSED', 'Cannot book a demo lecture for a closed enquiry');
    }

    const batch = await this.repo.getBatchWithSeats(input.batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.batchId} not found`);
    if (batch.batch_status !== 'active') {
      throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${input.batchId} is archived and cannot accept demos`);
    }

    const id = await this.repo.createDemo({
      enquiryId: input.enquiryId,
      batchId: input.batchId,
      scheduledAt: input.scheduledAt,
      status: input.status,
      promoteEnquiryToDemo: input.promoteEnquiryToDemo,
    });

    await this.repo.insertAuditLog({
      actorId: auth.userId,
      entityType: 'enquiry',
      entityId: input.enquiryId,
      action: 'demo_booked',
      reason: `Batch ${batch.batch_name} at ${input.scheduledAt}`,
      createdAt: nowUtcIso(),
    });

    return this.repo.getDemoById(id);
  }

  async updateDemo(demoId: number, input: z.infer<typeof updateDemoSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getDemoById(demoId);
    if (!existing) throw new AppError(404, 'DEMO_NOT_FOUND', `Demo booking ${demoId} not found`);

    if (input.batchId !== undefined) {
      const batch = await this.repo.getBatchWithSeats(input.batchId);
      if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.batchId} not found`);
      if (batch.batch_status !== 'active') {
        throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${input.batchId} is archived`);
      }
    }

    const fields: Record<string, unknown> = {};
    if (input.batchId !== undefined) fields.batch_id = input.batchId;
    if (input.scheduledAt !== undefined) fields.scheduled_at = input.scheduledAt;
    if (input.status !== undefined) fields.status = input.status;

    await this.repo.updateDemo(demoId, fields);
    return this.repo.getDemoById(demoId);
  }

  // -------------------------------------------------------------------------
  // 4. Student Registration & Guardians
  // -------------------------------------------------------------------------

  async listRegistrations(query: z.infer<typeof listRegistrationsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const { rows, total } = await this.repo.listRegistrations(query);
    return {
      items: rows,
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async getRegistration(studentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    if (auth.role === 'STUDENT' && auth.studentId !== studentId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own student registration');
    }

    const student = await this.repo.getStudentRegistrationById(studentId);
    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);

    const [guardians, enrollments, documents, admissions, transfers] = await Promise.all([
      this.repo.listGuardiansForStudent(studentId),
      this.repo.getEnrollmentsForStudent(studentId),
      this.repo.listStudentDocuments(studentId),
      this.repo.getAdmissionsForStudent(studentId),
      this.repo.getTransfersForStudent(studentId),
    ]);

    return {
      ...student,
      guardians: guardians.map(formatGuardian),
      enrollments,
      documents,
      admissions,
      transfers,
    };
  }

  async createRegistration(input: z.infer<typeof createRegistrationSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');

    const studentRoleId = await this.repo.getStudentRoleId();
    if (!studentRoleId) {
      throw new AppError(500, 'STUDENT_ROLE_MISSING', "Role 'student' is not configured in roles table");
    }

    if (input.email && (await this.repo.emailExists(input.email))) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', `Email ${input.email} is already registered`);
    }
    if (input.firebaseUid && (await this.repo.firebaseUidExists(input.firebaseUid))) {
      throw new AppError(409, 'FIREBASE_UID_EXISTS', 'Firebase UID is already linked to another user');
    }

    const primaryCount = (input.guardians ?? []).filter((g) => g.isPrimary).length;
    if (primaryCount > 1) {
      throw new AppError(
        400,
        'MULTIPLE_PRIMARY_GUARDIANS',
        'Only one guardian can be marked as primary per student',
      );
    }

    const year = getKolkataDateString().slice(0, 4);
    const admissionNumber =
      input.admissionNumber ?? (await this.repo.generateNextAdmissionNumber(year));

    if (input.admissionNumber && (await this.repo.admissionNumberExists(input.admissionNumber))) {
      throw new AppError(
        409,
        'ADMISSION_NUMBER_EXISTS',
        `Admission number ${input.admissionNumber} is already in use`,
      );
    }

    const now = nowUtcIso();
    const { studentId } = await this.repo.createStudentAccount({
      roleId: studentRoleId,
      firebaseUid: input.firebaseUid ?? null,
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      profileImageUrl: input.profileImageUrl ?? null,
      admissionNumber,
      school: input.school ?? null,
      board: input.board ?? null,
      now,
    });

    if (input.guardians && input.guardians.length > 0) {
      for (let i = 0; i < input.guardians.length; i += 1) {
        const g = input.guardians[i];
        await this.repo.addGuardianForStudent({
          studentId,
          name: g.name,
          email: g.email ?? null,
          phone: g.phone ?? null,
          relationship: g.relationship,
          isPrimary: primaryCount === 0 ? i === 0 : g.isPrimary,
          whatsappOptIn: g.whatsappOptIn,
          verifiedAt: g.verifiedAt ?? null,
        });
      }
    }

    await this.repo.insertAuditLog({
      actorId: auth.userId,
      entityType: 'student',
      entityId: studentId,
      action: 'registered',
      reason: `Admission number ${admissionNumber}`,
      createdAt: now,
    });

    return this.getRegistration(studentId, auth);
  }

  async updateRegistration(
    studentId: number,
    input: z.infer<typeof updateRegistrationSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getStudentRegistrationById(studentId);
    if (!existing) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);

    if (input.email && (await this.repo.emailExists(input.email, existing.user_id))) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', `Email ${input.email} is already registered`);
    }

    const studentFields: Record<string, unknown> = {};
    const userFields: Record<string, unknown> = { updated_at: nowUtcIso() };

    if (input.fullName !== undefined) {
      studentFields.name = input.fullName;
      userFields.full_name = input.fullName;
    }
    if (input.school !== undefined) studentFields.school = input.school;
    if (input.board !== undefined) studentFields.board = input.board;
    if (input.studentStatus !== undefined) studentFields.status = input.studentStatus;

    if (input.email !== undefined) userFields.email = input.email;
    if (input.phone !== undefined) userFields.phone = input.phone;
    if (input.profileImageUrl !== undefined) userFields.profile_image_url = input.profileImageUrl;

    await this.repo.updateStudentAndUser(studentId, existing.user_id, studentFields, userFields);
    return this.getRegistration(studentId, auth);
  }

  async addGuardian(
    studentId: number,
    input: z.infer<typeof guardianInputSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getStudentRegistrationById(studentId);
    if (!existing) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);

    await this.repo.addGuardianForStudent({
      studentId,
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      relationship: input.relationship,
      isPrimary: input.isPrimary,
      whatsappOptIn: input.whatsappOptIn,
      verifiedAt: input.verifiedAt ?? null,
    });

    const guardians = await this.repo.listGuardiansForStudent(studentId);
    return guardians.map(formatGuardian);
  }

  async updateGuardian(
    studentId: number,
    guardianId: number,
    input: z.infer<typeof updateGuardianSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getStudentGuardian(studentId, guardianId);
    if (!existing) {
      throw new AppError(
        404,
        'GUARDIAN_NOT_FOUND',
        `Guardian ${guardianId} is not linked to student ${studentId}`,
      );
    }

    const nextOptIn = input.whatsappOptIn !== undefined ? input.whatsappOptIn : existing.whatsapp_opt_in === 1;
    const nextPhone = input.phone !== undefined ? input.phone : existing.phone;
    const nextVerifiedAt = input.verifiedAt !== undefined ? input.verifiedAt : existing.verified_at;

    if (nextOptIn && (!nextPhone || !nextVerifiedAt)) {
      throw new AppError(
        400,
        'WHATSAPP_OPT_IN_INVALID',
        'whatsappOptIn requires both phone and verifiedAt to be set',
      );
    }

    const guardianFields: Record<string, unknown> = {};
    if (input.name !== undefined) guardianFields.name = input.name;
    if (input.email !== undefined) guardianFields.email = input.email;
    if (input.phone !== undefined) guardianFields.phone = input.phone;
    if (input.verifiedAt !== undefined) guardianFields.verified_at = input.verifiedAt;
    if (input.whatsappOptIn !== undefined) guardianFields.whatsapp_opt_in = input.whatsappOptIn ? 1 : 0;

    await this.repo.updateGuardianForStudent(studentId, guardianId, guardianFields, {
      relationship: input.relationship,
      isPrimary: input.isPrimary,
    });

    const updated = await this.repo.getStudentGuardian(studentId, guardianId);
    return updated ? formatGuardian(updated) : null;
  }

  // -------------------------------------------------------------------------
  // 5. Admission Forms
  // -------------------------------------------------------------------------

  async listAdmissionForms(query: z.infer<typeof listAdmissionFormsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const { rows, total } = await this.repo.listAdmissionForms(query, auth);
    return {
      items: rows,
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async getAdmissionForm(admissionId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const form = await this.repo.getAdmissionFormById(admissionId);
    if (!form) throw new AppError(404, 'ADMISSION_NOT_FOUND', `Admission form ${admissionId} not found`);

    if (auth.role === 'STUDENT' && auth.studentId !== form.student_id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own admission form');
    }

    const [guardians, documents, enquiry, auditLogs] = await Promise.all([
      this.repo.listGuardiansForStudent(form.student_id),
      this.repo.listStudentDocuments(form.student_id),
      form.enquiry_id !== null ? this.repo.getEnquiryById(form.enquiry_id) : Promise.resolve(null),
      auth.role === 'ADMIN' ? this.repo.listAuditLogs('admission', admissionId) : Promise.resolve([]),
    ]);

    const hasPrimaryGuardian = guardians.some((g) => g.is_primary === 1);
    const hasDocuments = documents.length > 0;
    const formChecklist = {
      studentProfileComplete: Boolean(form.student_name && form.admission_number),
      primaryGuardianAdded: hasPrimaryGuardian,
      batchAllocated: form.enrollment_status === 'active' || form.status === 'approved',
      documentsCollected: hasDocuments,
      documentsCount: documents.length,
      enquiryLinked: form.enquiry_id !== null,
      readyForConfirmation: form.status === 'pending' && form.enrollment_status === 'active' && hasPrimaryGuardian,
    };

    return {
      ...form,
      guardians: guardians.map(formatGuardian),
      documents,
      enquiry,
      formChecklist,
      auditLogs,
    };
  }

  async createAdmissionForm(input: z.infer<typeof createAdmissionFormSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');

    if (input.enquiryId !== undefined) {
      const enquiry = await this.repo.getEnquiryById(input.enquiryId);
      if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', `Enquiry ${input.enquiryId} not found`);
      if (enquiry.status === 'closed') {
        throw new AppError(409, 'ENQUIRY_CLOSED', 'Cannot create an admission form for a closed enquiry');
      }
    }

    // Validate existing student or register new student inline
    let studentId: number;
    if (input.studentId !== undefined) {
      const student = await this.repo.getStudentRegistrationById(input.studentId);
      if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${input.studentId} not found`);
      studentId = student.id;
    } else {
      const created = await this.createRegistration(input.registration!, auth);
      studentId = created.id;
    }

    const now = nowUtcIso();
    let enrollmentId: number;

    if (input.enrollmentId !== undefined) {
      const enrollment = await this.repo.getEnrollmentById(input.enrollmentId);
      if (!enrollment) {
        throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${input.enrollmentId} not found`);
      }
      if (enrollment.student_id !== studentId) {
        throw new AppError(
          400,
          'ENROLLMENT_STUDENT_MISMATCH',
          'The provided enrollment does not belong to this student',
        );
      }
      const existingAdmission = await this.repo.getAdmissionByEnrollmentId(enrollment.id);
      if (existingAdmission) {
        throw new AppError(
          409,
          'ADMISSION_ALREADY_EXISTS',
          `Admission form ${existingAdmission.id} already exists for enrollment ${enrollment.id}`,
        );
      }
      enrollmentId = enrollment.id;
    } else {
      const batch = await this.repo.getBatchWithSeats(input.batchId!);
      if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.batchId} not found`);
      if (batch.batch_status !== 'active') {
        throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${input.batchId} is archived`);
      }
      if (batch.available_seats <= 0) {
        throw new AppError(
          409,
          'BATCH_CAPACITY_FULL',
          `Batch ${batch.batch_name} has no available seats (${batch.active_students}/${batch.capacity})`,
        );
      }
      if (await this.repo.hasActiveEnrollmentInBatch(studentId, batch.batch_id)) {
        throw new AppError(
          409,
          'ALREADY_ENROLLED_IN_BATCH',
          `Student ${studentId} already has an active enrollment in batch ${batch.batch_name}`,
        );
      }
      const createdEnrollmentId = await this.repo.createEnrollment({
        studentId,
        batchId: batch.batch_id,
        startDate: input.startDate ?? getKolkataDateString(),
        actorId: auth.userId,
        note: 'Allocated via admission form submission',
        now,
      });
      if (createdEnrollmentId === null) {
        throw new AppError(
          409,
          'ALLOCATION_CONFLICT',
          'Seat availability or enrollment state changed; please retry',
        );
      }
      enrollmentId = createdEnrollmentId;
    }

    // Store any initial document references attached to the admission form
    if (input.documents && input.documents.length > 0) {
      for (const doc of input.documents) {
        await this.repo.addStudentDocument({
          studentId,
          documentType: doc.documentType,
          objectKey: doc.objectKey,
          uploadedAt: now,
          actorId: auth.userId,
        });
      }
    }

    const admissionId = await this.repo.createAdmissionForm({
      studentId,
      enrollmentId,
      enquiryId: input.enquiryId ?? null,
      admittedAt: now,
      actorId: auth.userId,
      note: input.note ?? null,
    });

    return this.getAdmissionForm(admissionId, auth);
  }

  async updateAdmissionForm(
    admissionId: number,
    input: z.infer<typeof updateAdmissionFormSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getAdmissionFormById(admissionId);
    if (!existing) throw new AppError(404, 'ADMISSION_NOT_FOUND', `Admission form ${admissionId} not found`);
    if (existing.status !== 'pending') {
      throw new AppError(
        409,
        'ADMISSION_NOT_PENDING',
        `Cannot edit admission form in '${existing.status}' status`,
      );
    }

    if (input.enquiryId !== undefined && input.enquiryId !== null) {
      const enquiry = await this.repo.getEnquiryById(input.enquiryId);
      if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', `Enquiry ${input.enquiryId} not found`);
    }

    const admissionFields: Record<string, unknown> = {};
    if (input.enquiryId !== undefined) admissionFields.enquiry_id = input.enquiryId;

    const studentFields: Record<string, unknown> = {};
    if (input.studentName !== undefined) studentFields.name = input.studentName;
    if (input.school !== undefined) studentFields.school = input.school;
    if (input.board !== undefined) studentFields.board = input.board;

    await this.repo.updateAdmissionForm({
      admissionId,
      studentId: existing.student_id,
      admissionFields,
      studentFields,
      actorId: auth.userId,
      note: input.note ?? null,
      now: nowUtcIso(),
    });

    return this.getAdmissionForm(admissionId, auth);
  }

  // -------------------------------------------------------------------------
  // 6. Document Collection
  // -------------------------------------------------------------------------

  async listDocuments(studentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    if (auth.role === 'STUDENT' && auth.studentId !== studentId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own documents');
    }
    const student = await this.repo.getStudentRegistrationById(studentId);
    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);

    return this.repo.listStudentDocuments(studentId);
  }

  async addDocument(
    studentId: number,
    input: z.infer<typeof addDocumentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const student = await this.repo.getStudentRegistrationById(studentId);
    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);

    const id = await this.repo.addStudentDocument({
      studentId,
      documentType: input.documentType,
      objectKey: input.objectKey,
      uploadedAt: nowUtcIso(),
      actorId: auth.userId,
    });

    return this.repo.getDocumentById(id);
  }

  async deleteDocument(
    documentId: number,
    input: z.infer<typeof deleteDocumentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const doc = await this.repo.getDocumentById(documentId);
    if (!doc) throw new AppError(404, 'DOCUMENT_NOT_FOUND', `Document ${documentId} not found`);

    await this.repo.deleteStudentDocument(doc, auth.userId, input?.reason ?? null, nowUtcIso());
    return { deleted: true, id: documentId, studentId: doc.student_id };
  }

  async verifyDocument(
    documentId: number,
    input: z.infer<typeof verifyDocumentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const doc = await this.repo.getDocumentById(documentId);
    if (!doc) throw new AppError(404, 'DOCUMENT_NOT_FOUND', `Document ${documentId} not found`);

    await this.repo.verifyStudentDocument(
      documentId,
      input.status,
      auth.userId,
      input.reason ?? null,
      nowUtcIso(),
    );
    return this.repo.getDocumentById(documentId);
  }

  // -------------------------------------------------------------------------
  // 7. Batch Allocation & Transfers
  // -------------------------------------------------------------------------

  async listBatchAvailability(
    query: z.infer<typeof listBatchAvailabilityQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    return this.repo.listBatchAvailability(query, auth);
  }

  async listEnrollments(query: z.infer<typeof listEnrollmentsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER', 'STUDENT');
    const { rows, total } = await this.repo.listEnrollments(query, auth);
    return {
      items: rows,
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async createEnrollment(input: z.infer<typeof createEnrollmentSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const student = await this.repo.getStudentRegistrationById(input.studentId);
    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${input.studentId} not found`);

    const batch = await this.repo.getBatchWithSeats(input.batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.batchId} not found`);
    if (batch.batch_status !== 'active') {
      throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${batch.batch_name} is archived`);
    }
    if (batch.available_seats <= 0) {
      throw new AppError(
        409,
        'BATCH_CAPACITY_FULL',
        `Batch ${batch.batch_name} has no available seats (${batch.active_students}/${batch.capacity})`,
      );
    }
    if (await this.repo.hasActiveEnrollmentInBatch(input.studentId, input.batchId)) {
      throw new AppError(
        409,
        'ALREADY_ENROLLED_IN_BATCH',
        `Student ${student.name} already has an active enrollment in batch ${batch.batch_name}`,
      );
    }

    const startDate = input.startDate ?? getKolkataDateString();
    const id = await this.repo.createEnrollment({
      studentId: input.studentId,
      batchId: input.batchId,
      startDate,
      actorId: auth.userId,
      note: input.note ?? null,
      now: nowUtcIso(),
    });
    if (id === null) {
      throw new AppError(
        409,
        'ALLOCATION_CONFLICT',
        'Seat availability or enrollment state changed; please retry',
      );
    }

    return this.repo.getEnrollmentById(id);
  }

  async transferEnrollment(
    enrollmentId: number,
    input: z.infer<typeof transferEnrollmentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getEnrollmentById(enrollmentId);
    if (!existing) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${enrollmentId} not found`);
    if (existing.status !== 'active') {
      throw new AppError(
        409,
        'ENROLLMENT_NOT_ACTIVE',
        `Only active enrollments can be transferred (current status: ${existing.status})`,
      );
    }
    if (existing.batch_id === input.newBatchId) {
      throw new AppError(400, 'SAME_BATCH_TRANSFER', 'Destination batch must differ from current batch');
    }

    const targetBatch = await this.repo.getBatchWithSeats(input.newBatchId);
    if (!targetBatch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.newBatchId} not found`);
    if (targetBatch.batch_status !== 'active') {
      throw new AppError(409, 'BATCH_ARCHIVED', `Destination batch ${targetBatch.batch_name} is archived`);
    }
    if (targetBatch.available_seats <= 0) {
      throw new AppError(
        409,
        'BATCH_CAPACITY_FULL',
        `Destination batch ${targetBatch.batch_name} has no available seats`,
      );
    }
    if (await this.repo.hasActiveEnrollmentInBatch(existing.student_id, input.newBatchId)) {
      throw new AppError(
        409,
        'ALREADY_ENROLLED_IN_BATCH',
        `Student already has an active enrollment in batch ${targetBatch.batch_name}`,
      );
    }

    const effectiveDate = input.effectiveDate ?? getKolkataDateString();
    if (effectiveDate < existing.start_date) {
      throw new AppError(
        400,
        'INVALID_TRANSFER_DATE',
        `effectiveDate (${effectiveDate}) cannot precede enrollment start_date (${existing.start_date})`,
      );
    }

    const { newEnrollmentId, transferId } = await this.repo.transferEnrollment({
      oldEnrollmentId: existing.id,
      studentId: existing.student_id,
      oldBatchId: existing.batch_id,
      newBatchId: input.newBatchId,
      effectiveDate,
      reason: input.reason,
      actorId: auth.userId,
      now: nowUtcIso(),
    });

    return {
      transferId,
      previousEnrollment: await this.repo.getEnrollmentById(existing.id),
      newEnrollment: await this.repo.getEnrollmentById(newEnrollmentId),
    };
  }

  async updateEnrollmentStatus(
    enrollmentId: number,
    input: z.infer<typeof updateEnrollmentStatusSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.repo.getEnrollmentById(enrollmentId);
    if (!existing) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${enrollmentId} not found`);

    const endDate =
      input.status === 'active'
        ? null
        : (input.endDate ?? existing.end_date ?? getKolkataDateString());

    if (endDate !== null && endDate < existing.start_date) {
      throw new AppError(
        400,
        'INVALID_END_DATE',
        `endDate (${endDate}) cannot precede enrollment start_date (${existing.start_date})`,
      );
    }

    if (input.status === 'active' && existing.status !== 'active') {
      const batch = await this.repo.getBatchWithSeats(existing.batch_id);
      if (!batch || batch.available_seats <= 0) {
        throw new AppError(409, 'BATCH_CAPACITY_FULL', 'Cannot reactivate enrollment: batch is full');
      }
    }

    await this.repo.updateEnrollmentStatus({
      enrollmentId,
      status: input.status,
      endDate,
      reason: input.reason ?? null,
      actorId: auth.userId,
      now: nowUtcIso(),
    });

    return this.repo.getEnrollmentById(enrollmentId);
  }

  // -------------------------------------------------------------------------
  // 8. Admission Confirmation & Overview
  // -------------------------------------------------------------------------

  async getOverview(auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    return this.repo.getOverview(nowUtcIso());
  }

  async confirmAdmission(
    admissionId: number,
    input: z.infer<typeof confirmAdmissionSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const admission = await this.repo.getAdmissionFormById(admissionId);
    if (!admission) {
      throw new AppError(404, 'ADMISSION_NOT_FOUND', `Admission ${admissionId} not found`);
    }
    if (admission.status !== 'pending') {
      throw new AppError(
        409,
        'ADMISSION_ALREADY_DECIDED',
        `Admission ${admissionId} is already '${admission.status}'`,
      );
    }

    const now = nowUtcIso();

    if (input.decision === 'approved') {
      if (admission.enrollment_status !== 'active') {
        throw new AppError(
          409,
          'ENROLLMENT_NOT_ACTIVE',
          `Cannot confirm admission when enrollment status is '${admission.enrollment_status}'`,
        );
      }
      if (input.requireDocuments && admission.document_count === 0) {
        throw new AppError(
          400,
          'DOCUMENTS_REQUIRED',
          'At least one student document must be collected before confirming admission',
        );
      }

      let feePlan: { id: number; basePaise: number } | null = null;
      if (input.feePlanId !== undefined) {
        const template = await this.repo.getFeePlanForAdmission(input.feePlanId);
        if (!template) {
          throw new AppError(404, 'FEE_PLAN_NOT_FOUND', `Fee plan template ${input.feePlanId} not found`);
        }
        if (
          template.course_id !== admission.course_id ||
          template.academic_year_id !== admission.academic_year_id
        ) {
          throw new AppError(
            400,
            'FEE_PLAN_MISMATCH',
            'Fee plan course and academic year must match the admission batch',
          );
        }
        if (await this.repo.hasStudentFeePlan(admission.enrollment_id)) {
          throw new AppError(
            409,
            'FEE_PLAN_ALREADY_ASSIGNED',
            'This admission enrollment already has a fee plan assigned',
          );
        }
        feePlan = { id: template.id, basePaise: template.base_paise };
      }

      const approved = await this.repo.confirmAdmissionApprove({
        admissionId,
        studentId: admission.student_id,
        userId: admission.user_id,
        enrollmentId: admission.enrollment_id,
        enquiryId: admission.enquiry_id,
        activateLogin: input.activateLogin,
        feePlan,
        approverId: auth.userId,
        reason: input.reason ?? 'Admission confirmed',
        now,
      });
      if (!approved) {
        throw new AppError(
          409,
          'ADMISSION_ALREADY_DECIDED',
          `Admission ${admissionId} was already decided`,
        );
      }
    } else {
      const rejected = await this.repo.confirmAdmissionReject({
        admissionId,
        enrollmentId: admission.enrollment_id,
        approverId: auth.userId,
        reason: input.reason ?? 'Admission rejected',
        todayDate: getKolkataDateString(),
        now,
      });
      if (!rejected) {
        throw new AppError(
          409,
          'ADMISSION_ALREADY_DECIDED',
          `Admission ${admissionId} was already decided`,
        );
      }
    }

    return this.getAdmissionForm(admissionId, auth);
  }

  async cancelAdmission(
    admissionId: number,
    input: z.infer<typeof cancelAdmissionSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const admission = await this.repo.getAdmissionFormById(admissionId);
    if (!admission) {
      throw new AppError(404, 'ADMISSION_NOT_FOUND', `Admission ${admissionId} not found`);
    }
    if (admission.status === 'rejected') {
      throw new AppError(
        409,
        'ADMISSION_ALREADY_CANCELLED',
        `Admission ${admissionId} is already rejected or cancelled`,
      );
    }
    const cancelled = await this.repo.cancelAdmission({
      admissionId,
      enrollmentId: admission.enrollment_id,
      studentId: admission.student_id,
      userId: admission.user_id,
      approverId: auth.userId,
      reason: input.reason,
      todayDate: getKolkataDateString(),
      now: nowUtcIso(),
    });
    if (!cancelled) {
      throw new AppError(409, 'ADMISSION_ALREADY_CANCELLED', `Admission ${admissionId} could not be cancelled`);
    }
    return this.getAdmissionForm(admissionId, auth);
  }

  async getConfirmationPdf(admissionId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const admission = await this.repo.getAdmissionFormById(admissionId);
    if (!admission) {
      throw new AppError(404, 'ADMISSION_NOT_FOUND', `Admission ${admissionId} not found`);
    }
    if (auth.role === 'STUDENT' && auth.studentId !== admission.student_id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only download your own admission confirmation');
    }
    if (admission.status !== 'approved') {
      throw new AppError(
        409,
        'ADMISSION_NOT_APPROVED',
        'Confirmation PDF is available only after admission approval',
      );
    }
    const instituteName = await this.repo.getInstituteName();
    const bytes = buildAdmissionConfirmationPdf({
      admissionId: admission.id,
      admissionNumber: admission.admission_number,
      studentName: admission.student_name,
      school: admission.student_school,
      board: admission.student_board,
      courseName: admission.course_name,
      batchName: admission.batch_name,
      branchName: admission.branch_name,
      academicYearName: admission.academic_year_name,
      primaryGuardianName: admission.primary_guardian_name,
      primaryGuardianPhone: admission.primary_guardian_phone,
      status: admission.status,
      admittedAt: admission.admitted_at,
      approvedByName: admission.approved_by_name,
      documentCount: admission.document_count,
      instituteName,
    });
    const safeNumber = admission.admission_number.replace(/[^A-Za-z0-9_-]/g, '_');
    return {
      bytes,
      filename: `Admission-Confirmation-${safeNumber}.pdf`,
    };
  }

  async getAdmissionAuditLogs(admissionId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const admission = await this.repo.getAdmissionFormById(admissionId);
    if (!admission) {
      throw new AppError(404, 'ADMISSION_NOT_FOUND', `Admission ${admissionId} not found`);
    }
    return this.repo.listAuditLogs('admission', admissionId);
  }
}
