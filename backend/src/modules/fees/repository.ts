import type {
  DiscountRow,
  FeeFollowupRow,
  FeeStructureRow,
  InstallmentBalanceRow,
  OutstandingRow,
  PaymentReminderRow,
  PaymentRow,
  ReceiptRow,
  StudentFeePlanRow,
} from './types';

type Pagination = { page: number; limit: number };

export class FeesRepository {
  constructor(private readonly db: D1Database) {}

  // 1. Fee structures: template CRUD, with unique course/year/name enforced by D1.
  async listStructures(filters: Pagination & { courseId?: number; academicYearId?: number }) {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.courseId !== undefined) {
      conditions.push('fp.course_id = ?');
      params.push(filters.courseId);
    }
    if (filters.academicYearId !== undefined) {
      conditions.push('fp.academic_year_id = ?');
      params.push(filters.academicYearId);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = `FROM fee_plans fp
      JOIN courses c ON c.id = fp.course_id
      JOIN academic_years ay ON ay.id = fp.academic_year_id`;
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const result = await this.db.prepare(
      `SELECT fp.id, fp.course_id, c.name AS course_name, fp.academic_year_id,
              ay.name AS academic_year_name, fp.name, fp.base_paise
       ${fromSql} ${whereSql}
       ORDER BY ay.id DESC, c.name, fp.name
       LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<FeeStructureRow>();
    return { rows: result.results, total: count?.total ?? 0 };
  }

  async getStructure(structureId: number): Promise<FeeStructureRow | null> {
    return this.db.prepare(
      `SELECT fp.id, fp.course_id, c.name AS course_name, fp.academic_year_id,
              ay.name AS academic_year_name, fp.name, fp.base_paise
       FROM fee_plans fp
       JOIN courses c ON c.id = fp.course_id
       JOIN academic_years ay ON ay.id = fp.academic_year_id
       WHERE fp.id = ? LIMIT 1`,
    ).bind(structureId).first<FeeStructureRow>();
  }

  async courseExists(courseId: number): Promise<boolean> {
    const row = await this.db.prepare('SELECT 1 AS ok FROM courses WHERE id = ? LIMIT 1')
      .bind(courseId).first<{ ok: number }>();
    return Boolean(row);
  }

  async academicYearExists(academicYearId: number): Promise<boolean> {
    const row = await this.db.prepare('SELECT 1 AS ok FROM academic_years WHERE id = ? LIMIT 1')
      .bind(academicYearId).first<{ ok: number }>();
    return Boolean(row);
  }

  async structureNameExists(
    courseId: number,
    academicYearId: number,
    name: string,
    excludeId?: number,
  ): Promise<boolean> {
    const statement = excludeId === undefined
      ? this.db.prepare(
        'SELECT 1 AS ok FROM fee_plans WHERE course_id = ? AND academic_year_id = ? AND name = ? LIMIT 1',
      ).bind(courseId, academicYearId, name)
      : this.db.prepare(
        'SELECT 1 AS ok FROM fee_plans WHERE course_id = ? AND academic_year_id = ? AND name = ? AND id <> ? LIMIT 1',
      ).bind(courseId, academicYearId, name, excludeId);
    const row = await statement.first<{ ok: number }>();
    return Boolean(row);
  }

  async createStructure(input: {
    courseId: number;
    academicYearId: number;
    name: string;
    basePaise: number;
  }): Promise<number> {
    const result = await this.db.prepare(
      'INSERT INTO fee_plans (course_id, academic_year_id, name, base_paise) VALUES (?, ?, ?, ?)',
    ).bind(input.courseId, input.academicYearId, input.name, input.basePaise).run();
    return Number(result.meta.last_row_id);
  }

  async updateStructure(structureId: number, fields: { name?: string; basePaise?: number }): Promise<void> {
    const updates: string[] = [];
    const values: unknown[] = [];
    if (fields.name !== undefined) {
      updates.push('name = ?');
      values.push(fields.name);
    }
    if (fields.basePaise !== undefined) {
      updates.push('base_paise = ?');
      values.push(fields.basePaise);
    }
    await this.db.prepare(`UPDATE fee_plans SET ${updates.join(', ')} WHERE id = ?`)
      .bind(...values, structureId).run();
  }

  // 2. Fee plans: preserve the selected structure price as an enrollment snapshot.
  async getEnrollmentForAssignment(enrollmentId: number): Promise<{
    id: number;
    student_id: number;
    course_id: number;
    academic_year_id: number;
    status: string;
  } | null> {
    return this.db.prepare(
      `SELECT e.id, e.student_id, b.course_id, b.academic_year_id, e.status
       FROM enrollments e JOIN batches b ON b.id = e.batch_id
       WHERE e.id = ? LIMIT 1`,
    ).bind(enrollmentId).first();
  }

  async hasStudentFeePlan(enrollmentId: number): Promise<boolean> {
    const row = await this.db.prepare('SELECT 1 AS ok FROM student_fee_plans WHERE enrollment_id = ? LIMIT 1')
      .bind(enrollmentId).first<{ ok: number }>();
    return Boolean(row);
  }

  async listPlans(filters: Pagination & {
    studentId?: number;
    enrollmentId?: number;
    status?: string;
  }): Promise<{ rows: StudentFeePlanRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      conditions.push('sfp.enrollment_id = ?');
      params.push(filters.enrollmentId);
    }
    if (filters.status) {
      conditions.push('sfp.status = ?');
      params.push(filters.status);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = this.studentFeePlanFromSql();
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const result = await this.db.prepare(
      `SELECT ${this.studentFeePlanColumns()} ${fromSql} ${whereSql}
       ORDER BY sfp.id DESC LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<StudentFeePlanRow>();
    return { rows: result.results, total: count?.total ?? 0 };
  }

  async getStudentFeePlan(planId: number): Promise<StudentFeePlanRow | null> {
    return this.db.prepare(
      `SELECT ${this.studentFeePlanColumns()} ${this.studentFeePlanFromSql()}
       WHERE sfp.id = ? LIMIT 1`,
    ).bind(planId).first<StudentFeePlanRow>();
  }

  private studentFeePlanFromSql(): string {
    return `FROM student_fee_plans sfp
      JOIN fee_plans fp ON fp.id = sfp.fee_plan_id
      JOIN enrollments e ON e.id = sfp.enrollment_id
      JOIN students s ON s.id = e.student_id
      JOIN batches b ON b.id = e.batch_id
      JOIN courses c ON c.id = b.course_id
      JOIN academic_years ay ON ay.id = b.academic_year_id
      LEFT JOIN v_fee_summary summary ON summary.student_fee_plan_id = sfp.id`;
  }

  private studentFeePlanColumns(): string {
    return `sfp.id, sfp.enrollment_id, sfp.fee_plan_id, fp.name AS fee_plan_name,
      sfp.base_paise, sfp.status, s.id AS student_id, s.name AS student_name,
      s.admission_number, b.id AS batch_id, b.name AS batch_name, c.id AS course_id,
      c.name AS course_name, ay.id AS academic_year_id, ay.name AS academic_year_name,
      COALESCE(summary.concession_paise, 0) AS concession_paise,
      COALESCE(summary.payable_paise, 0) AS payable_paise,
      COALESCE(summary.paid_paise, 0) AS paid_paise,
      COALESCE(summary.outstanding_paise, 0) AS outstanding_paise,
      COALESCE(summary.overdue_paise, 0) AS overdue_paise`;
  }

  async getStructureForAssignment(structureId: number): Promise<{
    id: number;
    course_id: number;
    academic_year_id: number;
    base_paise: number;
  } | null> {
    return this.db.prepare(
      'SELECT id, course_id, academic_year_id, base_paise FROM fee_plans WHERE id = ? LIMIT 1',
    ).bind(structureId).first();
  }

  async assignPlan(enrollmentId: number, structureId: number, basePaise: number): Promise<number> {
    const result = await this.db.prepare(
      `INSERT INTO student_fee_plans (enrollment_id, fee_plan_id, base_paise, status)
       VALUES (?, ?, ?, 'active')`,
    ).bind(enrollmentId, structureId, basePaise).run();
    return Number(result.meta.last_row_id);
  }

  async getPlanFinancialState(planId: number): Promise<{
    base_paise: number;
    concession_paise: number;
    installment_count: number;
    payment_count: number;
  } | null> {
    return this.db.prepare(
      `SELECT sfp.base_paise,
        COALESCE((SELECT SUM(fc.amount_paise) FROM fee_concessions fc WHERE fc.student_fee_plan_id = sfp.id), 0) AS concession_paise,
        (SELECT COUNT(*) FROM fee_installments fi WHERE fi.student_fee_plan_id = sfp.id) AS installment_count,
        (SELECT COUNT(*) FROM payments p WHERE p.student_fee_plan_id = sfp.id) AS payment_count
       FROM student_fee_plans sfp WHERE sfp.id = ? LIMIT 1`,
    ).bind(planId).first();
  }

  // 3. Instalments: expose balances from the canonical reporting view, not re-counted payments.
  async listInstallments(planId: number, today: string): Promise<InstallmentBalanceRow[]> {
    const result = await this.db.prepare(
      `SELECT installment_id, student_fee_plan_id, sequence, due_date, amount_paise,
              paid_paise, outstanding_paise,
              CASE WHEN outstanding_paise = 0 THEN 'paid'
                   WHEN due_date < ? THEN 'overdue'
                   WHEN paid_paise > 0 THEN 'partial'
                   ELSE 'upcoming' END AS status
       FROM v_installment_balance
       WHERE student_fee_plan_id = ?
       ORDER BY sequence, installment_id`,
    ).bind(today, planId).all<InstallmentBalanceRow>();
    return result.results;
  }

  async createInstallments(
    planId: number,
    installments: Array<{ sequence: number; dueDate: string; amountPaise: number }>,
  ): Promise<void> {
    await this.db.batch(installments.map((installment) => this.db.prepare(
      `INSERT INTO fee_installments (student_fee_plan_id, sequence, due_date, amount_paise)
       VALUES (?, ?, ?, ?)`,
    ).bind(planId, installment.sequence, installment.dueDate, installment.amountPaise)));
  }

  // 4. Discounts: concessions are append-only and must be applied before scheduling installments.
  async listDiscounts(planId: number): Promise<DiscountRow[]> {
    const result = await this.db.prepare(
      `SELECT fc.id, fc.student_fee_plan_id, fc.amount_paise, fc.reason, fc.approved_by,
              u.full_name AS approved_by_name
       FROM fee_concessions fc JOIN users u ON u.id = fc.approved_by
       WHERE fc.student_fee_plan_id = ?
       ORDER BY fc.id DESC`,
    ).bind(planId).all<DiscountRow>();
    return result.results;
  }

  async addDiscount(planId: number, amountPaise: number, reason: string, approvedBy: number): Promise<number> {
    const result = await this.db.prepare(
      `INSERT INTO fee_concessions (student_fee_plan_id, amount_paise, reason, approved_by)
       VALUES (?, ?, ?, ?)`,
    ).bind(planId, amountPaise, reason, approvedBy).run();
    return Number(result.meta.last_row_id);
  }

  // 5. Payment collection and 6. payment history share the immutable payments ledger.
  async hasExternalPaymentId(externalPaymentId: string): Promise<boolean> {
    const row = await this.db.prepare('SELECT 1 AS ok FROM payments WHERE external_payment_id = ? LIMIT 1')
      .bind(externalPaymentId).first<{ ok: number }>();
    return Boolean(row);
  }

  async createPayment(input: {
    studentFeePlanId: number;
    method: string;
    amountPaise: number;
    externalPaymentId: string | null;
    receivedAt: string;
    allocations: Array<{ installmentId: number; amountPaise: number }>;
    receiptNumber: string;
    actorId: number;
  }): Promise<number> {
    const statements: D1PreparedStatement[] = [
      this.db.prepare(
        `INSERT INTO payments
          (student_fee_plan_id, order_id, method, amount_paise, status, external_payment_id, received_at)
         VALUES (?, NULL, ?, ?, 'confirmed', ?, ?)`,
      ).bind(
        input.studentFeePlanId,
        input.method,
        input.amountPaise,
        input.externalPaymentId,
        input.receivedAt,
      ),
    ];

    if (input.allocations.length) {
      const valuesSql = input.allocations.map(() => '((SELECT MAX(id) FROM payments), ?, ?)').join(', ');
      const allocationValues = input.allocations.flatMap((allocation) => [
        allocation.installmentId,
        allocation.amountPaise,
      ]);
      statements.push(this.db.prepare(
        `INSERT INTO payment_allocations (payment_id, installment_id, amount_paise)
         VALUES ${valuesSql}`,
      ).bind(...allocationValues));
    }

    statements.push(
      this.db.prepare(
        `INSERT INTO fee_receipts (payment_id, receipt_number, object_key, issued_at)
         VALUES ((SELECT MAX(id) FROM payments), ?, NULL, ?)`,
      ).bind(input.receiptNumber, input.receivedAt),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, 'payment', (SELECT MAX(id) FROM payments), 'payment_collected', ?, ?)`,
      ).bind(input.actorId, input.method, input.receivedAt),
    );

    // D1 executes each batch atomically and in order, so MAX(id) refers to this batch's payment.
    const result = await this.db.batch(statements);
    return Number(result[0].meta.last_row_id);
  }

  async listPayments(filters: Pagination & {
    studentId?: number;
    studentFeePlanId?: number;
    status?: string;
    method?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<{ rows: PaymentRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.studentFeePlanId !== undefined) {
      conditions.push('p.student_fee_plan_id = ?');
      params.push(filters.studentFeePlanId);
    }
    if (filters.status) {
      conditions.push('p.status = ?');
      params.push(filters.status);
    }
    if (filters.method) {
      conditions.push('p.method = ?');
      params.push(filters.method);
    }
    if (filters.fromDate) {
      conditions.push('substr(p.received_at, 1, 10) >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      conditions.push('substr(p.received_at, 1, 10) <= ?');
      params.push(filters.toDate);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = `FROM payments p
      JOIN student_fee_plans sfp ON sfp.id = p.student_fee_plan_id
      JOIN enrollments e ON e.id = sfp.enrollment_id
      JOIN students s ON s.id = e.student_id`;
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const result = await this.db.prepare(
      `SELECT p.id, p.student_fee_plan_id, s.id AS student_id, s.name AS student_name,
              s.admission_number, p.method, p.amount_paise, p.status, p.external_payment_id,
              p.received_at, r.receipt_number,
              COALESCE((SELECT SUM(pa.amount_paise) FROM payment_allocations pa
                        WHERE pa.payment_id = p.id), 0) AS allocated_paise,
              COALESCE((SELECT SUM(ref.amount_paise) FROM refunds ref
                        JOIN payment_allocations pa ON pa.id = ref.allocation_id
                        WHERE pa.payment_id = p.id AND ref.status = 'confirmed'), 0) AS refunded_paise
       ${fromSql} LEFT JOIN fee_receipts r ON r.payment_id = p.id
       ${whereSql}
       ORDER BY p.received_at DESC, p.id DESC LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<PaymentRow>();
    return { rows: result.results, total: count?.total ?? 0 };
  }

  async getPayment(paymentId: number): Promise<PaymentRow | null> {
    return this.db.prepare(
      `SELECT p.id, p.student_fee_plan_id, s.id AS student_id, s.name AS student_name,
              s.admission_number, p.method, p.amount_paise, p.status, p.external_payment_id,
              p.received_at, r.receipt_number,
              COALESCE((SELECT SUM(pa.amount_paise) FROM payment_allocations pa
                        WHERE pa.payment_id = p.id), 0) AS allocated_paise,
              COALESCE((SELECT SUM(ref.amount_paise) FROM refunds ref
                        JOIN payment_allocations pa ON pa.id = ref.allocation_id
                        WHERE pa.payment_id = p.id AND ref.status = 'confirmed'), 0) AS refunded_paise
       FROM payments p
       JOIN student_fee_plans sfp ON sfp.id = p.student_fee_plan_id
       JOIN enrollments e ON e.id = sfp.enrollment_id
       JOIN students s ON s.id = e.student_id
       LEFT JOIN fee_receipts r ON r.payment_id = p.id
       WHERE p.id = ? LIMIT 1`,
    ).bind(paymentId).first<PaymentRow>();
  }

  // 7. Receipts: metadata only; no PDF is fabricated without an object-storage binding.
  async getReceipt(paymentId: number): Promise<ReceiptRow | null> {
    return this.db.prepare(
      `SELECT r.id, r.payment_id, r.receipt_number, r.object_key, r.issued_at,
              p.amount_paise, p.method, p.received_at, s.id AS student_id,
              s.name AS student_name, s.admission_number, fp.name AS fee_plan_name
       FROM fee_receipts r
       JOIN payments p ON p.id = r.payment_id
       JOIN student_fee_plans sfp ON sfp.id = p.student_fee_plan_id
       JOIN fee_plans fp ON fp.id = sfp.fee_plan_id
       JOIN enrollments e ON e.id = sfp.enrollment_id
       JOIN students s ON s.id = e.student_id
       WHERE r.payment_id = ? LIMIT 1`,
    ).bind(paymentId).first<ReceiptRow>();
  }

  async createReceiptIfMissing(paymentId: number, receiptNumber: string, issuedAt: string): Promise<void> {
    await this.db.prepare(
      `INSERT INTO fee_receipts (payment_id, receipt_number, object_key, issued_at)
       SELECT id, ?, NULL, ? FROM payments WHERE id = ? AND status = 'confirmed'
       ON CONFLICT(payment_id) DO NOTHING`,
    ).bind(receiptNumber, issuedAt, paymentId).run();
  }

  // 8. Outstanding dues: use the canonical summary view for plan-level totals.
  async listOutstanding(filters: Pagination & {
    studentId?: number;
    enrollmentId?: number;
    overdueOnly?: boolean;
    today: string;
  }): Promise<{ rows: OutstandingRow[]; total: number }> {
    const conditions: string[] = ['summary.outstanding_paise > 0'];
    const params: unknown[] = [];
    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.enrollmentId !== undefined) {
      conditions.push('sfp.enrollment_id = ?');
      params.push(filters.enrollmentId);
    }
    if (filters.overdueOnly) {
      conditions.push(
        `EXISTS (
          SELECT 1 FROM v_installment_balance overdue_installment
          WHERE overdue_installment.student_fee_plan_id = sfp.id
            AND overdue_installment.outstanding_paise > 0
            AND overdue_installment.due_date < ?
        )`,
      );
      params.push(filters.today);
    }
    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const fromSql = `FROM v_fee_summary summary
      JOIN student_fee_plans sfp ON sfp.id = summary.student_fee_plan_id
      JOIN enrollments e ON e.id = summary.enrollment_id
      JOIN students s ON s.id = e.student_id
      JOIN batches b ON b.id = e.batch_id
      JOIN courses c ON c.id = b.course_id
      JOIN academic_years ay ON ay.id = b.academic_year_id`;
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const result = await this.db.prepare(
      `SELECT sfp.id AS student_fee_plan_id, e.id AS enrollment_id,
              s.id AS student_id, s.name AS student_name, s.admission_number,
              b.name AS batch_name, c.name AS course_name, ay.name AS academic_year_name,
              summary.payable_paise, summary.paid_paise, summary.outstanding_paise,
              COALESCE((
                SELECT SUM(overdue_installment.outstanding_paise)
                FROM v_installment_balance overdue_installment
                WHERE overdue_installment.student_fee_plan_id = sfp.id
                  AND overdue_installment.outstanding_paise > 0
                  AND overdue_installment.due_date < ?
              ), 0) AS overdue_paise
       ${fromSql} ${whereSql}
       ORDER BY overdue_paise DESC, s.name, sfp.id
       LIMIT ? OFFSET ?`,
    ).bind(filters.today, ...params, filters.limit, (filters.page - 1) * filters.limit).all<OutstandingRow>();
    return { rows: result.results, total: count?.total ?? 0 };
  }

  // 9. Fee recovery: operational follow-ups are separate from immutable payment history.
  async listFollowups(filters: Pagination & {
    studentId?: number;
    studentFeePlanId?: number;
    status?: string;
  }): Promise<{ rows: FeeFollowupRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.studentFeePlanId !== undefined) {
      conditions.push('ff.student_fee_plan_id = ?');
      params.push(filters.studentFeePlanId);
    }
    if (filters.status) {
      conditions.push('ff.status = ?');
      params.push(filters.status);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = `FROM fee_followups ff
      JOIN student_fee_plans sfp ON sfp.id = ff.student_fee_plan_id
      JOIN enrollments e ON e.id = sfp.enrollment_id
      JOIN students s ON s.id = e.student_id
      JOIN users owner ON owner.id = ff.owner_id`;
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const result = await this.db.prepare(
      `SELECT ff.id, ff.student_fee_plan_id, s.id AS student_id, s.name AS student_name,
              s.admission_number, ff.owner_id, owner.full_name AS owner_name,
              ff.promised_date, ff.remarks, ff.status
       ${fromSql} ${whereSql}
       ORDER BY CASE ff.status WHEN 'open' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
                ff.promised_date, ff.id DESC
       LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<FeeFollowupRow>();
    return { rows: result.results, total: count?.total ?? 0 };
  }

  async createFollowup(input: {
    studentFeePlanId: number;
    ownerId: number;
    promisedDate: string | null;
    remarks: string | null;
  }): Promise<number> {
    const result = await this.db.prepare(
      `INSERT INTO fee_followups (student_fee_plan_id, owner_id, promised_date, remarks, status)
       VALUES (?, ?, ?, ?, 'open')`,
    ).bind(input.studentFeePlanId, input.ownerId, input.promisedDate, input.remarks).run();
    return Number(result.meta.last_row_id);
  }

  async getFollowup(followupId: number): Promise<FeeFollowupRow | null> {
    return this.db.prepare(
      `SELECT ff.id, ff.student_fee_plan_id, s.id AS student_id, s.name AS student_name,
              s.admission_number, ff.owner_id, owner.full_name AS owner_name,
              ff.promised_date, ff.remarks, ff.status
       FROM fee_followups ff
       JOIN student_fee_plans sfp ON sfp.id = ff.student_fee_plan_id
       JOIN enrollments e ON e.id = sfp.enrollment_id
       JOIN students s ON s.id = e.student_id
       JOIN users owner ON owner.id = ff.owner_id
       WHERE ff.id = ? LIMIT 1`,
    ).bind(followupId).first<FeeFollowupRow>();
  }

  async updateFollowup(followupId: number, fields: {
    promisedDate?: string | null;
    remarks?: string | null;
    status?: string;
  }): Promise<void> {
    const updates: string[] = [];
    const values: unknown[] = [];
    if (fields.promisedDate !== undefined) {
      updates.push('promised_date = ?');
      values.push(fields.promisedDate);
    }
    if (fields.remarks !== undefined) {
      updates.push('remarks = ?');
      values.push(fields.remarks);
    }
    if (fields.status !== undefined) {
      updates.push('status = ?');
      values.push(fields.status);
    }
    await this.db.prepare(`UPDATE fee_followups SET ${updates.join(', ')} WHERE id = ?`)
      .bind(...values, followupId).run();
  }

  // 10. Payment reminders: enqueue a consent-checked communication event, never send directly.
  async getInstallmentForReminder(installmentId: number): Promise<{
    installment_id: number;
    student_fee_plan_id: number;
    enrollment_id: number;
    outstanding_paise: number;
    guardian_id: number | null;
    guardian_phone: string | null;
    guardian_verified_at: string | null;
    guardian_whatsapp_opt_in: number | null;
  } | null> {
    return this.db.prepare(
      `SELECT i.installment_id, i.student_fee_plan_id, sfp.enrollment_id,
              i.outstanding_paise,
              (SELECT g.id FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
               WHERE sg.student_id = e.student_id AND sg.is_primary = 1 LIMIT 1) AS guardian_id,
              (SELECT g.phone FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
               WHERE sg.student_id = e.student_id AND sg.is_primary = 1 LIMIT 1) AS guardian_phone,
              (SELECT g.verified_at FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
               WHERE sg.student_id = e.student_id AND sg.is_primary = 1 LIMIT 1) AS guardian_verified_at,
              (SELECT g.whatsapp_opt_in FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
               WHERE sg.student_id = e.student_id AND sg.is_primary = 1 LIMIT 1) AS guardian_whatsapp_opt_in
       FROM v_installment_balance i
       JOIN student_fee_plans sfp ON sfp.id = i.student_fee_plan_id AND sfp.status = 'active'
       JOIN enrollments e ON e.id = sfp.enrollment_id
       WHERE i.installment_id = ? LIMIT 1`,
    ).bind(installmentId).first();
  }

  async listOverdueInstallments(filters: Pagination & {
    studentId?: number;
    batchId?: number;
    today: string;
  }) {
    const conditions: string[] = ['i.outstanding_paise > 0', 'i.due_date < ?'];
    const params: unknown[] = [filters.today];
    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.batchId !== undefined) {
      conditions.push('e.batch_id = ?');
      params.push(filters.batchId);
    }
    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const fromSql = `FROM v_installment_balance i
      JOIN student_fee_plans sfp ON sfp.id = i.student_fee_plan_id AND sfp.status = 'active'
      JOIN enrollments e ON e.id = sfp.enrollment_id
      JOIN students s ON s.id = e.student_id
      JOIN batches b ON b.id = e.batch_id`;
    const count = await this.db
      .prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();
    const rows = await this.db
      .prepare(
        `SELECT i.installment_id, i.student_fee_plan_id, i.sequence, i.due_date,
                i.amount_paise, i.paid_paise, i.outstanding_paise, 'overdue' AS status,
                s.id AS student_id, s.name AS student_name, s.admission_number,
                b.id AS batch_id, b.name AS batch_name
         ${fromSql} ${whereSql}
         ORDER BY i.due_date ASC, i.installment_id ASC
         LIMIT ? OFFSET ?`,
      )
      .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
      .all();
    return { rows: rows.results, total: count?.total ?? 0 };
  }

  async getAllocationForRefund(allocationId: number): Promise<{
    id: number;
    payment_id: number;
    installment_id: number;
    amount_paise: number;
    refunded_paise: number;
    student_id: number;
    payment_status: string;
  } | null> {
    return this.db
      .prepare(
        `SELECT pa.id, pa.payment_id, pa.installment_id, pa.amount_paise,
                p.status AS payment_status, e.student_id,
                COALESCE((SELECT SUM(r.amount_paise) FROM refunds r WHERE r.allocation_id = pa.id AND r.status = 'confirmed'), 0) AS refunded_paise
         FROM payment_allocations pa
         JOIN payments p ON p.id = pa.payment_id
         JOIN student_fee_plans sfp ON sfp.id = p.student_fee_plan_id
         JOIN enrollments e ON e.id = sfp.enrollment_id
         WHERE pa.id = ? LIMIT 1`,
      )
      .bind(allocationId)
      .first();
  }

  async hasExternalRefundId(externalRefundId: string): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 AS ok FROM refunds WHERE external_refund_id = ? LIMIT 1')
      .bind(externalRefundId)
      .first<{ ok: number }>();
    return Boolean(row);
  }

  async createRefund(input: {
    allocationId: number;
    paymentId: number;
    amountPaise: number;
    reason: string;
    externalRefundId: string | null;
    refundedAt: string;
    actorId: number;
  }): Promise<number> {
    const inserted = await this.db
      .prepare(
        `INSERT INTO refunds (allocation_id, amount_paise, status, reason, external_refund_id, refunded_at)
         VALUES (?, ?, 'confirmed', ?, ?, ?)`,
      )
      .bind(input.allocationId, input.amountPaise, input.reason, input.externalRefundId, input.refundedAt)
      .run();
    const refundId = Number(inserted.meta.last_row_id);
    await this.db
      .prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, 'payment', ?, 'refund_confirmed', ?, ?)`,
      )
      .bind(input.actorId, input.paymentId, `Refund #${refundId} (${input.amountPaise} paise): ${input.reason}`, input.refundedAt)
      .run();
    return refundId;
  }

  async correctPayment(input: {
    paymentId: number;
    method?: string;
    externalPaymentId?: string | null;
    reason: string;
    actorId: number;
    now: string;
  }): Promise<void> {
    const updates: string[] = [];
    const values: unknown[] = [];
    if (input.method !== undefined) {
      updates.push('method = ?');
      values.push(input.method);
    }
    if (input.externalPaymentId !== undefined) {
      updates.push('external_payment_id = ?');
      values.push(input.externalPaymentId);
    }
    await this.db.batch([
      this.db
        .prepare(`UPDATE payments SET ${updates.join(', ')} WHERE id = ?`)
        .bind(...values, input.paymentId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           VALUES (?, 'payment', ?, 'payment_corrected', ?, ?)`,
        )
        .bind(input.actorId, input.paymentId, input.reason, input.now),
    ]);
  }

  async createReminder(input: {
    enrollmentId: number;
    installmentId: number;
    guardianId: number;
    dueAt: string;
    status: 'pending' | 'suppressed';
    now: string;
  }): Promise<number> {
    const inserted = await this.db
      .prepare(
        `INSERT INTO notification_events
          (enrollment_id, event_type, source_type, source_id, source_version, due_at, status)
         VALUES (?, 'fee_reminder', 'fee_installment', ?,
           COALESCE((
             SELECT MAX(source_version) + 1 FROM notification_events
             WHERE event_type = 'fee_reminder' AND source_type = 'fee_installment'
               AND source_id = ? AND enrollment_id = ?
           ), 1), ?, ?)`,
      )
      .bind(input.enrollmentId, input.installmentId, input.installmentId, input.enrollmentId, input.dueAt, input.status)
      .run();
    const eventId = Number(inserted.meta.last_row_id);
    try {
      await this.db
        .prepare(
          `INSERT INTO notification_deliveries (event_id, guardian_id, channel, status, updated_at)
           VALUES (?, ?, 'whatsapp', ?, ?)`,
        )
        .bind(eventId, input.guardianId, input.status, input.now)
        .run();
    } catch (err) {
      await this.db.prepare('DELETE FROM notification_events WHERE id = ?').bind(eventId).run();
      throw err;
    }
    return eventId;
  }

  async listReminders(filters: Pagination & { studentId?: number; status?: string }): Promise<{
    rows: PaymentReminderRow[];
    total: number;
  }> {
    const conditions: string[] = ["ne.event_type = 'fee_reminder'"];
    const params: unknown[] = [];
    if (filters.studentId !== undefined) {
      conditions.push('e.student_id = ?');
      params.push(filters.studentId);
    }
    if (filters.status) {
      conditions.push('ne.status = ?');
      params.push(filters.status);
    }
    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const fromSql = `FROM notification_events ne
      JOIN enrollments e ON e.id = ne.enrollment_id
      JOIN students s ON s.id = e.student_id
      JOIN student_fee_plans sfp ON sfp.enrollment_id = e.id
      JOIN fee_installments fi ON fi.id = ne.source_id AND fi.student_fee_plan_id = sfp.id
      LEFT JOIN notification_deliveries nd ON nd.event_id = ne.id AND nd.channel = 'whatsapp'`;
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const result = await this.db.prepare(
      `SELECT ne.id, e.id AS enrollment_id, sfp.id AS student_fee_plan_id,
              s.id AS student_id, s.name AS student_name, s.admission_number,
              fi.id AS installment_id, ne.due_at, ne.status, nd.status AS delivery_status
       ${fromSql} ${whereSql}
       ORDER BY ne.due_at DESC, ne.id DESC LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<PaymentReminderRow>();
    return { rows: result.results, total: count?.total ?? 0 };
  }
}
