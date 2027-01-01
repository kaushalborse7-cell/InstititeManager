import { AppError, getKolkataDateString, nowUtcIso, requireRole, type AuthContext, type Env } from '../../core';
import type { z } from 'zod';
import {
  assignPlanSchema,
  collectPaymentSchema,
  correctPaymentSchema,
  createDiscountSchema,
  createFollowupSchema,
  createInstallmentsSchema,
  createRefundSchema,
  createReminderSchema,
  createStructureSchema,
  listFollowupsQuerySchema,
  listOutstandingQuerySchema,
  listOverdueInstallmentsQuerySchema,
  listPaymentsQuerySchema,
  listPlansQuerySchema,
  listRemindersQuerySchema,
  listStructuresQuerySchema,
  updateFollowupSchema,
  updateStructureSchema,
} from './schemas';
import { FeesRepository } from './repository';
import type { StudentFeePlanRow } from './types';

function paginationMeta(total: number, page: number, limit: number) {
  return { total, page, limit, totalPages: Math.ceil(total / limit) };
}

export function computeDiscountPaise(
  basePaise: number,
  input: { discountType: 'fixed' | 'percentage'; amountPaise?: number; percent?: number },
): number {
  if (input.discountType === 'percentage') {
    const pct = input.percent ?? 0;
    const computed = Math.round((basePaise * pct) / 100);
    if (!Number.isSafeInteger(computed) || computed <= 0) {
      throw new AppError(400, 'INVALID_DISCOUNT', 'Percentage discount must resolve to at least 1 paisa');
    }
    return computed;
  }
  const fixed = input.amountPaise ?? 0;
  if (!Number.isSafeInteger(fixed) || fixed <= 0) {
    throw new AppError(400, 'INVALID_DISCOUNT', 'Fixed discount must be a positive integer in paise');
  }
  return fixed;
}

export function computeFeeSummary(basePaise: number, discountPaise: number, paidPaise: number) {
  const netPayablePaise = basePaise - discountPaise;
  const outstandingPaise = netPayablePaise - paidPaise;
  return { basePaise, discountPaise, netPayablePaise, paidPaise, outstandingPaise };
}

export class FeesService {
  private readonly repo: FeesRepository;

  constructor(private readonly env: Env) {
    this.repo = new FeesRepository(env.DB);
  }

  // 1. Fee structures: shared templates are administered separately from student snapshots.
  async listStructures(query: z.infer<typeof listStructuresQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const result = await this.repo.listStructures(query);
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createStructure(input: z.infer<typeof createStructureSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.courseExists(input.courseId))) {
      throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${input.courseId} not found`);
    }
    if (!(await this.repo.academicYearExists(input.academicYearId))) {
      throw new AppError(404, 'ACADEMIC_YEAR_NOT_FOUND', `Academic year ${input.academicYearId} not found`);
    }
    if (await this.repo.structureNameExists(input.courseId, input.academicYearId, input.name)) {
      throw new AppError(409, 'FEE_STRUCTURE_EXISTS', 'A fee structure with this name already exists for the course and academic year');
    }
    const id = await this.repo.createStructure(input);
    return this.requireStructure(id);
  }

  async updateStructure(
    structureId: number,
    input: z.infer<typeof updateStructureSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const existing = await this.requireStructure(structureId);
    if (
      input.name !== undefined &&
      await this.repo.structureNameExists(existing.course_id, existing.academic_year_id, input.name, structureId)
    ) {
      throw new AppError(409, 'FEE_STRUCTURE_EXISTS', 'A fee structure with this name already exists for the course and academic year');
    }
    await this.repo.updateStructure(structureId, input);
    return this.requireStructure(structureId);
  }

  // 2. Fee plans: only active enrollments may receive one plan; its base is a snapshot.
  async listPlans(query: z.infer<typeof listPlansQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const studentId = this.scopeStudentId(auth, query.studentId);
    const result = await this.repo.listPlans({ ...query, studentId });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async assignPlan(input: z.infer<typeof assignPlanSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const [enrollment, structure] = await Promise.all([
      this.repo.getEnrollmentForAssignment(input.enrollmentId),
      this.repo.getStructureForAssignment(input.feeStructureId),
    ]);
    if (!enrollment) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${input.enrollmentId} not found`);
    if (enrollment.status !== 'active') {
      throw new AppError(409, 'ENROLLMENT_INACTIVE', 'A fee plan can only be assigned to an active enrollment');
    }
    if (!structure) throw new AppError(404, 'FEE_STRUCTURE_NOT_FOUND', `Fee structure ${input.feeStructureId} not found`);
    if (structure.course_id !== enrollment.course_id || structure.academic_year_id !== enrollment.academic_year_id) {
      throw new AppError(400, 'FEE_STRUCTURE_MISMATCH', 'Fee structure course and academic year must match the enrollment');
    }
    if (await this.repo.hasStudentFeePlan(input.enrollmentId)) {
      throw new AppError(409, 'FEE_PLAN_ALREADY_ASSIGNED', 'This enrollment already has a fee plan');
    }
    const id = await this.repo.assignPlan(
      input.enrollmentId,
      input.feeStructureId,
      input.basePaise ?? structure.base_paise,
    );
    return this.requirePlan(id);
  }

  // 3. Instalments: the complete schedule must equal the net agreed fee snapshot.
  async listInstallments(planId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const plan = await this.requirePlan(planId);
    this.assertStudentScope(auth, plan.student_id);
    return this.repo.listInstallments(planId, getKolkataDateString());
  }

  async createInstallments(
    planId: number,
    input: z.infer<typeof createInstallmentsSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const plan = await this.requirePlan(planId);
    if (plan.status !== 'active') throw new AppError(409, 'FEE_PLAN_INACTIVE', 'Cannot schedule installments for an inactive fee plan');
    const state = await this.repo.getPlanFinancialState(planId);
    if (!state) throw new AppError(404, 'FEE_PLAN_NOT_FOUND', `Fee plan ${planId} not found`);
    if (state.installment_count > 0 || state.payment_count > 0) {
      throw new AppError(409, 'INSTALLMENTS_ALREADY_SCHEDULED', 'An existing payment schedule cannot be replaced');
    }
    const netFeePaise = state.base_paise - state.concession_paise;
    const scheduledPaise = input.installments.reduce((total, installment) => total + installment.amountPaise, 0);
    if (!Number.isSafeInteger(scheduledPaise) || scheduledPaise !== netFeePaise) {
      throw new AppError(
        400,
        'INSTALLMENT_TOTAL_MISMATCH',
        `Installment total must equal the net fee of ${netFeePaise} paise`,
      );
    }
    await this.repo.createInstallments(planId, input.installments);
    return this.repo.listInstallments(planId, getKolkataDateString());
  }

  // 4. Discounts: concessions are append-only and must precede the installment schedule.
  async listDiscounts(planId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const plan = await this.requirePlan(planId);
    this.assertStudentScope(auth, plan.student_id);
    return this.repo.listDiscounts(planId);
  }

  async addDiscount(planId: number, input: z.infer<typeof createDiscountSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const plan = await this.requirePlan(planId);
    if (plan.status !== 'active') throw new AppError(409, 'FEE_PLAN_INACTIVE', 'Cannot discount an inactive fee plan');
    const state = await this.repo.getPlanFinancialState(planId);
    if (!state) throw new AppError(404, 'FEE_PLAN_NOT_FOUND', `Fee plan ${planId} not found`);
    if (state.installment_count > 0 || state.payment_count > 0) {
      throw new AppError(409, 'DISCOUNT_AFTER_SCHEDULE', 'Add discounts before creating installments or recording payments');
    }
    const discountPaise = computeDiscountPaise(state.base_paise, input);
    if (state.concession_paise + discountPaise > state.base_paise) {
      throw new AppError(400, 'DISCOUNT_EXCEEDS_FEE', 'Total discounts cannot exceed the fee plan base amount');
    }
    const reasonWithMeta =
      input.discountType === 'percentage'
        ? `${input.reason} (${input.percent}% of ${state.base_paise} paise)`
        : input.reason;
    await this.repo.addDiscount(planId, discountPaise, reasonWithMeta, auth.userId);
    return this.repo.listDiscounts(planId);
  }

  // 5. Payment collection: manual collections are confirmed atomically with allocation and receipt rows.
  async collectPayment(input: z.infer<typeof collectPaymentSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const plan = await this.requirePlan(input.studentFeePlanId);
    if (plan.status !== 'active') throw new AppError(409, 'FEE_PLAN_INACTIVE', 'Cannot collect against an inactive fee plan');
    if (input.externalPaymentId && await this.repo.hasExternalPaymentId(input.externalPaymentId)) {
      throw new AppError(409, 'PAYMENT_REFERENCE_EXISTS', 'This external payment reference has already been recorded');
    }
    const installments = await this.repo.listInstallments(plan.id, getKolkataDateString());
    const balances = new Map(installments.map((installment) => [installment.installment_id, installment]));
    for (const allocation of input.allocations) {
      const installment = balances.get(allocation.installmentId);
      if (!installment) {
        throw new AppError(400, 'INSTALLMENT_PLAN_MISMATCH', `Installment ${allocation.installmentId} is not part of this fee plan`);
      }
      if (allocation.amountPaise > installment.outstanding_paise) {
        throw new AppError(400, 'ALLOCATION_EXCEEDS_DUE', `Allocation exceeds installment ${allocation.installmentId} outstanding amount`);
      }
    }
    const receivedAt = input.receivedAt ?? nowUtcIso();
    const receiptNumber = `FEE-${getKolkataDateString().replace(/-/g, '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const paymentId = await this.repo.createPayment({
      studentFeePlanId: plan.id,
      method: input.method,
      amountPaise: input.amountPaise,
      externalPaymentId: input.externalPaymentId ?? null,
      receivedAt,
      allocations: input.allocations,
      receiptNumber,
      actorId: auth.userId,
    });
    return {
      payment: await this.requirePayment(paymentId),
      receipt: await this.requireReceipt(paymentId),
    };
  }

  // 6. Payment history: students can see only transactions linked to their own profile.
  async listPayments(query: z.infer<typeof listPaymentsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const studentId = this.scopeStudentId(auth, query.studentId);
    const result = await this.repo.listPayments({ ...query, studentId });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async getPayment(paymentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const payment = await this.requirePayment(paymentId);
    this.assertStudentScope(auth, payment.student_id);
    return payment;
  }

  // 7. Receipt lookup is read-only; generation remains an explicit admin operation.
  async getReceiptForPayment(paymentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const payment = await this.requirePayment(paymentId);
    this.assertStudentScope(auth, payment.student_id);
    return this.requireReceipt(paymentId);
  }

  async generateReceipt(paymentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const payment = await this.requirePayment(paymentId);
    if (payment.status !== 'confirmed') {
      throw new AppError(409, 'RECEIPT_REQUIRES_CONFIRMED_PAYMENT', 'A receipt can only be generated for a confirmed payment');
    }
    if (!(await this.repo.getReceipt(paymentId))) {
      const receiptNumber = `FEE-${getKolkataDateString().replace(/-/g, '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      await this.repo.createReceiptIfMissing(paymentId, receiptNumber, nowUtcIso());
    }
    return this.requireReceipt(paymentId);
  }

  // 8. Outstanding dues: calculated from D1's reporting view and scoped to the signed-in student.
  async listOutstanding(query: z.infer<typeof listOutstandingQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const studentId = this.scopeStudentId(auth, query.studentId);
    const result = await this.repo.listOutstanding({
      ...query,
      studentId,
      today: getKolkataDateString(),
    });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async listOverdueInstallments(
    query: z.infer<typeof listOverdueInstallmentsQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const studentId = this.scopeStudentId(auth, query.studentId);
    const result = await this.repo.listOverdueInstallments({
      ...query,
      studentId,
      today: getKolkataDateString(),
    });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async refundPayment(
    paymentId: number,
    input: z.infer<typeof createRefundSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const payment = await this.requirePayment(paymentId);
    if (payment.status !== 'confirmed') {
      throw new AppError(409, 'PAYMENT_NOT_CONFIRMED', 'Only confirmed payments can be refunded');
    }
    const allocation = await this.repo.getAllocationForRefund(input.allocationId);
    if (!allocation || allocation.payment_id !== paymentId) {
      throw new AppError(404, 'ALLOCATION_NOT_FOUND', `Allocation ${input.allocationId} not found for payment ${paymentId}`);
    }
    const remaining = allocation.amount_paise - allocation.refunded_paise;
    if (input.amountPaise > remaining) {
      throw new AppError(400, 'REFUND_EXCEEDS_ALLOCATION', `Refund exceeds remaining refundable allocation (${remaining} paise)`);
    }
    if (input.externalRefundId && await this.repo.hasExternalRefundId(input.externalRefundId)) {
      throw new AppError(409, 'REFUND_REFERENCE_EXISTS', 'This external refund reference has already been recorded');
    }
    const refundId = await this.repo.createRefund({
      allocationId: allocation.id,
      paymentId,
      amountPaise: input.amountPaise,
      reason: input.reason,
      externalRefundId: input.externalRefundId ?? null,
      refundedAt: input.refundedAt ?? nowUtcIso(),
      actorId: auth.userId,
    });
    return {
      refundId,
      payment: await this.requirePayment(paymentId),
    };
  }

  async correctPayment(
    paymentId: number,
    input: z.infer<typeof correctPaymentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const payment = await this.requirePayment(paymentId);
    if (
      input.externalPaymentId &&
      input.externalPaymentId !== payment.external_payment_id &&
      await this.repo.hasExternalPaymentId(input.externalPaymentId)
    ) {
      throw new AppError(409, 'PAYMENT_REFERENCE_EXISTS', 'This external payment reference is already used');
    }
    await this.repo.correctPayment({
      paymentId,
      method: input.method,
      externalPaymentId: input.externalPaymentId,
      reason: input.reason,
      actorId: auth.userId,
      now: nowUtcIso(),
    });
    return this.requirePayment(paymentId);
  }

  // 9. Fee recovery: follow-ups are operational notes, never adjustments to the ledger.
  async listFollowups(query: z.infer<typeof listFollowupsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const studentId = this.scopeStudentId(auth, query.studentId);
    const result = await this.repo.listFollowups({ ...query, studentId });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createFollowup(input: z.infer<typeof createFollowupSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const plan = await this.requirePlan(input.studentFeePlanId);
    if (plan.outstanding_paise <= 0) {
      throw new AppError(409, 'NO_OUTSTANDING_DUE', 'Recovery follow-ups require an outstanding balance');
    }
    const id = await this.repo.createFollowup({
      studentFeePlanId: plan.id,
      ownerId: auth.userId,
      promisedDate: input.promisedDate ?? null,
      remarks: input.remarks ?? null,
    });
    const followup = await this.repo.getFollowup(id);
    if (!followup) throw new AppError(500, 'FOLLOWUP_CREATE_FAILED', 'Fee follow-up was not created');
    return followup;
  }

  async updateFollowup(
    followupId: number,
    input: z.infer<typeof updateFollowupSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.getFollowup(followupId))) {
      throw new AppError(404, 'FEE_FOLLOWUP_NOT_FOUND', `Fee follow-up ${followupId} not found`);
    }
    await this.repo.updateFollowup(followupId, input);
    const followup = await this.repo.getFollowup(followupId);
    if (!followup) throw new AppError(404, 'FEE_FOLLOWUP_NOT_FOUND', `Fee follow-up ${followupId} not found`);
    return followup;
  }

  // 10. Payment reminders: enqueue only for the primary guardian's verified, opted-in number.
  async listReminders(query: z.infer<typeof listRemindersQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const studentId = this.scopeStudentId(auth, query.studentId);
    const result = await this.repo.listReminders({ ...query, studentId });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createReminder(input: z.infer<typeof createReminderSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const installment = await this.repo.getInstallmentForReminder(input.installmentId);
    if (!installment) {
      throw new AppError(404, 'INSTALLMENT_NOT_FOUND', `Installment ${input.installmentId} not found`);
    }
    if (installment.outstanding_paise <= 0) {
      throw new AppError(409, 'INSTALLMENT_ALREADY_PAID', 'A reminder cannot be scheduled for a paid installment');
    }
    if (
      installment.guardian_id === null ||
      !installment.guardian_phone ||
      !installment.guardian_verified_at ||
      installment.guardian_whatsapp_opt_in !== 1
    ) {
      throw new AppError(409, 'WHATSAPP_CONSENT_REQUIRED', 'The primary guardian must have a verified, opted-in WhatsApp number');
    }
    const status = this.env.WHATSAPP_OUTBOUND_ENABLED === 'true' ? 'pending' : 'suppressed';
    const reminderId = await this.repo.createReminder({
      enrollmentId: installment.enrollment_id,
      installmentId: installment.installment_id,
      guardianId: installment.guardian_id,
      dueAt: input.dueAt,
      status,
      now: nowUtcIso(),
    });
    return { id: reminderId, installmentId: installment.installment_id, dueAt: input.dueAt, status };
  }

  private async requireStructure(structureId: number) {
    const structure = await this.repo.getStructure(structureId);
    if (!structure) throw new AppError(404, 'FEE_STRUCTURE_NOT_FOUND', `Fee structure ${structureId} not found`);
    return structure;
  }

  private async requirePlan(planId: number): Promise<StudentFeePlanRow> {
    const plan = await this.repo.getStudentFeePlan(planId);
    if (!plan) throw new AppError(404, 'FEE_PLAN_NOT_FOUND', `Fee plan ${planId} not found`);
    return plan;
  }

  private async requirePayment(paymentId: number) {
    const payment = await this.repo.getPayment(paymentId);
    if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', `Payment ${paymentId} not found`);
    return payment;
  }

  private async requireReceipt(paymentId: number) {
    const receipt = await this.repo.getReceipt(paymentId);
    if (!receipt) throw new AppError(404, 'RECEIPT_NOT_FOUND', `Receipt for payment ${paymentId} not found`);
    return receipt;
  }

  private scopeStudentId(auth: AuthContext, requestedStudentId?: number): number | undefined {
    if (auth.role !== 'STUDENT') return requestedStudentId;
    if (auth.studentId === null) {
      throw new AppError(403, 'STUDENT_PROFILE_REQUIRED', 'No student profile is linked to this account');
    }
    if (requestedStudentId !== undefined && requestedStudentId !== auth.studentId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own fee information');
    }
    return auth.studentId;
  }

  private assertStudentScope(auth: AuthContext, studentId: number): void {
    if (auth.role === 'STUDENT' && auth.studentId !== studentId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own fee information');
    }
  }
}
