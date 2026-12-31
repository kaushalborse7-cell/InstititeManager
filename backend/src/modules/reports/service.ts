import type { z } from 'zod';
import {
  AppError,
  getKolkataDateString,
  isoToKolkataDateString,
  nowUtcIso,
  requireRole,
  type AuthContext,
  type Env,
} from '../../core';
import { generateXlsxBuffer } from './excel';
import { generatePdfBuffer } from './pdf';
import { ReportsRepository } from './repository';
import {
  academicReportFilterSchema,
  attendanceReportFilterSchema,
  createExportRequestSchema,
  dashboardQuerySchema,
  examReportFilterSchema,
  feeOutstandingFilterSchema,
  feeReportFilterSchema,
  listExportsQuerySchema,
  savedReportCreateSchema,
  savedReportUpdateSchema,
  teacherReportFilterSchema,
} from './schemas';
import type {
  AttendanceReportRow,
  AttendanceTrendPeriod,
  DatePreset,
  ExamReportRow,
  ExportFormat,
  GradingRuleRow,
  InstallmentBalanceRow,
  PaginationMeta,
  ReportExportDocument,
  ReportKey,
} from './types';

export const MAX_EXPORT_ROWS = 5000;

// ---------------------------------------------------------------------------
// Pure Helpers (Exported for Deterministic Calculation Testing)
// ---------------------------------------------------------------------------

export function round2(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

export function diffDays(fromDateYmd: string, toDateYmd: string): number {
  const from = Date.parse(`${fromDateYmd}T00:00:00Z`);
  const to = Date.parse(`${toDateYmd}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.floor((to - from) / 86_400_000);
}

export function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function resolveDatePreset(
  preset: DatePreset | undefined,
  todayKolkata: string,
  explicitFrom?: string,
  explicitTo?: string,
  academicYear?: { start_date: string; end_date: string } | null,
): { dateFrom: string | null; dateTo: string | null } {
  if (!preset || preset === 'custom') {
    return { dateFrom: explicitFrom ?? null, dateTo: explicitTo ?? null };
  }
  const today = new Date(`${todayKolkata}T00:00:00Z`);
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth(); // 0-indexed
  const dow = today.getUTCDay() || 7; // Mon=1..Sun=7

  switch (preset) {
    case 'today':
      return { dateFrom: todayKolkata, dateTo: todayKolkata };
    case 'yesterday': {
      const y = addDaysYmd(todayKolkata, -1);
      return { dateFrom: y, dateTo: y };
    }
    case 'current_week':
      return { dateFrom: addDaysYmd(todayKolkata, -(dow - 1)), dateTo: todayKolkata };
    case 'previous_week': {
      const end = addDaysYmd(todayKolkata, -dow);
      return { dateFrom: addDaysYmd(end, -6), dateTo: end };
    }
    case 'current_month': {
      const start = `${year}-${String(month + 1).padStart(2, '0')}-01`;
      const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const end = `${year}-${String(month + 1).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
      return { dateFrom: start, dateTo: end };
    }
    case 'previous_month': {
      const prevYear = month === 0 ? year - 1 : year;
      const prevMonth = month === 0 ? 11 : month - 1;
      const start = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-01`;
      const last = new Date(Date.UTC(prevYear, prevMonth + 1, 0)).getUTCDate();
      const end = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
      return { dateFrom: start, dateTo: end };
    }
    case 'current_academic_year':
      return academicYear
        ? { dateFrom: academicYear.start_date, dateTo: academicYear.end_date }
        : { dateFrom: null, dateTo: null };
  }
}

export function classifyOverdueBucket(
  dueDate: string,
  outstandingPaise: number,
  todayKolkata: string,
): { status: 'paid' | 'partial' | 'overdue' | 'upcoming'; overdueDays: number; agingBucket: string } {
  if (outstandingPaise <= 0) {
    return { status: 'paid', overdueDays: 0, agingBucket: 'paid' };
  }
  const days = diffDays(dueDate, todayKolkata);
  if (days < 0) return { status: 'upcoming', overdueDays: 0, agingBucket: 'upcoming' };
  if (days === 0) return { status: 'overdue', overdueDays: 0, agingBucket: 'due_today' };
  if (days <= 7) return { status: 'overdue', overdueDays: days, agingBucket: '1_7_days' };
  if (days <= 15) return { status: 'overdue', overdueDays: days, agingBucket: '8_15_days' };
  if (days <= 30) return { status: 'overdue', overdueDays: days, agingBucket: '16_30_days' };
  if (days <= 60) return { status: 'overdue', overdueDays: days, agingBucket: '31_60_days' };
  return { status: 'overdue', overdueDays: days, agingBucket: 'over_60_days' };
}

export function inspectGradingRules(rules: GradingRuleRow[]) {
  const warnings: string[] = [];
  for (const r of rules) {
    const label = r.grade.trim().toLowerCase();
    if ((label === 'f' || label === 'fail') && r.is_passing === 1) {
      warnings.push(
        `Grade "${r.grade}" (${r.min_percent}%-${r.max_percent}%) has is_passing=1. Pass/fail counts use authoritative exam pass_marks instead.`,
      );
    }
  }
  return { isConsistent: warnings.length === 0, warnings };
}

function summarizeAttendanceRows(rows: AttendanceReportRow[]) {
  let present = 0;
  let absent = 0;
  let late = 0;
  let approvedLeave = 0;
  for (const r of rows) {
    if (r.status === 'present') present += 1;
    else if (r.status === 'absent') absent += 1;
    else if (r.status === 'late') late += 1;
    else if (r.status === 'leave') approvedLeave += 1;
  }
  const attended = present + late;
  const eligibleSessions = present + absent + late;
  return {
    recordedSessions: rows.length,
    eligibleSessions,
    present,
    absent,
    late,
    approvedLeave,
    attended,
    attendancePercent: eligibleSessions > 0 ? round2((attended / eligibleSessions) * 100) : null,
  };
}

function bucketKeyForDate(dateYmd: string, period: AttendanceTrendPeriod): string {
  if (period === 'daily') return dateYmd;
  if (period === 'monthly') return dateYmd.slice(0, 7);
  const d = new Date(`${dateYmd}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  const thursday = new Date(d);
  thursday.setUTCDate(d.getUTCDate() - day + 4);
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${thursday.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function paginate<T>(items: T[], page: number, limit: number): { items: T[]; meta: PaginationMeta } {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return { items: items.slice(start, start + limit), meta: { total, page, limit, totalPages } };
}

function validateSavedFiltersForKey(reportKey: ReportKey, filters: Record<string, unknown>) {
  switch (reportKey) {
    case 'fee-collection':
      return feeReportFilterSchema.parse(filters);
    case 'fee-outstanding':
      return feeOutstandingFilterSchema.parse(filters);
    case 'attendance':
    case 'attendance-shortage':
    case 'attendance-late':
      return attendanceReportFilterSchema.parse(filters);
    case 'examination':
      return examReportFilterSchema.parse(filters);
    case 'academic':
    case 'homework':
    case 'syllabus':
      return academicReportFilterSchema.parse(filters);
    case 'teacher':
      return teacherReportFilterSchema.parse(filters);
    case 'student':
    case 'batch':
      return academicReportFilterSchema.parse(filters);
  }
}

function summarizeExamRows(rows: ExamReportRow[], gradingRules: GradingRuleRow[]) {
  let scored = 0;
  let absent = 0;
  let exempted = 0;
  let pending = 0;
  let passed = 0;
  let failed = 0;
  let weightedObt = 0;
  let weightedMax = 0;
  const percents: number[] = [];
  const gradeCounts = new Map<string, number>();

  for (const r of rows) {
    if (r.is_exempted === 1 || r.eligibility_status === 'exempted') {
      exempted += 1;
    } else if (r.mark_status === 'absent') {
      absent += 1;
      failed += 1;
    } else if (r.mark_status === 'scored' && r.marks !== null && r.max_marks > 0) {
      scored += 1;
      weightedObt += r.marks * r.weightage;
      weightedMax += r.max_marks * r.weightage;
      const pct = (r.marks / r.max_marks) * 100;
      percents.push(pct);
      if (r.marks >= r.pass_marks) passed += 1;
      else failed += 1;

      const rounded = Math.round(pct);
      const matched = gradingRules.find((g) => rounded >= g.min_percent && rounded <= g.max_percent);
      if (matched) gradeCounts.set(matched.grade, (gradeCounts.get(matched.grade) ?? 0) + 1);
    } else {
      pending += 1;
    }
  }

  const passDenom = passed + failed;
  const mean =
    percents.length > 0 ? round2(percents.reduce((a, b) => a + b, 0) / percents.length) : null;

  return {
    totalCandidates: rows.length,
    scored,
    absent,
    exempted,
    pending,
    passed,
    failed,
    passPercent: passDenom > 0 ? round2((passed / passDenom) * 100) : null,
    weightedPercent: weightedMax > 0 ? round2((weightedObt / weightedMax) * 100) : null,
    averagePercent: mean,
    highestPercent: percents.length > 0 ? round2(Math.max(...percents)) : null,
    lowestPercent: percents.length > 0 ? round2(Math.min(...percents)) : null,
    gradeDistribution: Array.from(gradeCounts.entries()).map(([grade, count]) => ({ grade, count })),
    gradingConfig: inspectGradingRules(gradingRules),
  };
}

// ---------------------------------------------------------------------------
// Reports Service
// ---------------------------------------------------------------------------

export class ReportsService {
  private readonly repo: ReportsRepository;

  constructor(private readonly env: Env) {
    this.repo = new ReportsRepository(env.DB);
  }

  private async resolveFilterDates(
    preset: DatePreset | undefined,
    dateFrom?: string,
    dateTo?: string,
  ) {
    const todayKolkata = getKolkataDateString();
    const ay = preset === 'current_academic_year' ? await this.repo.getCurrentAcademicYear() : null;
    return resolveDatePreset(preset, todayKolkata, dateFrom, dateTo, ay);
  }

  // -------------------------------------------------------------------------
  // 12.1 Fee Collection Reports (ADMIN ONLY — integer paise)
  // -------------------------------------------------------------------------

  private async computeFeeCollections(
    query: z.infer<typeof feeReportFilterSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const resolved = await this.resolveFilterDates(query.datePreset, query.dateFrom, query.dateTo);

    const [payments, refunds] = await Promise.all([
      this.repo.getPaymentTransactions({
        academicYearId: query.academicYearId,
        branchId: query.branchId,
        courseId: query.courseId,
        batchId: query.batchId,
        studentId: query.studentId,
        enrollmentId: query.enrollmentId,
        method: query.method,
        status: query.status,
        dateFrom: resolved.dateFrom ?? undefined,
        dateTo: resolved.dateTo ?? undefined,
        search: query.search,
      }),
      this.repo.getConfirmedRefundEvents({
        academicYearId: query.academicYearId,
        branchId: query.branchId,
        courseId: query.courseId,
        batchId: query.batchId,
        studentId: query.studentId,
        enrollmentId: query.enrollmentId,
        method: query.method,
        dateFrom: resolved.dateFrom ?? undefined,
        dateTo: resolved.dateTo ?? undefined,
      }),
    ]);

    // Summary strictly uses confirmed payments minus confirmed refunds (integer paise).
    let grossConfirmedPaise = 0;
    let allocatedConfirmedPaise = 0;
    let pendingExcludedPaise = 0;
    let failedExcludedPaise = 0;
    let confirmedCount = 0;
    const byMethod = new Map<string, { grossPaise: number; count: number; refundPaise: number }>();
    const byBatch = new Map<string, { batchId: number; batchName: string; grossPaise: number; refundPaise: number; count: number }>();
    const byCourse = new Map<string, { courseId: number; courseName: string; grossPaise: number; refundPaise: number; count: number }>();

    for (const p of payments) {
      if (p.status === 'confirmed') {
        confirmedCount += 1;
        grossConfirmedPaise += p.amount_paise;
        allocatedConfirmedPaise += p.allocated_paise;

        const m = byMethod.get(p.method) ?? { grossPaise: 0, count: 0, refundPaise: 0 };
        m.grossPaise += p.amount_paise;
        m.count += 1;
        byMethod.set(p.method, m);

        const bKey = String(p.batch_id);
        const b = byBatch.get(bKey) ?? {
          batchId: p.batch_id,
          batchName: p.batch_name,
          grossPaise: 0,
          refundPaise: 0,
          count: 0,
        };
        b.grossPaise += p.amount_paise;
        b.count += 1;
        byBatch.set(bKey, b);

        const cKey = String(p.course_id);
        const c = byCourse.get(cKey) ?? {
          courseId: p.course_id,
          courseName: p.course_name,
          grossPaise: 0,
          refundPaise: 0,
          count: 0,
        };
        c.grossPaise += p.amount_paise;
        c.count += 1;
        byCourse.set(cKey, c);
      } else if (p.status === 'pending') {
        pendingExcludedPaise += p.amount_paise;
      } else if (p.status === 'failed') {
        failedExcludedPaise += p.amount_paise;
      }
    }

    let confirmedRefundPaise = 0;
    for (const r of refunds) {
      confirmedRefundPaise += r.amount_paise;
      const m = byMethod.get(r.method) ?? { grossPaise: 0, count: 0, refundPaise: 0 };
      m.refundPaise += r.amount_paise;
      byMethod.set(r.method, m);

      const bKey = String(r.batch_id);
      const b = byBatch.get(bKey) ?? {
        batchId: r.batch_id,
        batchName: r.batch_name,
        grossPaise: 0,
        refundPaise: 0,
        count: 0,
      };
      b.refundPaise += r.amount_paise;
      byBatch.set(bKey, b);

      const cKey = String(r.course_id);
      const c = byCourse.get(cKey) ?? {
        courseId: r.course_id,
        courseName: r.course_name,
        grossPaise: 0,
        refundPaise: 0,
        count: 0,
      };
      c.refundPaise += r.amount_paise;
      byCourse.set(cKey, c);
    }

    const netCollectionPaise = grossConfirmedPaise - confirmedRefundPaise;
    const unallocatedConfirmedPaise = grossConfirmedPaise - allocatedConfirmedPaise;

    const sortedItems = [...payments].sort((a, b) => {
      let cmp = 0;
      if (query.sortBy === 'receivedAt') cmp = a.received_at.localeCompare(b.received_at);
      else if (query.sortBy === 'amountPaise') cmp = a.amount_paise - b.amount_paise;
      else if (query.sortBy === 'studentName') cmp = a.student_name.localeCompare(b.student_name);
      else if (query.sortBy === 'batchName') cmp = a.batch_name.localeCompare(b.batch_name);
      return query.sortOrder === 'asc' ? cmp || a.payment_id - b.payment_id : -cmp || b.payment_id - a.payment_id;
    });

    const summary = {
      confirmedPaymentsCount: confirmedCount,
      confirmedRefundsCount: refunds.length,
      grossCollectionPaise: grossConfirmedPaise,
      refundPaise: confirmedRefundPaise,
      netCollectionPaise,
      allocatedConfirmedPaise,
      unallocatedConfirmedPaise,
      pendingExcludedPaise,
      failedExcludedPaise,
      byMethod: Array.from(byMethod.entries()).map(([method, v]) => ({
        method,
        count: v.count,
        grossCollectionPaise: v.grossPaise,
        refundPaise: v.refundPaise,
        netCollectionPaise: v.grossPaise - v.refundPaise,
      })),
      byBatch: Array.from(byBatch.values()).map((b) => ({
        batchId: b.batchId,
        batchName: b.batchName,
        count: b.count,
        grossCollectionPaise: b.grossPaise,
        refundPaise: b.refundPaise,
        netCollectionPaise: b.grossPaise - b.refundPaise,
      })),
      byCourse: Array.from(byCourse.values()).map((c) => ({
        courseId: c.courseId,
        courseName: c.courseName,
        count: c.count,
        grossCollectionPaise: c.grossPaise,
        refundPaise: c.refundPaise,
        netCollectionPaise: c.grossPaise - c.refundPaise,
      })),
    };

    return { resolved, payments: sortedItems, refunds, summary };
  }

  async getFeeCollections(query: z.infer<typeof feeReportFilterSchema>, auth: AuthContext) {
    const { resolved, payments, summary } = await this.computeFeeCollections(query, auth);
    const paged = paginate(
      payments.map((p) => ({
        paymentId: p.payment_id,
        receiptNumber: p.receipt_number,
        paymentDate: p.payment_date,
        receivedAt: p.received_at,
        studentId: p.student_id,
        studentName: p.student_name,
        admissionNumber: p.admission_number,
        enrollmentId: p.enrollment_id,
        batchId: p.batch_id,
        batchName: p.batch_name,
        courseName: p.course_name,
        method: p.method,
        status: p.status,
        amountPaise: p.amount_paise,
        allocatedPaise: p.allocated_paise,
        refundPaise: p.refunded_paise,
        netPaise: p.status === 'confirmed' ? p.amount_paise - p.refunded_paise : 0,
      })),
      query.page,
      query.limit,
    );
    return { items: paged.items, summary, dateRange: resolved, meta: paged.meta };
  }

  async getFeeCollectionsSummary(query: z.infer<typeof feeReportFilterSchema>, auth: AuthContext) {
    const { resolved, summary } = await this.computeFeeCollections(query, auth);
    return { dateRange: resolved, ...summary };
  }

  async getFeeCollectionsTrends(query: z.infer<typeof feeReportFilterSchema>, auth: AuthContext) {
    const { resolved, payments, refunds } = await this.computeFeeCollections(query, auth);
    const daily = new Map<string, { grossPaise: number; refundPaise: number; count: number }>();
    const monthly = new Map<string, { grossPaise: number; refundPaise: number; count: number }>();

    for (const p of payments) {
      if (p.status !== 'confirmed') continue;
      const d = daily.get(p.payment_date) ?? { grossPaise: 0, refundPaise: 0, count: 0 };
      d.grossPaise += p.amount_paise;
      d.count += 1;
      daily.set(p.payment_date, d);

      const ym = p.payment_date.slice(0, 7);
      const m = monthly.get(ym) ?? { grossPaise: 0, refundPaise: 0, count: 0 };
      m.grossPaise += p.amount_paise;
      m.count += 1;
      monthly.set(ym, m);
    }

    for (const r of refunds) {
      const d = daily.get(r.refund_date) ?? { grossPaise: 0, refundPaise: 0, count: 0 };
      d.refundPaise += r.amount_paise;
      daily.set(r.refund_date, d);

      const ym = r.refund_date.slice(0, 7);
      const m = monthly.get(ym) ?? { grossPaise: 0, refundPaise: 0, count: 0 };
      m.refundPaise += r.amount_paise;
      monthly.set(ym, m);
    }

    return {
      dateRange: resolved,
      daily: Array.from(daily.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({
          date,
          count: v.count,
          grossCollectionPaise: v.grossPaise,
          refundPaise: v.refundPaise,
          netCollectionPaise: v.grossPaise - v.refundPaise,
        })),
      monthly: Array.from(monthly.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, v]) => ({
          month,
          count: v.count,
          grossCollectionPaise: v.grossPaise,
          refundPaise: v.refundPaise,
          netCollectionPaise: v.grossPaise - v.refundPaise,
        })),
    };
  }

  // -------------------------------------------------------------------------
  // 12.2 Outstanding Fee Reports & Aging (ADMIN ONLY — integer paise)
  // -------------------------------------------------------------------------

  private async computeFeeOutstanding(
    query: z.infer<typeof feeOutstandingFilterSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const todayKolkata = getKolkataDateString();
    const raw = await this.repo.getInstallmentBalances(query);

    const enriched = raw.map((row) => {
      const c = classifyOverdueBucket(row.due_date, row.outstanding_paise, todayKolkata);
      const status =
        row.outstanding_paise <= 0
          ? 'paid'
          : row.paid_paise > 0 && c.status === 'upcoming'
            ? 'partial'
            : c.status;
      return {
        installmentId: row.installment_id,
        studentFeePlanId: row.student_fee_plan_id,
        feePlanName: row.fee_plan_name,
        installmentNumber: row.sequence,
        dueDate: row.due_date,
        basePaise: row.base_paise,
        concessionPaise: row.concession_paise,
        amountPaise: row.amount_paise,
        paidPaise: row.paid_paise,
        outstandingPaise: row.outstanding_paise,
        overdueDays: c.overdueDays,
        agingBucket: c.agingBucket,
        status,
        enrollmentId: row.enrollment_id,
        studentId: row.student_id,
        studentName: row.student_name,
        admissionNumber: row.admission_number,
        batchId: row.batch_id,
        batchName: row.batch_name,
        courseId: row.course_id,
        courseName: row.course_name,
      };
    });

    // Aggregate plan-level base/concession once per studentFeePlanId (no double-counting!)
    const seenPlans = new Map<number, { basePaise: number; concessionPaise: number; payablePaise: number; paidPaise: number; outstandingPaise: number; studentId: number }>();
    let totalPayablePaise = 0;
    let totalPaidPaise = 0;
    let totalOutstandingPaise = 0;
    let totalOverduePaise = 0;
    let totalUpcomingPaise = 0;

    const aging = {
      due_today: 0,
      '1_7_days': 0,
      '8_15_days': 0,
      '16_30_days': 0,
      '31_60_days': 0,
      over_60_days: 0,
      upcoming: 0,
    };

    const byBatch = new Map<number, { batchId: number; batchName: string; payablePaise: number; paidPaise: number; outstandingPaise: number; overduePaise: number }>();
    const byCourse = new Map<number, { courseId: number; courseName: string; payablePaise: number; paidPaise: number; outstandingPaise: number; overduePaise: number }>();

    for (const item of enriched) {
      totalPayablePaise += item.amountPaise;
      totalPaidPaise += item.paidPaise;
      totalOutstandingPaise += item.outstandingPaise;
      if (item.status === 'overdue') totalOverduePaise += item.outstandingPaise;
      else if (item.outstandingPaise > 0) totalUpcomingPaise += item.outstandingPaise;

      if (item.agingBucket in aging) {
        aging[item.agingBucket as keyof typeof aging] += item.outstandingPaise;
      }

      const plan = seenPlans.get(item.studentFeePlanId) ?? {
        basePaise: item.basePaise,
        concessionPaise: item.concessionPaise,
        payablePaise: 0,
        paidPaise: 0,
        outstandingPaise: 0,
        studentId: item.studentId,
      };
      plan.payablePaise += item.amountPaise;
      plan.paidPaise += item.paidPaise;
      plan.outstandingPaise += item.outstandingPaise;
      seenPlans.set(item.studentFeePlanId, plan);

      const b = byBatch.get(item.batchId) ?? {
        batchId: item.batchId,
        batchName: item.batchName,
        payablePaise: 0,
        paidPaise: 0,
        outstandingPaise: 0,
        overduePaise: 0,
      };
      b.payablePaise += item.amountPaise;
      b.paidPaise += item.paidPaise;
      b.outstandingPaise += item.outstandingPaise;
      if (item.status === 'overdue') b.overduePaise += item.outstandingPaise;
      byBatch.set(item.batchId, b);

      const c = byCourse.get(item.courseId) ?? {
        courseId: item.courseId,
        courseName: item.courseName,
        payablePaise: 0,
        paidPaise: 0,
        outstandingPaise: 0,
        overduePaise: 0,
      };
      c.payablePaise += item.amountPaise;
      c.paidPaise += item.paidPaise;
      c.outstandingPaise += item.outstandingPaise;
      if (item.status === 'overdue') c.overduePaise += item.outstandingPaise;
      byCourse.set(item.courseId, c);
    }

    let fullyPaidStudents = 0;
    let partiallyPaidStudents = 0;
    let studentsWithOutstanding = 0;
    let totalBasePaise = 0;
    let totalConcessionPaise = 0;
    for (const p of seenPlans.values()) {
      totalBasePaise += p.basePaise;
      totalConcessionPaise += p.concessionPaise;
      if (p.outstandingPaise <= 0) fullyPaidStudents += 1;
      else {
        studentsWithOutstanding += 1;
        if (p.paidPaise > 0) partiallyPaidStudents += 1;
      }
    }

    const filtered = query.status ? enriched.filter((e) => e.status === query.status) : enriched;
    filtered.sort((a, b) => {
      let cmp = 0;
      if (query.sortBy === 'dueDate') cmp = a.dueDate.localeCompare(b.dueDate);
      else if (query.sortBy === 'outstandingPaise') cmp = a.outstandingPaise - b.outstandingPaise;
      else if (query.sortBy === 'overdueDays') cmp = a.overdueDays - b.overdueDays;
      else if (query.sortBy === 'studentName') cmp = a.studentName.localeCompare(b.studentName);
      else if (query.sortBy === 'batchName') cmp = a.batchName.localeCompare(b.batchName);
      return query.sortOrder === 'asc'
        ? cmp || a.installmentId - b.installmentId
        : -cmp || b.installmentId - a.installmentId;
    });

    const summary = {
      asOfDate: todayKolkata,
      timeZone: 'Asia/Kolkata' as const,
      totalBasePaise,
      totalConcessionPaise,
      totalPayablePaise,
      totalPaidPaise,
      totalOutstandingPaise,
      totalOverduePaise,
      totalUpcomingPaise,
      fullyPaidStudents,
      partiallyPaidStudents,
      studentsWithOutstanding,
      agingPaise: aging,
      byBatch: Array.from(byBatch.values()),
      byCourse: Array.from(byCourse.values()),
    };

    return { items: filtered, summary };
  }

  async getFeeOutstanding(query: z.infer<typeof feeOutstandingFilterSchema>, auth: AuthContext) {
    const { items, summary } = await this.computeFeeOutstanding(query, auth);
    const paged = paginate(items, query.page, query.limit);
    return { items: paged.items, summary, meta: paged.meta };
  }

  async getFeeOutstandingSummary(query: z.infer<typeof feeOutstandingFilterSchema>, auth: AuthContext) {
    const { summary } = await this.computeFeeOutstanding(query, auth);
    return summary;
  }

  async getFeeOutstandingAging(query: z.infer<typeof feeOutstandingFilterSchema>, auth: AuthContext) {
    const { summary } = await this.computeFeeOutstanding(query, auth);
    return {
      asOfDate: summary.asOfDate,
      timeZone: summary.timeZone,
      totalOutstandingPaise: summary.totalOutstandingPaise,
      totalOverduePaise: summary.totalOverduePaise,
      totalUpcomingPaise: summary.totalUpcomingPaise,
      buckets: [
        { key: 'due_today', label: 'Due Today', amountPaise: summary.agingPaise.due_today },
        { key: '1_7_days', label: '1-7 Days Overdue', amountPaise: summary.agingPaise['1_7_days'] },
        { key: '8_15_days', label: '8-15 Days Overdue', amountPaise: summary.agingPaise['8_15_days'] },
        { key: '16_30_days', label: '16-30 Days Overdue', amountPaise: summary.agingPaise['16_30_days'] },
        { key: '31_60_days', label: '31-60 Days Overdue', amountPaise: summary.agingPaise['31_60_days'] },
        { key: 'over_60_days', label: 'More than 60 Days Overdue', amountPaise: summary.agingPaise.over_60_days },
        { key: 'upcoming', label: 'Upcoming (Not Yet Due)', amountPaise: summary.agingPaise.upcoming },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 12.3 Attendance Reports (Lecture vs Daily Strictly Separate)
  // -------------------------------------------------------------------------

  private async loadScopedAttendance(
    query: z.infer<typeof attendanceReportFilterSchema>,
    auth: AuthContext,
  ) {
    if (auth.role === 'STUDENT' && query.studentId && query.studentId !== auth.studentId) {
      throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own attendance');
    }
    if (auth.role === 'TEACHER' && query.batchId) {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, query.batchId))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }
    const todayKolkata = getKolkataDateString();
    const resolved = await this.resolveFilterDates(query.datePreset, query.dateFrom, query.dateTo);
    const rows = await this.repo.getAttendanceRows(
      {
        academicYearId: query.academicYearId,
        branchId: query.branchId,
        batchId: query.batchId,
        subjectId: query.subjectId,
        studentId: query.studentId,
        enrollmentId: query.enrollmentId,
        status: query.status,
        dateFrom: resolved.dateFrom ?? undefined,
        dateTo: resolved.dateTo ?? undefined,
        search: query.search,
        todayKolkata,
      },
      auth,
    );
    const filtered =
      query.attendanceMode === 'separate'
        ? rows
        : rows.filter((r) => r.session_mode === query.attendanceMode);
    return { rows: filtered, resolved, todayKolkata };
  }

  async getAttendanceReport(query: z.infer<typeof attendanceReportFilterSchema>, auth: AuthContext) {
    const { rows, resolved } = await this.loadScopedAttendance(query, auth);
    const lecture = summarizeAttendanceRows(rows.filter((r) => r.session_mode === 'lecture'));
    const daily = summarizeAttendanceRows(rows.filter((r) => r.session_mode === 'daily'));
    const paged = paginate(
      rows.map((r) => ({
        recordId: r.record_id,
        sessionId: r.session_id,
        sessionMode: r.session_mode,
        sessionDate: r.session_date,
        studentId: r.student_id,
        studentName: r.student_name,
        admissionNumber: r.admission_number,
        batchId: r.batch_id,
        batchName: r.batch_name,
        subjectId: r.subject_id,
        subjectName: r.subject_name,
        status: r.status,
        arrivalAt: r.arrival_at,
        remarks: r.remarks,
      })),
      query.page,
      query.limit,
    );
    return { items: paged.items, summary: { lecture, daily }, dateRange: resolved, meta: paged.meta };
  }

  async getAttendanceSummary(query: z.infer<typeof attendanceReportFilterSchema>, auth: AuthContext) {
    const { rows, resolved } = await this.loadScopedAttendance(query, auth);
    const threshold = query.thresholdPercent ?? (await this.repo.getMinAttendanceThreshold());
    const lecRows = rows.filter((r) => r.session_mode === 'lecture');
    const dailyRows = rows.filter((r) => r.session_mode === 'daily');

    const byBatch = new Map<number, { batchId: number; batchName: string; rows: AttendanceReportRow[] }>();
    for (const r of lecRows) {
      const entry = byBatch.get(r.batch_id) ?? { batchId: r.batch_id, batchName: r.batch_name, rows: [] };
      entry.rows.push(r);
      byBatch.set(r.batch_id, entry);
    }

    return {
      dateRange: resolved,
      thresholdPercent: threshold,
      lecture: summarizeAttendanceRows(lecRows),
      daily: summarizeAttendanceRows(dailyRows),
      batchComparison: Array.from(byBatch.values()).map((b) => ({
        batchId: b.batchId,
        batchName: b.batchName,
        ...summarizeAttendanceRows(b.rows),
      })),
      note: 'Lecture and standalone daily attendance sessions are kept separate to avoid double-counting.',
    };
  }

  async getAttendanceTrends(query: z.infer<typeof attendanceReportFilterSchema>, auth: AuthContext) {
    const { rows, resolved } = await this.loadScopedAttendance(query, auth);
    const buildSeries = (subset: AttendanceReportRow[]) => {
      const buckets = new Map<string, AttendanceReportRow[]>();
      for (const r of subset) {
        const key = bucketKeyForDate(r.session_date, query.period);
        const list = buckets.get(key) ?? [];
        list.push(r);
        buckets.set(key, list);
      }
      return Array.from(buckets.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([periodKey, list]) => ({ periodKey, ...summarizeAttendanceRows(list) }));
    };

    return {
      dateRange: resolved,
      period: query.period,
      lecture: buildSeries(rows.filter((r) => r.session_mode === 'lecture')),
      daily: buildSeries(rows.filter((r) => r.session_mode === 'daily')),
    };
  }

  async getAttendanceShortage(query: z.infer<typeof attendanceReportFilterSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const { rows, resolved } = await this.loadScopedAttendance(query, auth);
    const threshold = query.thresholdPercent ?? (await this.repo.getMinAttendanceThreshold());

    const byStudent = new Map<
      number,
      {
        enrollmentId: number;
        studentId: number;
        studentName: string;
        admissionNumber: string;
        batchId: number;
        batchName: string;
        rows: AttendanceReportRow[];
      }
    >();

    for (const r of rows) {
      if (r.session_mode !== 'lecture') continue;
      const entry = byStudent.get(r.enrollment_id) ?? {
        enrollmentId: r.enrollment_id,
        studentId: r.student_id,
        studentName: r.student_name,
        admissionNumber: r.admission_number,
        batchId: r.batch_id,
        batchName: r.batch_name,
        rows: [],
      };
      entry.rows.push(r);
      byStudent.set(r.enrollment_id, entry);
    }

    const shortages = Array.from(byStudent.values())
      .map((st) => {
        const sum = summarizeAttendanceRows(st.rows);
        return {
          studentId: st.studentId,
          enrollmentId: st.enrollmentId,
          studentName: st.studentName,
          admissionNumber: st.admissionNumber,
          batchId: st.batchId,
          batchName: st.batchName,
          ...sum,
          thresholdPercent: threshold,
          shortagePercent:
            sum.attendancePercent !== null && sum.attendancePercent < threshold
              ? round2(threshold - sum.attendancePercent)
              : 0,
        };
      })
      .filter((s) => s.attendancePercent !== null && s.attendancePercent < threshold)
      .sort((a, b) => (a.attendancePercent ?? 0) - (b.attendancePercent ?? 0));

    const paged = paginate(shortages, query.page, query.limit);
    return { items: paged.items, thresholdPercent: threshold, dateRange: resolved, meta: paged.meta };
  }

  async getLateEntriesReport(query: z.infer<typeof attendanceReportFilterSchema>, auth: AuthContext) {
    const lateQuery = { ...query, status: 'late' as const };
    const { rows, resolved } = await this.loadScopedAttendance(lateQuery, auth);

    const byStudent = new Map<
      number,
      {
        studentId: number;
        studentName: string;
        admissionNumber: string;
        batchName: string;
        lateCount: number;
        latestDate: string;
      }
    >();

    for (const r of rows) {
      const e = byStudent.get(r.student_id) ?? {
        studentId: r.student_id,
        studentName: r.student_name,
        admissionNumber: r.admission_number,
        batchName: r.batch_name,
        lateCount: 0,
        latestDate: r.session_date,
      };
      e.lateCount += 1;
      if (r.session_date > e.latestDate) e.latestDate = r.session_date;
      byStudent.set(r.student_id, e);
    }

    const summaryList = Array.from(byStudent.values()).sort((a, b) => b.lateCount - a.lateCount);
    const paged = paginate(summaryList, query.page, query.limit);
    return {
      items: paged.items,
      totalLateRecords: rows.length,
      dateRange: resolved,
      meta: paged.meta,
    };
  }

  // -------------------------------------------------------------------------
  // 12.4 Examination Reports
  // -------------------------------------------------------------------------

  async getExaminationsReport(query: z.infer<typeof examReportFilterSchema>, auth: AuthContext) {
    const resolved = await this.resolveFilterDates(query.datePreset, query.dateFrom, query.dateTo);
    const [rows, rules] = await Promise.all([
      this.repo.getPublishedExamRows(
        {
          academicYearId: query.academicYearId,
          branchId: query.branchId,
          batchId: query.batchId,
          subjectId: query.subjectId,
          examId: query.examId,
          examTypeId: query.examTypeId,
          studentId: query.studentId,
          dateFrom: resolved.dateFrom ?? undefined,
          dateTo: resolved.dateTo ?? undefined,
          search: query.search,
          nowIso: nowUtcIso(),
        },
        auth,
      ),
      this.repo.getGradingRules(),
    ]);

    const byExam = new Map<number, { meta: ExamReportRow; rows: ExamReportRow[] }>();
    for (const r of rows) {
      const existing = byExam.get(r.exam_id) ?? { meta: r, rows: [] };
      existing.rows.push(r);
      byExam.set(r.exam_id, existing);
    }

    const exams = Array.from(byExam.values()).map(({ meta, rows: eRows }) => ({
      examId: meta.exam_id,
      examTitle: meta.exam_title,
      examTypeName: meta.exam_type_name,
      batchId: meta.batch_id,
      batchName: meta.batch_name,
      academicYearName: meta.academic_year_name,
      examDate: isoToKolkataDateString(meta.starts_at),
      ...summarizeExamRows(eRows, rules),
    }));

    const paged = paginate(exams, query.page, query.limit);
    return {
      items: paged.items,
      overallSummary: summarizeExamRows(rows, rules),
      dateRange: resolved,
      meta: paged.meta,
    };
  }

  async getExaminationDetail(
    examId: number,
    query: z.infer<typeof examReportFilterSchema>,
    auth: AuthContext,
  ) {
    const exam = await this.repo.examExists(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }
    const [rows, rules] = await Promise.all([
      this.repo.getPublishedExamRows({ examId, subjectId: query.subjectId, nowIso: nowUtcIso() }, auth),
      this.repo.getGradingRules(),
    ]);
    const paged = paginate(
      rows.map((r) => ({
        examSubjectId: r.exam_subject_id,
        subjectId: r.subject_id,
        subjectName: r.subject_name,
        studentId: r.student_id,
        studentName: r.student_name,
        admissionNumber: r.admission_number,
        marks: r.marks,
        maxMarks: r.max_marks,
        passMarks: r.pass_marks,
        percentage:
          r.mark_status === 'scored' && r.marks !== null && r.max_marks > 0
            ? round2((r.marks / r.max_marks) * 100)
            : null,
        outcome:
          r.is_exempted === 1 || r.eligibility_status === 'exempted'
            ? 'exempted'
            : r.mark_status === 'absent'
              ? 'absent'
              : r.mark_status === 'scored' && r.marks !== null
                ? r.marks >= r.pass_marks
                  ? 'pass'
                  : 'fail'
                : 'pending',
      })),
      query.page,
      query.limit,
    );
    return {
      exam,
      summary: summarizeExamRows(rows, rules),
      items: paged.items,
      meta: paged.meta,
    };
  }

  async getExaminationSubjects(examId: number, auth: AuthContext) {
    const exam = await this.repo.examExists(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }
    const [rows, rules] = await Promise.all([
      this.repo.getPublishedExamRows({ examId, nowIso: nowUtcIso() }, auth),
      this.repo.getGradingRules(),
    ]);
    const bySubj = new Map<number, { meta: ExamReportRow; rows: ExamReportRow[] }>();
    for (const r of rows) {
      const e = bySubj.get(r.subject_id) ?? { meta: r, rows: [] };
      e.rows.push(r);
      bySubj.set(r.subject_id, e);
    }
    return {
      exam,
      subjects: Array.from(bySubj.values()).map(({ meta, rows: sRows }) => ({
        subjectId: meta.subject_id,
        subjectName: meta.subject_name,
        subjectCode: meta.subject_code,
        maxMarks: meta.max_marks,
        passMarks: meta.pass_marks,
        ...summarizeExamRows(sRows, rules),
      })),
    };
  }

  async getExaminationDistribution(examId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const exam = await this.repo.examExists(examId);
    if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', `Examination ${examId} not found`);
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, exam.batch_id))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }
    const [rows, rules] = await Promise.all([
      this.repo.getPublishedExamRows({ examId, nowIso: nowUtcIso() }, auth),
      this.repo.getGradingRules(),
    ]);
    const ranges = [
      { label: '0-39%', count: 0 },
      { label: '40-59%', count: 0 },
      { label: '60-79%', count: 0 },
      { label: '80-100%', count: 0 },
    ];
    for (const r of rows) {
      if (r.mark_status !== 'scored' || r.marks === null || r.max_marks <= 0) continue;
      const pct = (r.marks / r.max_marks) * 100;
      if (pct < 40) ranges[0].count += 1;
      else if (pct < 60) ranges[1].count += 1;
      else if (pct < 80) ranges[2].count += 1;
      else ranges[3].count += 1;
    }
    const summary = summarizeExamRows(rows, rules);
    return {
      exam,
      scoreRanges: ranges,
      gradeDistribution: summary.gradeDistribution,
      gradingConfig: summary.gradingConfig,
    };
  }

  // -------------------------------------------------------------------------
  // 12.5 Academic Reports (Overview, Homework, Syllabus)
  // -------------------------------------------------------------------------

  async getAcademicReport(query: z.infer<typeof academicReportFilterSchema>, auth: AuthContext) {
    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const [examRows, attRows, hwRows, syllabus, rules] = await Promise.all([
      this.repo.getPublishedExamRows({ ...query, nowIso }, auth),
      this.repo.getAttendanceRows({ ...query, todayKolkata }, auth),
      this.repo.getHomeworkReportRows({ ...query, nowIso }, auth),
      this.repo.getSyllabusProgressRows(query.subjectId),
      this.repo.getGradingRules(),
    ]);

    let hwAssigned = 0;
    let hwSubmitted = 0;
    let hwLate = 0;
    let hwOverdue = 0;
    for (const h of hwRows) {
      hwAssigned += Number(h.assigned ?? 0);
      hwSubmitted += Number(h.submitted ?? 0);
      hwLate += Number(h.submitted_late ?? 0);
      hwOverdue += Number(h.overdue ?? 0);
    }

    let totalTopics = 0;
    let completedTopics = 0;
    for (const s of syllabus) {
      totalTopics += Number(s.total_topics ?? 0);
      completedTopics += Number(s.completed_topics ?? 0);
    }

    return {
      attendance: {
        lecture: summarizeAttendanceRows(attRows.filter((r) => r.session_mode === 'lecture')),
        daily: summarizeAttendanceRows(attRows.filter((r) => r.session_mode === 'daily')),
      },
      examinations: summarizeExamRows(examRows, rules),
      homework: {
        assigned: hwAssigned,
        submitted: hwSubmitted,
        pending: Math.max(0, hwAssigned - hwSubmitted),
        submittedLate: hwLate,
        overdue: hwOverdue,
        completionPercent: hwAssigned > 0 ? round2((hwSubmitted / hwAssigned) * 100) : null,
      },
      syllabus: {
        subjects: syllabus.length,
        totalTopics,
        completedTopics,
        completionPercent: totalTopics > 0 ? round2((completedTopics / totalTopics) * 100) : null,
      },
    };
  }

  async getHomeworkReport(query: z.infer<typeof academicReportFilterSchema>, auth: AuthContext) {
    const rows = await this.repo.getHomeworkReportRows({ ...query, nowIso: nowUtcIso() }, auth);
    const enriched = rows.map((h) => ({
      enrollmentId: h.enrollment_id,
      studentId: h.student_id,
      studentName: h.student_name,
      admissionNumber: h.admission_number,
      batchId: h.batch_id,
      batchName: h.batch_name,
      assigned: Number(h.assigned ?? 0),
      submitted: Number(h.submitted ?? 0),
      pending: Math.max(0, Number(h.assigned ?? 0) - Number(h.submitted ?? 0)),
      submittedLate: Number(h.submitted_late ?? 0),
      overdue: Number(h.overdue ?? 0),
      reviewed: Number(h.reviewed ?? 0),
      completionPercent:
        Number(h.assigned ?? 0) > 0
          ? round2((Number(h.submitted ?? 0) / Number(h.assigned ?? 0)) * 100)
          : null,
    }));
    const paged = paginate(enriched, query.page, query.limit);
    return { items: paged.items, meta: paged.meta };
  }

  async getSyllabusReport(query: z.infer<typeof academicReportFilterSchema>) {
    const rows = await this.repo.getSyllabusProgressRows(query.subjectId);
    return {
      items: rows.map((s) => ({
        subjectId: s.subject_id,
        subjectName: s.subject_name,
        subjectCode: s.subject_code,
        totalChapters: Number(s.total_chapters ?? 0),
        totalTopics: Number(s.total_topics ?? 0),
        completedTopics: Number(s.completed_topics ?? 0),
        inProgressTopics: Number(s.in_progress_topics ?? 0),
        pendingTopics: Number(s.pending_topics ?? 0),
        completionPercent:
          Number(s.total_topics ?? 0) > 0
            ? round2((Number(s.completed_topics ?? 0) / Number(s.total_topics ?? 0)) * 100)
            : null,
      })),
    };
  }

  // -------------------------------------------------------------------------
  // 12.6 Student Reports
  // -------------------------------------------------------------------------

  async listStudentReports(query: z.infer<typeof academicReportFilterSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const students = await this.repo.getStudentsList(
      { batchId: query.batchId, academicYearId: query.academicYearId, search: query.search },
      auth,
    );
    const paged = paginate(students, query.page, query.limit);
    return { items: paged.items, meta: paged.meta };
  }

  async getStudentReport(
    studentId: number,
    query: z.infer<typeof academicReportFilterSchema>,
    auth: AuthContext,
  ) {
    if (auth.role === 'STUDENT' && studentId !== auth.studentId) {
      throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own report');
    }
    const student = await this.repo.studentExists(studentId);
    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToStudent(auth.teacherId, studentId))) {
        throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'You are not assigned to this student');
      }
    }

    const academic = await this.getAcademicReport({ ...query, studentId }, auth);
    // Teachers never receive student financial details.
    const includeFees = auth.role === 'ADMIN' || (auth.role === 'STUDENT' && studentId === auth.studentId);
    let feeSummary: Record<string, unknown> | null = null;
    if (includeFees) {
      const installments = await this.repo.getInstallmentBalances({
        studentId,
        academicYearId: query.academicYearId,
        enrollmentId: query.enrollmentId,
      });
      const today = getKolkataDateString();
      let payablePaise = 0;
      let paidPaise = 0;
      let outstandingPaise = 0;
      let overduePaise = 0;
      for (const i of installments) {
        payablePaise += i.amount_paise;
        paidPaise += i.paid_paise;
        outstandingPaise += i.outstanding_paise;
        if (i.outstanding_paise > 0 && i.due_date <= today) overduePaise += i.outstanding_paise;
      }
      feeSummary = { payablePaise, paidPaise, outstandingPaise, overduePaise };
    }

    return {
      student: {
        studentId: student.id,
        studentName: student.name,
        admissionNumber: student.admission_number,
      },
      academic,
      ...(includeFees ? { feeSummary } : {}),
    };
  }

  async getMyReport(query: z.infer<typeof academicReportFilterSchema>, auth: AuthContext) {
    requireRole(auth, 'STUDENT');
    if (!auth.studentId) {
      throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile linked');
    }
    return this.getStudentReport(auth.studentId, query, auth);
  }

  // -------------------------------------------------------------------------
  // 12.7 Batch Reports
  // -------------------------------------------------------------------------

  async listBatchReports(query: z.infer<typeof academicReportFilterSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const batches = await this.repo.getBatchesSummaryList(query.academicYearId, query.search, auth);
    const paged = paginate(
      batches.map((b) => ({
        batchId: b.id,
        batchName: b.name,
        courseName: b.course_name,
        academicYearId: b.academic_year_id,
        academicYearName: b.academic_year_name,
        capacity: b.capacity,
        enrolledStudents: b.enrolled_students,
        activeStudents: b.active_students,
        availableCapacity: Math.max(0, b.capacity - b.active_students),
        status: b.status,
      })),
      query.page,
      query.limit,
    );
    return { items: paged.items, meta: paged.meta };
  }

  async getBatchReport(
    batchId: number,
    query: z.infer<typeof academicReportFilterSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const batch = await this.repo.batchExists(batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${batchId} not found`);
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, batchId))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }

    const academic = await this.getAcademicReport({ ...query, batchId }, auth);
    let feeSummary: Record<string, unknown> | null = null;
    if (auth.role === 'ADMIN') {
      const installments = await this.repo.getInstallmentBalances({ batchId });
      let payablePaise = 0;
      let paidPaise = 0;
      let outstandingPaise = 0;
      for (const i of installments) {
        payablePaise += i.amount_paise;
        paidPaise += i.paid_paise;
        outstandingPaise += i.outstanding_paise;
      }
      feeSummary = { payablePaise, paidPaise, outstandingPaise };
    }

    return {
      batch,
      academic,
      ...(auth.role === 'ADMIN' ? { feeSummary } : {}),
    };
  }

  // -------------------------------------------------------------------------
  // 12.8 Teacher Reports
  // -------------------------------------------------------------------------

  async listTeacherReports(query: z.infer<typeof teacherReportFilterSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const teachers = await this.repo.listTeachers(query.search);
    const stats = await this.repo.getTeacherActivityStats(
      teachers.map((t) => t.teacher_id),
      getKolkataDateString(),
    );

    const assignMap = new Map(stats.assignments.map((r) => [r.teacher_id, r]));
    const lecMap = new Map(stats.lectures.map((r) => [r.teacher_id, r]));
    const sessMap = new Map(stats.sessions.map((r) => [r.teacher_id, r]));
    const hwMap = new Map(stats.homework.map((r) => [r.teacher_id, r]));
    const dMap = new Map(stats.doubts.map((r) => [r.teacher_id, r]));

    const items = teachers.map((t) => ({
      teacherId: t.teacher_id,
      teacherName: t.teacher_name,
      employeeCode: t.employee_code,
      specialization: t.specialization,
      status: t.status,
      assignedBatches: assignMap.get(t.teacher_id)?.batches ?? 0,
      assignedSubjects: assignMap.get(t.teacher_id)?.subjects ?? 0,
      lectures: {
        scheduled: lecMap.get(t.teacher_id)?.scheduled ?? 0,
        completed: lecMap.get(t.teacher_id)?.completed ?? 0,
        cancelled: lecMap.get(t.teacher_id)?.cancelled ?? 0,
        upcoming: lecMap.get(t.teacher_id)?.upcoming ?? 0,
      },
      attendanceSessionsSubmitted: sessMap.get(t.teacher_id)?.submitted_sessions ?? 0,
      homework: {
        assigned: hwMap.get(t.teacher_id)?.assigned ?? 0,
        reviewed: hwMap.get(t.teacher_id)?.reviewed ?? 0,
        pendingEvaluations: hwMap.get(t.teacher_id)?.pending_review ?? 0,
      },
      doubtsAnswered: dMap.get(t.teacher_id)?.replies_count ?? 0,
    }));

    const paged = paginate(items, query.page, query.limit);
    return { items: paged.items, meta: paged.meta };
  }

  async getTeacherReport(teacherId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (auth.role === 'TEACHER' && auth.teacherId !== teacherId) {
      throw new AppError(403, 'FORBIDDEN_TEACHER_SCOPE', 'Teachers can only view their own report');
    }
    const [teacher] = await this.repo.listTeachers(undefined, teacherId);
    if (!teacher) throw new AppError(404, 'TEACHER_NOT_FOUND', `Teacher ${teacherId} not found`);

    const stats = await this.repo.getTeacherActivityStats([teacherId], getKolkataDateString());
    return {
      teacher: {
        teacherId: teacher.teacher_id,
        teacherName: teacher.teacher_name,
        employeeCode: teacher.employee_code,
        specialization: teacher.specialization,
        status: teacher.status,
      },
      assignedBatches: stats.assignments[0]?.batches ?? 0,
      assignedSubjects: stats.assignments[0]?.subjects ?? 0,
      lectures: stats.lectures[0] ?? { scheduled: 0, completed: 0, cancelled: 0, upcoming: 0 },
      attendanceSessionsSubmitted: stats.sessions[0]?.submitted_sessions ?? 0,
      homework: stats.homework[0] ?? { assigned: 0, reviewed: 0, pending_review: 0 },
      doubtsAnswered: stats.doubts[0]?.replies_count ?? 0,
    };
  }

  // -------------------------------------------------------------------------
  // 12.9 Dashboard Analytics
  // -------------------------------------------------------------------------

  async getAdminDashboard(query: z.infer<typeof dashboardQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const todayKolkata = getKolkataDateString();
    const monthStart = `${todayKolkata.slice(0, 7)}-01`;
    const [counts, feeSummary, todayFee, monthFee, outstanding, attendance, trends] =
      await Promise.all([
        this.repo.getDashboardCounts(todayKolkata),
        this.getFeeCollectionsSummary(
          feeReportFilterSchema.parse({ academicYearId: query.academicYearId }),
          auth,
        ),
        this.getFeeCollectionsSummary(
          feeReportFilterSchema.parse({ dateFrom: todayKolkata, dateTo: todayKolkata }),
          auth,
        ),
        this.getFeeCollectionsSummary(
          feeReportFilterSchema.parse({ dateFrom: monthStart, dateTo: todayKolkata }),
          auth,
        ),
        this.getFeeOutstandingSummary(
          feeOutstandingFilterSchema.parse({ academicYearId: query.academicYearId }),
          auth,
        ),
        this.getAttendanceSummary(
          attendanceReportFilterSchema.parse({ academicYearId: query.academicYearId }),
          auth,
        ),
        this.getFeeCollectionsTrends(
          feeReportFilterSchema.parse({ academicYearId: query.academicYearId }),
          auth,
        ),
      ]);

    return {
      asOfDate: todayKolkata,
      timeZone: 'Asia/Kolkata',
      kpis: {
        activeStudents: counts.activeStudents,
        activeTeachers: counts.activeTeachers,
        activeBatches: counts.activeBatches,
        todaysLectures: counts.todaysLectures,
        upcomingExaminations: counts.upcomingExaminations,
        openDoubts: counts.openDoubts,
        todaysCollectionPaise: todayFee.netCollectionPaise,
        currentMonthCollectionPaise: monthFee.netCollectionPaise,
        totalNetCollectionPaise: feeSummary.netCollectionPaise,
        totalOutstandingPaise: outstanding.totalOutstandingPaise,
        totalOverduePaise: outstanding.totalOverduePaise,
        averageLectureAttendancePercent: attendance.lecture.attendancePercent,
      },
      charts: {
        monthlyCollections: trends.monthly,
        paymentMethods: feeSummary.byMethod,
        outstandingAging: outstanding.agingPaise,
        attendanceByBatch: attendance.batchComparison,
      },
      recentActivity: counts.recentActivity,
    };
  }

  async getTeacherDashboard(query: z.infer<typeof dashboardQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacherId = auth.role === 'TEACHER' ? auth.teacherId : query.teacherId;
    if (!teacherId) throw new AppError(400, 'TEACHER_ID_REQUIRED', 'Teacher ID is required');
    const [teacherReport, attendance, batches] = await Promise.all([
      this.getTeacherReport(teacherId, auth),
      this.getAttendanceSummary(
        attendanceReportFilterSchema.parse({ academicYearId: query.academicYearId }),
        auth,
      ),
      this.listBatchReports(
        academicReportFilterSchema.parse({ academicYearId: query.academicYearId, limit: 50 }),
        auth,
      ),
    ]);

    return {
      asOfDate: getKolkataDateString(),
      timeZone: 'Asia/Kolkata',
      teacher: teacherReport.teacher,
      kpis: {
        assignedBatches: teacherReport.assignedBatches,
        assignedSubjects: teacherReport.assignedSubjects,
        lecturesScheduled: teacherReport.lectures.scheduled,
        lecturesUpcoming: teacherReport.lectures.upcoming,
        attendanceSessionsSubmitted: teacherReport.attendanceSessionsSubmitted,
        pendingEvaluations:
          'pending_review' in teacherReport.homework ? teacherReport.homework.pending_review : 0,
        doubtsAnswered: teacherReport.doubtsAnswered,
        lectureAttendancePercent: attendance.lecture.attendancePercent,
      },
      batches: batches.items,
      attendanceByBatch: attendance.batchComparison,
    };
  }

  async getStudentDashboard(query: z.infer<typeof dashboardQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'STUDENT');
    const studentId = auth.role === 'STUDENT' ? auth.studentId : query.studentId;
    if (!studentId) throw new AppError(400, 'STUDENT_ID_REQUIRED', 'Student ID is required');
    const report = await this.getStudentReport(
      studentId,
      academicReportFilterSchema.parse({ academicYearId: query.academicYearId }),
      auth,
    );
    return {
      asOfDate: getKolkataDateString(),
      timeZone: 'Asia/Kolkata',
      ...report,
    };
  }

  // -------------------------------------------------------------------------
  // Saved Reports CRUD (Strictly Owner-Scoped)
  // -------------------------------------------------------------------------

  async listSavedReports(auth: AuthContext) {
    const rows = await this.repo.listSavedReports(auth.userId);
    return rows.map((r) => ({
      id: r.id,
      reportKey: r.report_key,
      name: r.name,
      filters: JSON.parse(r.filters_json) as Record<string, unknown>,
    }));
  }

  async getSavedReport(reportId: number, auth: AuthContext) {
    const row = await this.repo.getSavedReportById(reportId);
    if (!row) throw new AppError(404, 'SAVED_REPORT_NOT_FOUND', `Saved report ${reportId} not found`);
    if (row.owner_id !== auth.userId) {
      throw new AppError(403, 'FORBIDDEN_SAVED_REPORT', 'You can only access your own saved reports');
    }
    return {
      id: row.id,
      reportKey: row.report_key,
      name: row.name,
      filters: JSON.parse(row.filters_json) as Record<string, unknown>,
    };
  }

  async createSavedReport(input: z.infer<typeof savedReportCreateSchema>, auth: AuthContext) {
    const validatedFilters = validateSavedFiltersForKey(input.reportKey, input.filters);
    const id = await this.repo.createSavedReport({
      ownerId: auth.userId,
      reportKey: input.reportKey,
      name: input.name,
      filtersJson: JSON.stringify(validatedFilters),
    });
    return this.getSavedReport(id, auth);
  }

  async updateSavedReport(
    reportId: number,
    input: z.infer<typeof savedReportUpdateSchema>,
    auth: AuthContext,
  ) {
    const existing = await this.repo.getSavedReportById(reportId);
    if (!existing) throw new AppError(404, 'SAVED_REPORT_NOT_FOUND', `Saved report ${reportId} not found`);
    if (existing.owner_id !== auth.userId) {
      throw new AppError(403, 'FORBIDDEN_SAVED_REPORT', 'You can only modify your own saved reports');
    }
    const nextKey = (input.reportKey ?? existing.report_key) as ReportKey;
    const nextFilters =
      input.filters !== undefined
        ? validateSavedFiltersForKey(nextKey, input.filters)
        : undefined;
    await this.repo.updateSavedReport(reportId, {
      reportKey: input.reportKey,
      name: input.name,
      filtersJson: nextFilters !== undefined ? JSON.stringify(nextFilters) : undefined,
    });
    return this.getSavedReport(reportId, auth);
  }

  async deleteSavedReport(reportId: number, auth: AuthContext) {
    const existing = await this.repo.getSavedReportById(reportId);
    if (!existing) throw new AppError(404, 'SAVED_REPORT_NOT_FOUND', `Saved report ${reportId} not found`);
    if (existing.owner_id !== auth.userId) {
      throw new AppError(403, 'FORBIDDEN_SAVED_REPORT', 'You can only delete your own saved reports');
    }
    await this.repo.deleteSavedReport(reportId);
    return { deleted: true, id: reportId };
  }

  // -------------------------------------------------------------------------
  // 12.10 Exports (Genuine PDF & XLSX Binary Downloads + Metadata History)
  // -------------------------------------------------------------------------

  async listExports(query: z.infer<typeof listExportsQuerySchema>, auth: AuthContext) {
    const ownerFilter = auth.role === 'ADMIN' ? null : auth.userId;
    const rows = await this.repo.listExports(ownerFilter, query);
    const paged = paginate(
      rows.map((r) => ({
        id: r.id,
        ownerId: r.owner_id,
        reportKey: r.report_key,
        format: r.format,
        status: r.status,
        createdAt: r.created_at,
        downloadAvailable: false,
        deliveryMode: 'immediate_binary_download',
      })),
      query.page,
      query.limit,
    );
    return { items: paged.items, meta: paged.meta };
  }

  async getExportMetadata(exportId: number, auth: AuthContext) {
    const row = await this.repo.getExportById(exportId);
    if (!row) throw new AppError(404, 'EXPORT_NOT_FOUND', `Export ${exportId} not found`);
    if (auth.role !== 'ADMIN' && row.owner_id !== auth.userId) {
      throw new AppError(403, 'FORBIDDEN_EXPORT', 'You can only inspect your own export history');
    }
    return {
      id: row.id,
      ownerId: row.owner_id,
      reportKey: row.report_key,
      format: row.format,
      status: row.status,
      createdAt: row.created_at,
      downloadAvailable: false,
      deliveryMode: 'immediate_binary_download',
    };
  }

  async buildExportDocument(
    reportKey: ReportKey,
    rawFilters: Record<string, unknown>,
    auth: AuthContext,
  ): Promise<{ doc: ReportExportDocument; filenameBase: string }> {
    const instituteName = await this.repo.getInstituteName();
    const generatedAt = nowUtcIso();
    const todayKolkata = getKolkataDateString();

    const enforceLimit = (count: number) => {
      if (count > MAX_EXPORT_ROWS) {
        throw new AppError(
          413,
          'EXPORT_LIMIT_EXCEEDED',
          `Report contains ${count} rows, exceeding the maximum immediate export limit of ${MAX_EXPORT_ROWS}. Narrow your filters and retry.`,
        );
      }
    };

    switch (reportKey) {
      case 'fee-collection': {
        const parsed = feeReportFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        const { resolved, payments, summary } = await this.computeFeeCollections(parsed, auth);
        enforceLimit(payments.length);
        return {
          filenameBase: `Fee-Collection-${todayKolkata.slice(0, 7)}`,
          doc: {
            reportKey,
            title: 'Fee Collection Report',
            instituteName,
            periodLabel: `${resolved.dateFrom ?? 'All'} to ${resolved.dateTo ?? 'Today'}`,
            generatedAt,
            orientation: 'landscape',
            filters: parsed,
            summary: [
              { label: 'Gross Collection', value: summary.grossCollectionPaise, kind: 'currency_paise' },
              { label: 'Confirmed Refunds', value: summary.refundPaise, kind: 'currency_paise' },
              { label: 'Net Collection', value: summary.netCollectionPaise, kind: 'currency_paise' },
              { label: 'Confirmed Payments', value: summary.confirmedPaymentsCount, kind: 'integer' },
            ],
            columns: [
              { key: 'payment_date', header: 'Date', width: 12 },
              { key: 'receipt_number', header: 'Receipt #', width: 16 },
              { key: 'student_name', header: 'Student', width: 22 },
              { key: 'batch_name', header: 'Batch', width: 14 },
              { key: 'method', header: 'Method', width: 10 },
              { key: 'status', header: 'Status', width: 11 },
              { key: 'amount_paise', header: 'Amount', width: 14, align: 'right', kind: 'currency_paise' },
              { key: 'refunded_paise', header: 'Refunded', width: 13, align: 'right', kind: 'currency_paise' },
            ],
            rows: payments.map((p) => ({ ...p })),
            totalsRow: {
              payment_date: 'TOTAL',
              amount_paise: summary.grossCollectionPaise,
              refunded_paise: summary.refundPaise,
            },
          },
        };
      }
      case 'fee-outstanding': {
        const parsed = feeOutstandingFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        const { items, summary } = await this.computeFeeOutstanding(parsed, auth);
        enforceLimit(items.length);
        return {
          filenameBase: `Outstanding-Fees-${todayKolkata}`,
          doc: {
            reportKey,
            title: 'Outstanding Fees Report',
            instituteName,
            periodLabel: `As of ${summary.asOfDate}`,
            generatedAt,
            orientation: 'landscape',
            filters: parsed,
            summary: [
              { label: 'Total Payable', value: summary.totalPayablePaise, kind: 'currency_paise' },
              { label: 'Total Paid', value: summary.totalPaidPaise, kind: 'currency_paise' },
              { label: 'Outstanding', value: summary.totalOutstandingPaise, kind: 'currency_paise' },
              { label: 'Overdue', value: summary.totalOverduePaise, kind: 'currency_paise' },
            ],
            columns: [
              { key: 'dueDate', header: 'Due Date', width: 12 },
              { key: 'studentName', header: 'Student', width: 22 },
              { key: 'batchName', header: 'Batch', width: 13 },
              { key: 'installmentNumber', header: 'Inst #', width: 8, align: 'right', kind: 'integer' },
              { key: 'status', header: 'Status', width: 10 },
              { key: 'overdueDays', header: 'Overdue Days', width: 11, align: 'right', kind: 'integer' },
              { key: 'amountPaise', header: 'Payable', width: 14, align: 'right', kind: 'currency_paise' },
              { key: 'outstandingPaise', header: 'Outstanding', width: 14, align: 'right', kind: 'currency_paise' },
            ],
            rows: items,
            totalsRow: {
              dueDate: 'TOTAL',
              amountPaise: summary.totalPayablePaise,
              outstandingPaise: summary.totalOutstandingPaise,
            },
          },
        };
      }
      case 'attendance':
      case 'attendance-shortage':
      case 'attendance-late': {
        const parsed = attendanceReportFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        const { rows, resolved } = await this.loadScopedAttendance(parsed, auth);
        enforceLimit(rows.length);
        const lec = summarizeAttendanceRows(rows.filter((r) => r.session_mode === 'lecture'));
        return {
          filenameBase: `Attendance-Report-${todayKolkata.slice(0, 7)}`,
          doc: {
            reportKey,
            title:
              reportKey === 'attendance-shortage'
                ? 'Attendance Shortage Report'
                : reportKey === 'attendance-late'
                  ? 'Late Entry Attendance Report'
                  : 'Attendance Report',
            instituteName,
            periodLabel: `${resolved.dateFrom ?? 'All'} to ${resolved.dateTo ?? todayKolkata}`,
            generatedAt,
            orientation: 'landscape',
            filters: parsed,
            summary: [
              { label: 'Eligible Sessions (Lec)', value: lec.eligibleSessions, kind: 'integer' },
              { label: 'Attended (Lec)', value: lec.attended, kind: 'integer' },
              { label: 'Absent (Lec)', value: lec.absent, kind: 'integer' },
              { label: 'Lecture Attendance %', value: lec.attendancePercent, kind: 'percent' },
            ],
            columns: [
              { key: 'session_date', header: 'Date', width: 12 },
              { key: 'session_mode', header: 'Mode', width: 9 },
              { key: 'student_name', header: 'Student', width: 22 },
              { key: 'batch_name', header: 'Batch', width: 12 },
              { key: 'subject_name', header: 'Subject', width: 16 },
              { key: 'status', header: 'Status', width: 10 },
            ],
            rows: rows.map((r) => ({ ...r })),
          },
        };
      }
      case 'examination': {
        const parsed = examReportFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        const resolved = await this.resolveFilterDates(parsed.datePreset, parsed.dateFrom, parsed.dateTo);
        const [rows, rules] = await Promise.all([
          this.repo.getPublishedExamRows(
            {
              academicYearId: parsed.academicYearId,
              branchId: parsed.branchId,
              batchId: parsed.batchId,
              subjectId: parsed.subjectId,
              examId: parsed.examId,
              examTypeId: parsed.examTypeId,
              studentId: parsed.studentId,
              dateFrom: resolved.dateFrom ?? undefined,
              dateTo: resolved.dateTo ?? undefined,
              search: parsed.search,
              nowIso: generatedAt,
            },
            auth,
          ),
          this.repo.getGradingRules(),
        ]);
        enforceLimit(rows.length);
        const sum = summarizeExamRows(rows, rules);
        return {
          filenameBase: `Examination-Report-${todayKolkata}`,
          doc: {
            reportKey,
            title: 'Examination Results Report',
            instituteName,
            periodLabel: `${resolved.dateFrom ?? 'All'} to ${resolved.dateTo ?? todayKolkata}`,
            generatedAt,
            orientation: 'landscape',
            filters: parsed,
            summary: [
              { label: 'Total Records', value: sum.totalCandidates, kind: 'integer' },
              { label: 'Passed', value: sum.passed, kind: 'integer' },
              { label: 'Failed / Absent', value: sum.failed, kind: 'integer' },
              { label: 'Pass %', value: sum.passPercent, kind: 'percent' },
            ],
            columns: [
              { key: 'exam_title', header: 'Examination', width: 20 },
              { key: 'batch_name', header: 'Batch', width: 12 },
              { key: 'subject_name', header: 'Subject', width: 16 },
              { key: 'student_name', header: 'Student', width: 20 },
              { key: 'marks', header: 'Marks', width: 9, align: 'right', kind: 'integer' },
              { key: 'max_marks', header: 'Max', width: 9, align: 'right', kind: 'integer' },
              { key: 'mark_status', header: 'Status', width: 10 },
            ],
            rows: rows.map((r) => ({ ...r })),
          },
        };
      }
      case 'student': {
        const parsed = academicReportFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        const studentId = parsed.studentId ?? auth.studentId;
        if (!studentId) throw new AppError(400, 'STUDENT_ID_REQUIRED', 'filters.studentId is required');
        const rep = await this.getStudentReport(studentId, parsed, auth);
        return {
          filenameBase: `Student-Progress-Report-${studentId}`,
          doc: {
            reportKey,
            title: `Student Progress Report - ${rep.student.studentName}`,
            instituteName,
            periodLabel: `As of ${todayKolkata}`,
            generatedAt,
            orientation: 'portrait',
            filters: parsed,
            summary: [
              { label: 'Admission #', value: rep.student.admissionNumber },
              { label: 'Lecture Attendance %', value: rep.academic.attendance.lecture.attendancePercent, kind: 'percent' },
              { label: 'Exam Weighted %', value: rep.academic.examinations.weightedPercent, kind: 'percent' },
              { label: 'Homework Completion %', value: rep.academic.homework.completionPercent, kind: 'percent' },
            ],
            columns: [
              { key: 'section', header: 'Metric', width: 30 },
              { key: 'value', header: 'Value', width: 24, align: 'right' },
            ],
            rows: [
              { section: 'Lecture Eligible Sessions', value: rep.academic.attendance.lecture.eligibleSessions },
              { section: 'Lecture Attended', value: rep.academic.attendance.lecture.attended },
              { section: 'Lecture Absent', value: rep.academic.attendance.lecture.absent },
              { section: 'Exam Scored Subjects', value: rep.academic.examinations.scored },
              { section: 'Exam Passed', value: rep.academic.examinations.passed },
              { section: 'Exam Failed / Absent', value: rep.academic.examinations.failed },
              { section: 'Homework Assigned', value: rep.academic.homework.assigned },
              { section: 'Homework Submitted', value: rep.academic.homework.submitted },
            ],
          },
        };
      }
      case 'batch': {
        const parsed = academicReportFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        const batches = await this.listBatchReports(parsed, auth);
        enforceLimit(batches.items.length);
        return {
          filenameBase: `Batch-Report-${todayKolkata}`,
          doc: {
            reportKey,
            title: 'Batch Report',
            instituteName,
            periodLabel: `As of ${todayKolkata}`,
            generatedAt,
            orientation: 'landscape',
            filters: parsed,
            summary: [
              { label: 'Total Batches', value: batches.meta.total, kind: 'integer' },
            ],
            columns: [
              { key: 'batchName', header: 'Batch', width: 16 },
              { key: 'courseName', header: 'Course', width: 22 },
              { key: 'academicYearName', header: 'Academic Year', width: 14 },
              { key: 'capacity', header: 'Capacity', width: 10, align: 'right', kind: 'integer' },
              { key: 'activeStudents', header: 'Active', width: 10, align: 'right', kind: 'integer' },
              { key: 'availableCapacity', header: 'Available', width: 10, align: 'right', kind: 'integer' },
              { key: 'status', header: 'Status', width: 10 },
            ],
            rows: batches.items,
          },
        };
      }
      case 'teacher': {
        const parsed = teacherReportFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        const teachers = await this.listTeacherReports(parsed, auth);
        enforceLimit(teachers.items.length);
        return {
          filenameBase: `Teacher-Report-${todayKolkata}`,
          doc: {
            reportKey,
            title: 'Teacher Activity Report',
            instituteName,
            periodLabel: `As of ${todayKolkata}`,
            generatedAt,
            orientation: 'landscape',
            filters: parsed,
            summary: [{ label: 'Teachers', value: teachers.meta.total, kind: 'integer' }],
            columns: [
              { key: 'teacherName', header: 'Teacher', width: 22 },
              { key: 'assignedBatches', header: 'Batches', width: 10, align: 'right', kind: 'integer' },
              { key: 'assignedSubjects', header: 'Subjects', width: 10, align: 'right', kind: 'integer' },
              { key: 'lecturesCompleted', header: 'Lectures Done', width: 12, align: 'right', kind: 'integer' },
              { key: 'sessionsSubmitted', header: 'Att Sessions', width: 12, align: 'right', kind: 'integer' },
              { key: 'doubtsAnswered', header: 'Doubts Replied', width: 13, align: 'right', kind: 'integer' },
            ],
            rows: teachers.items.map((t) => ({
              teacherName: t.teacherName,
              assignedBatches: t.assignedBatches,
              assignedSubjects: t.assignedSubjects,
              lecturesCompleted: t.lectures.completed,
              sessionsSubmitted: t.attendanceSessionsSubmitted,
              doubtsAnswered: t.doubtsAnswered,
            })),
          },
        };
      }
      case 'homework':
      case 'syllabus':
      case 'academic': {
        const parsed = academicReportFilterSchema.parse({ ...rawFilters, page: 1, limit: 100 });
        if (reportKey === 'homework') {
          const hw = await this.repo.getHomeworkReportRows({ ...parsed, nowIso: generatedAt }, auth);
          enforceLimit(hw.length);
          return {
            filenameBase: `Homework-Report-${todayKolkata}`,
            doc: {
              reportKey,
              title: 'Homework Completion Report',
              instituteName,
              periodLabel: `As of ${todayKolkata}`,
              generatedAt,
              orientation: 'landscape',
              filters: parsed,
              summary: [{ label: 'Students', value: hw.length, kind: 'integer' }],
              columns: [
                { key: 'student_name', header: 'Student', width: 22 },
                { key: 'batch_name', header: 'Batch', width: 14 },
                { key: 'assigned', header: 'Assigned', width: 10, align: 'right', kind: 'integer' },
                { key: 'submitted', header: 'Submitted', width: 10, align: 'right', kind: 'integer' },
                { key: 'submitted_late', header: 'Late', width: 8, align: 'right', kind: 'integer' },
                { key: 'overdue', header: 'Overdue', width: 9, align: 'right', kind: 'integer' },
              ],
              rows: hw.map((r) => ({ ...r })),
            },
          };
        }
        const syl = await this.getSyllabusReport(parsed);
        return {
          filenameBase: reportKey === 'syllabus' ? `Syllabus-Report-${todayKolkata}` : `Academic-Report-${todayKolkata}`,
          doc: {
            reportKey,
            title: reportKey === 'syllabus' ? 'Syllabus Progress Report' : 'Academic Progress Report',
            instituteName,
            periodLabel: `As of ${todayKolkata}`,
            generatedAt,
            orientation: 'landscape',
            filters: parsed,
            summary: [{ label: 'Subjects', value: syl.items.length, kind: 'integer' }],
            columns: [
              { key: 'subjectName', header: 'Subject', width: 22 },
              { key: 'totalChapters', header: 'Chapters', width: 10, align: 'right', kind: 'integer' },
              { key: 'totalTopics', header: 'Topics', width: 10, align: 'right', kind: 'integer' },
              { key: 'completedTopics', header: 'Completed', width: 12, align: 'right', kind: 'integer' },
              { key: 'pendingTopics', header: 'Pending', width: 10, align: 'right', kind: 'integer' },
              { key: 'completionPercent', header: 'Completion %', width: 14, align: 'right', kind: 'percent' },
            ],
            rows: syl.items,
          },
        };
      }
    }
  }

  async generateExport(
    input: z.infer<typeof createExportRequestSchema>,
    auth: AuthContext,
  ): Promise<{ buffer: Uint8Array; contentType: string; filename: string; exportId: number }> {
    const createdAt = nowUtcIso();
    try {
      const { doc, filenameBase } = await this.buildExportDocument(
        input.reportKey,
        input.filters,
        auth,
      );
      const buffer =
        input.format === 'pdf' ? generatePdfBuffer(doc) : generateXlsxBuffer(doc);
      const ext: ExportFormat = input.format;
      const contentType =
        ext === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const safeName = filenameBase.replace(/[^a-zA-Z0-9._-]/g, '-');

      // Record truthful export metadata (object_key=null since persistent R2 storage is unconfigured)
      const exportId = await this.repo.recordExport({
        ownerId: auth.userId,
        reportKey: input.reportKey,
        format: ext,
        status: 'ready',
        objectKey: null,
        createdAt,
      });

      return { buffer, contentType, filename: `${safeName}.${ext}`, exportId };
    } catch (err) {
      await this.repo.recordExport({
        ownerId: auth.userId,
        reportKey: input.reportKey,
        format: input.format,
        status: 'failed',
        objectKey: null,
        createdAt,
      }).catch(() => undefined);
      throw err;
    }
  }
}
