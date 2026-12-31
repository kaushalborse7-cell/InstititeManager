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
import { PerformanceRepository } from './repository';
import type {
  attendanceTrendsQuerySchema,
  batchStudentsQuerySchema,
  comparisonQuerySchema,
  historyQuerySchema,
  listBatchesPerformanceQuerySchema,
  listStudentsPerformanceQuerySchema,
  performanceFilterQuerySchema,
} from './schemas';
import type {
  AttendanceBucketSummary,
  AttendanceRecordRow,
  AttendanceTrendPeriod,
  AttendanceTrendPoint,
  BatchPerformanceListItem,
  BatchStudentPerformanceRow,
  ComparisonDirection,
  DistributionBucket,
  ExamComparisonItem,
  ExaminationOutcomeSummary,
  GradingConfigStatus,
  GradingRuleRow,
  HistoryPoint,
  HomeworkMetrics,
  HomeworkSummaryRow,
  PaginationMeta,
  PerformanceRuleRow,
  PerformanceThresholdIndicator,
  PublishedExamResultRow,
  ScoreAnalysisSummary,
  StudentEnrollmentRow,
  StudentPerformanceListItem,
  SubjectPerformanceItem,
} from './types';

// ---------------------------------------------------------------------------
// Module 10 — Performance Analysis Pure Calculation Helpers (Exported for QA)
// ---------------------------------------------------------------------------

/** Round to 2 decimal places safely; returns null for non-finite numbers. */
export function round2(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

/** Arithmetic mean over finite numeric values; null if empty. */
export function computeMean(values: number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  for (const v of values) sum += v;
  return round2(sum / values.length);
}

/** Median over finite numeric values; null if empty. */
export function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return round2(sorted[mid]);
  return round2((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Percentage-point delta between two normalised percentages (current - previous). */
export function computePercentagePointChange(
  previousPercent: number | null,
  currentPercent: number | null,
): { change: number | null; direction: ComparisonDirection } {
  if (previousPercent === null || currentPercent === null) {
    return { change: null, direction: 'incomparable' };
  }
  const diff = round2(currentPercent - previousPercent);
  if (diff === null) return { change: null, direction: 'incomparable' };
  if (diff > 0) return { change: diff, direction: 'improved' };
  if (diff < 0) return { change: diff, direction: 'declined' };
  return { change: 0, direction: 'unchanged' };
}

/**
 * Inspects `grading_rules` for misconfigurations such as the known migration
 * 021 default where a failing grade band (`F` / `Fail`) carries `is_passing = 1`.
 */
export function inspectGradingConfig(rules: GradingRuleRow[]): GradingConfigStatus {
  const warnings: string[] = [];
  if (rules.length === 0) {
    return { isConsistent: false, warnings: ['No grading rules are configured.'] };
  }

  for (const rule of rules) {
    const label = rule.grade.trim().toLowerCase();
    if (rule.max_percent < rule.min_percent) {
      warnings.push(`Grade "${rule.grade}" has invalid range (${rule.min_percent}%-${rule.max_percent}%).`);
    }
    if ((label === 'f' || label === 'fail' || label === 'e-') && rule.is_passing === 1) {
      warnings.push(
        `Grade "${rule.grade}" (${rule.min_percent}%-${rule.max_percent}%) is marked as passing (is_passing=1). Pass/fail counts use authoritative exam pass_marks instead.`,
      );
    }
  }

  // Check overlapping percentage ranges across bands
  const sorted = [...rules].sort((a, b) => a.min_percent - b.min_percent);
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (curr.min_percent <= prev.max_percent) {
      warnings.push(
        `Overlapping grading bands: "${prev.grade}" (${prev.min_percent}-${prev.max_percent}) and "${curr.grade}" (${curr.min_percent}-${curr.max_percent}).`,
      );
    }
  }

  return { isConsistent: warnings.length === 0, warnings };
}

function matchGradeLabel(percent: number | null, rules: GradingRuleRow[]): { grade: string | null; isPassing: boolean } {
  if (percent === null || rules.length === 0) return { grade: null, isPassing: true };
  const rounded = Math.round(percent);
  for (const r of rules) {
    if (rounded >= r.min_percent && rounded <= r.max_percent) {
      const label = r.grade.trim().toLowerCase();
      // Guard against misconfigured F/Fail band marked is_passing=1
      const effectivePassing = label === 'f' || label === 'fail' ? false : r.is_passing === 1;
      return { grade: r.grade, isPassing: effectivePassing };
    }
  }
  return { grade: null, isPassing: true };
}

/**
 * Classifies one exam-subject result row consistently with Examination Management:
 * - exempted: excluded from denominators
 * - absent: null marks, counts as fail, NOT treated as 0 marks
 * - scored: valid numeric marks; pass iff marks >= pass_marks
 * - pending: marks not entered yet; excluded from scored averages
 */
export function classifyExamResult(row: PublishedExamResultRow): {
  kind: 'scored' | 'absent' | 'exempted' | 'pending';
  passed: boolean | null;
  percent: number | null;
} {
  if (row.is_exempted === 1 || row.eligibility_status === 'exempted') {
    return { kind: 'exempted', passed: null, percent: null };
  }
  if (row.mark_status === 'absent') {
    return { kind: 'absent', passed: false, percent: null };
  }
  if (row.mark_status === 'scored' && row.marks !== null && row.max_marks > 0) {
    const pct = (row.marks / row.max_marks) * 100;
    return {
      kind: 'scored',
      passed: row.marks >= row.pass_marks,
      percent: pct,
    };
  }
  return { kind: 'pending', passed: null, percent: null };
}

/**
 * Aggregates attendance records strictly according to Module 07 rules:
 * - `attended = present + late`
 * - `eligibleSessions = present + absent + late` (`leave` excluded from denominator)
 * - Returns `attendancePercent: null` when `eligibleSessions === 0`
 */
export function summarizeAttendance(records: AttendanceRecordRow[]): AttendanceBucketSummary {
  let present = 0;
  let absent = 0;
  let late = 0;
  let approvedLeave = 0;

  for (const r of records) {
    if (r.status === 'present') present += 1;
    else if (r.status === 'absent') absent += 1;
    else if (r.status === 'late') late += 1;
    else if (r.status === 'leave') approvedLeave += 1;
  }

  const attended = present + late;
  const eligibleSessions = present + absent + late;
  const attendancePercent = eligibleSessions > 0 ? round2((attended / eligibleSessions) * 100) : null;

  return {
    eligibleSessions,
    recordedSessions: records.length,
    present,
    absent,
    late,
    approvedLeave,
    attended,
    attendancePercent,
  };
}

/** Maps a YYYY-MM-DD calendar date to a daily, ISO-week, or monthly bucket key. */
function getPeriodBucket(dateStr: string, period: AttendanceTrendPeriod): { key: string; start: string; end: string } {
  if (period === 'daily') {
    return { key: dateStr, start: dateStr, end: dateStr };
  }
  if (period === 'monthly') {
    const ym = dateStr.slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { key: ym, start: `${ym}-01`, end: `${ym}-${String(lastDay).padStart(2, '0')}` };
  }
  // ISO week (Monday–Sunday)
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - day + 1);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return {
    key: `${thursday.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`,
    start: monday.toISOString().slice(0, 10),
    end: sunday.toISOString().slice(0, 10),
  };
}

export function buildAttendanceTrends(
  records: AttendanceRecordRow[],
  period: AttendanceTrendPeriod,
): AttendanceTrendPoint[] {
  const buckets = new Map<
    string,
    { start: string; end: string; rows: AttendanceRecordRow[] }
  >();

  for (const row of records) {
    const bucket = getPeriodBucket(row.session_date, period);
    const existing = buckets.get(bucket.key);
    if (existing) {
      existing.rows.push(row);
    } else {
      buckets.set(bucket.key, { start: bucket.start, end: bucket.end, rows: [row] });
    }
  }

  const orderedKeys = Array.from(buckets.keys()).sort();
  let previousPercent: number | null = null;

  return orderedKeys.map((key) => {
    const bucket = buckets.get(key)!;
    const summary = summarizeAttendance(bucket.rows);
    const delta = computePercentagePointChange(previousPercent, summary.attendancePercent);
    const point: AttendanceTrendPoint = {
      periodKey: key,
      periodStart: bucket.start,
      periodEnd: bucket.end,
      recordedSessions: summary.recordedSessions,
      eligibleSessions: summary.eligibleSessions,
      present: summary.present,
      absent: summary.absent,
      late: summary.late,
      approvedLeave: summary.approvedLeave,
      attended: summary.attended,
      attendancePercent: summary.attendancePercent,
      previousPeriodPercent: previousPercent,
      percentagePointChange: delta.change,
    };
    if (summary.attendancePercent !== null) {
      previousPercent = summary.attendancePercent;
    }
    return point;
  });
}

function summarizeHomework(rows: HomeworkSummaryRow[]): HomeworkMetrics {
  let assigned = 0;
  let submitted = 0;
  let submittedLate = 0;
  let overdue = 0;
  let reviewed = 0;

  for (const r of rows) {
    assigned += Number(r.assigned ?? 0);
    submitted += Number(r.submitted ?? 0);
    submittedLate += Number(r.submitted_late ?? 0);
    overdue += Number(r.overdue ?? 0);
    reviewed += Number(r.reviewed ?? 0);
  }

  return {
    assigned,
    submitted,
    submittedLate,
    overdue,
    reviewed,
    completionPercent: assigned > 0 ? round2((submitted / assigned) * 100) : null,
  };
}

function buildScoreRanges(percents: number[]): DistributionBucket[] {
  const ranges: DistributionBucket[] = [
    { label: '0-39%', minPercent: 0, maxPercent: 39.99, count: 0 },
    { label: '40-59%', minPercent: 40, maxPercent: 59.99, count: 0 },
    { label: '60-79%', minPercent: 60, maxPercent: 79.99, count: 0 },
    { label: '80-100%', minPercent: 80, maxPercent: 100, count: 0 },
  ];
  for (const p of percents) {
    const clamped = Math.max(0, Math.min(100, p));
    if (clamped < 40) ranges[0].count += 1;
    else if (clamped < 60) ranges[1].count += 1;
    else if (clamped < 80) ranges[2].count += 1;
    else ranges[3].count += 1;
  }
  return ranges;
}

export function computeScoreAnalysis(
  rows: PublishedExamResultRow[],
  gradingRules: GradingRuleRow[],
): ScoreAnalysisSummary {
  const gradingConfig = inspectGradingConfig(gradingRules);

  let scoredCount = 0;
  let absentCount = 0;
  let exemptedCount = 0;
  let pendingCount = 0;
  let weightedObtained = 0;
  let weightedMax = 0;
  let passCount = 0;
  let failCount = 0;

  const scoredPercents: number[] = [];
  const gradeCounts = new Map<string, { count: number; isPassing: boolean }>();
  const bySubject = new Map<
    number,
    {
      subjectId: number;
      subjectName: string;
      subjectCode: string;
      scoredCount: number;
      weightedObtained: number;
      weightedMax: number;
      percents: number[];
      passCount: number;
      failCount: number;
    }
  >();

  for (const row of rows) {
    const c = classifyExamResult(row);
    const subj = bySubject.get(row.subject_id) ?? {
      subjectId: row.subject_id,
      subjectName: row.subject_name,
      subjectCode: row.subject_code,
      scoredCount: 0,
      weightedObtained: 0,
      weightedMax: 0,
      percents: [],
      passCount: 0,
      failCount: 0,
    };

    if (c.kind === 'exempted') {
      exemptedCount += 1;
    } else if (c.kind === 'absent') {
      absentCount += 1;
      failCount += 1;
      subj.failCount += 1;
    } else if (c.kind === 'scored' && c.percent !== null && row.marks !== null) {
      scoredCount += 1;
      weightedObtained += row.marks * row.weightage;
      weightedMax += row.max_marks * row.weightage;
      scoredPercents.push(c.percent);

      subj.scoredCount += 1;
      subj.weightedObtained += row.marks * row.weightage;
      subj.weightedMax += row.max_marks * row.weightage;
      subj.percents.push(c.percent);

      // Authoritative pass/fail uses exam pass_marks (never misconfigured F band)
      if (c.passed) {
        passCount += 1;
        subj.passCount += 1;
      } else {
        failCount += 1;
        subj.failCount += 1;
      }

      const g = matchGradeLabel(c.percent, gradingRules);
      if (g.grade) {
        const entry = gradeCounts.get(g.grade) ?? { count: 0, isPassing: g.isPassing };
        entry.count += 1;
        gradeCounts.set(g.grade, entry);
      }
    } else {
      pendingCount += 1;
    }

    bySubject.set(row.subject_id, subj);
  }

  const eligibleForPass = passCount + failCount;
  const highestPercent = scoredPercents.length > 0 ? round2(Math.max(...scoredPercents)) : null;
  const lowestPercent = scoredPercents.length > 0 ? round2(Math.min(...scoredPercents)) : null;

  return {
    totalExaminationSubjects: rows.length,
    scoredCount,
    absentCount,
    exemptedCount,
    pendingCount,
    weightedOverallPercent: weightedMax > 0 ? round2((weightedObtained / weightedMax) * 100) : null,
    arithmeticMeanPercent: computeMean(scoredPercents),
    medianPercent: computeMedian(scoredPercents),
    highestPercent,
    lowestPercent,
    passCount,
    failCount,
    passPercent: eligibleForPass > 0 ? round2((passCount / eligibleForPass) * 100) : null,
    gradeDistribution: Array.from(gradeCounts.entries()).map(([grade, info]) => ({
      grade,
      count: info.count,
      isPassing: info.isPassing,
    })),
    scoreRangeDistribution: buildScoreRanges(scoredPercents),
    subjectDistribution: Array.from(bySubject.values())
      .map((s) => ({
        subjectId: s.subjectId,
        subjectName: s.subjectName,
        subjectCode: s.subjectCode,
        scoredCount: s.scoredCount,
        weightedPercent: s.weightedMax > 0 ? round2((s.weightedObtained / s.weightedMax) * 100) : null,
        arithmeticMeanPercent: computeMean(s.percents),
        passCount: s.passCount,
        failCount: s.failCount,
      }))
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName)),
    gradingConfig,
  };
}

function summarizeByExam(
  rows: PublishedExamResultRow[],
  gradingRules: GradingRuleRow[],
): ExaminationOutcomeSummary[] {
  const byExam = new Map<
    number,
    {
      meta: PublishedExamResultRow;
      rows: PublishedExamResultRow[];
      date: string;
    }
  >();

  for (const r of rows) {
    const examDate = isoToKolkataDateString(r.starts_at);
    const existing = byExam.get(r.exam_id);
    if (existing) {
      existing.rows.push(r);
      if (examDate < existing.date) existing.date = examDate;
    } else {
      byExam.set(r.exam_id, { meta: r, rows: [r], date: examDate });
    }
  }

  return Array.from(byExam.values())
    .sort((a, b) => a.date.localeCompare(b.date) || a.meta.exam_id - b.meta.exam_id)
    .map(({ meta, rows: examRows, date }) => {
      let subjectsScored = 0;
      let subjectsAbsent = 0;
      let subjectsExempted = 0;
      let subjectsPending = 0;
      let rawObtained = 0;
      let rawMax = 0;
      let weightedObtained = 0;
      let weightedMax = 0;
      let hasFail = false;
      const percents: number[] = [];

      for (const r of examRows) {
        const c = classifyExamResult(r);
        if (c.kind === 'exempted') {
          subjectsExempted += 1;
        } else if (c.kind === 'absent') {
          subjectsAbsent += 1;
          hasFail = true;
        } else if (c.kind === 'scored' && c.percent !== null && r.marks !== null) {
          subjectsScored += 1;
          rawObtained += r.marks;
          rawMax += r.max_marks;
          weightedObtained += r.marks * r.weightage;
          weightedMax += r.max_marks * r.weightage;
          percents.push(c.percent);
          if (!c.passed) hasFail = true;
        } else {
          subjectsPending += 1;
        }
      }

      const weightedPercent =
        weightedMax > 0 ? round2((weightedObtained / weightedMax) * 100) : null;
      const arithmeticMeanPercent = computeMean(percents);
      const outcome: ExaminationOutcomeSummary['outcome'] =
        subjectsScored === 0 && subjectsAbsent === 0 && subjectsExempted > 0
          ? 'exempted'
          : subjectsPending > 0 && subjectsScored === 0 && subjectsAbsent === 0
            ? 'pending'
            : hasFail
              ? 'fail'
              : subjectsScored > 0
                ? 'pass'
                : 'pending';

      const grade = weightedPercent !== null ? matchGradeLabel(weightedPercent, gradingRules).grade : null;

      return {
        examId: meta.exam_id,
        examTitle: meta.exam_title,
        examTypeId: meta.exam_type_id,
        examTypeName: meta.exam_type_name,
        batchId: meta.batch_id,
        academicYearId: meta.academic_year_id,
        examDate: date,
        subjectsTotal: examRows.length,
        subjectsScored,
        subjectsAbsent,
        subjectsExempted,
        subjectsPending,
        totalMarksObtained: round2(rawObtained) ?? 0,
        totalMaxMarks: rawMax,
        weightedPercent,
        arithmeticMeanPercent,
        outcome,
        grade,
      };
    });
}

function buildComparisonPair(
  prevExamRows: PublishedExamResultRow[] | null,
  currExamRows: PublishedExamResultRow[] | null,
): ExamComparisonItem {
  const aggregate = (rows: PublishedExamResultRow[] | null) => {
    if (!rows || rows.length === 0) return null;
    const first = rows[0];
    let obtained = 0;
    let maxMarks = 0;
    let weightedObt = 0;
    let weightedMax = 0;
    let scoredCount = 0;
    let date = isoToKolkataDateString(first.starts_at);
    for (const r of rows) {
      const d = isoToKolkataDateString(r.starts_at);
      if (d < date) date = d;
      const c = classifyExamResult(r);
      if (c.kind === 'scored' && r.marks !== null) {
        scoredCount += 1;
        obtained += r.marks;
        maxMarks += r.max_marks;
        weightedObt += r.marks * r.weightage;
        weightedMax += r.max_marks * r.weightage;
      }
    }
    return {
      examId: first.exam_id,
      title: first.exam_title,
      date,
      marksObtained: round2(obtained) ?? 0,
      maxMarks,
      percentage: scoredCount > 0 && weightedMax > 0 ? round2((weightedObt / weightedMax) * 100) : null,
    };
  };

  const prev = aggregate(prevExamRows);
  const curr = aggregate(currExamRows);

  if (!prev || !curr) {
    return {
      previousExam: prev,
      currentExam: curr,
      percentagePointChange: null,
      direction: 'incomparable',
      comparable: false,
      reason: 'Insufficient published examination data for comparison.',
      subjectBreakdown: [],
    };
  }

  const delta = computePercentagePointChange(prev.percentage, curr.percentage);

  const mapBySubject = (rows: PublishedExamResultRow[]) => {
    const m = new Map<
      number,
      { name: string; obtained: number; max: number; scored: number }
    >();
    for (const r of rows) {
      const c = classifyExamResult(r);
      const entry = m.get(r.subject_id) ?? { name: r.subject_name, obtained: 0, max: 0, scored: 0 };
      if (c.kind === 'scored' && r.marks !== null) {
        entry.obtained += r.marks;
        entry.max += r.max_marks;
        entry.scored += 1;
      }
      m.set(r.subject_id, entry);
    }
    return m;
  };

  const prevSubj = mapBySubject(prevExamRows ?? []);
  const currSubj = mapBySubject(currExamRows ?? []);
  const allSubjectIds = new Set([...prevSubj.keys(), ...currSubj.keys()]);

  const subjectBreakdown = Array.from(allSubjectIds).map((subjectId) => {
    const p = prevSubj.get(subjectId);
    const c = currSubj.get(subjectId);
    const pPct = p && p.scored > 0 && p.max > 0 ? round2((p.obtained / p.max) * 100) : null;
    const cPct = c && c.scored > 0 && c.max > 0 ? round2((c.obtained / c.max) * 100) : null;
    const d = computePercentagePointChange(pPct, cPct);
    return {
      subjectId,
      subjectName: c?.name ?? p?.name ?? `Subject #${subjectId}`,
      previousMarks: p && p.scored > 0 ? round2(p.obtained) : null,
      previousMaxMarks: p && p.scored > 0 ? p.max : null,
      previousPercent: pPct,
      currentMarks: c && c.scored > 0 ? round2(c.obtained) : null,
      currentMaxMarks: c && c.scored > 0 ? c.max : null,
      currentPercent: cPct,
      percentagePointChange: d.change,
      direction: d.direction,
    };
  });

  const comparable = prev.percentage !== null && curr.percentage !== null;
  return {
    previousExam: prev,
    currentExam: curr,
    percentagePointChange: delta.change,
    direction: delta.direction,
    comparable,
    reason: comparable ? null : 'One or both examinations have no scored published marks.',
    subjectBreakdown: subjectBreakdown.sort((a, b) => a.subjectName.localeCompare(b.subjectName)),
  };
}

function paginate<T>(items: T[], page: number, limit: number): { items: T[]; meta: PaginationMeta } {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  return {
    items: items.slice(offset, offset + limit),
    meta: { total, page, limit, totalPages },
  };
}

function compareNullableNumbers(a: number | null, b: number | null, dir: 'asc' | 'desc'): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1; // nulls always last
  if (b === null) return -1;
  return dir === 'asc' ? a - b : b - a;
}

function buildIndicators(
  rules: PerformanceRuleRow[],
  examPercent: number | null,
  lectureAttendancePercent: number | null,
): PerformanceThresholdIndicator[] {
  return rules.map((rule) => {
    let observedValue: number | null = null;
    if (rule.code === 'attendance_below') observedValue = lectureAttendancePercent;
    else if (rule.code === 'score_below') observedValue = examPercent;

    if (observedValue === null) {
      return {
        code: rule.code,
        threshold: rule.threshold,
        observedValue: null,
        status: 'unavailable',
      };
    }

    return {
      code: rule.code,
      threshold: rule.threshold,
      observedValue,
      status: observedValue < rule.threshold ? 'below_threshold' : 'ok',
    };
  });
}

// ---------------------------------------------------------------------------
// Performance Service (Authorisation + Orchestration)
// ---------------------------------------------------------------------------

export class PerformanceService {
  private readonly repo: PerformanceRepository;

  constructor(private readonly env: Env) {
    this.repo = new PerformanceRepository(env.DB);
  }

  private async assertStudentAccess(studentId: number, auth: AuthContext): Promise<StudentEnrollmentRow[]> {
    if (auth.role === 'STUDENT') {
      if (!auth.studentId) {
        throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile is linked to this account');
      }
      if (studentId !== auth.studentId) {
        throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'Students can only view their own performance');
      }
    }

    const exists = await this.repo.studentExists(studentId);
    if (!exists) {
      throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${studentId} not found`);
    }

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId) {
        throw new AppError(403, 'TEACHER_PROFILE_MISSING', 'No teacher profile is linked to this account');
      }
      const assigned = await this.repo.isTeacherAssignedToStudent(auth.teacherId, studentId);
      if (!assigned) {
        throw new AppError(403, 'FORBIDDEN_STUDENT_SCOPE', 'You are not assigned to this student batch');
      }
    }

    return this.repo.getStudentEnrollments(studentId);
  }

  private async assertBatchAccess(batchId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const batch = await this.repo.getBatchById(batchId);
    if (!batch) {
      throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${batchId} not found`);
    }
    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToBatch(auth.teacherId, batchId))) {
        throw new AppError(403, 'FORBIDDEN_BATCH', 'You are not assigned to this batch');
      }
    }
    return batch;
  }

  private async assertEnrollmentBelongsToStudent(
    enrollmentId: number | undefined,
    studentId: number,
  ): Promise<StudentEnrollmentRow | null> {
    if (enrollmentId === undefined) return null;
    const enrollment = await this.repo.getEnrollmentById(enrollmentId);
    if (!enrollment) {
      throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${enrollmentId} not found`);
    }
    if (enrollment.student_id !== studentId) {
      throw new AppError(400, 'INVALID_ENROLLMENT', 'Enrollment does not belong to the specified student');
    }
    return enrollment;
  }

  private getTeacherScope(auth: AuthContext): number | undefined {
    return auth.role === 'TEACHER' && auth.teacherId ? auth.teacherId : undefined;
  }

  // -------------------------------------------------------------------------
  // 10.1 Student Progress (List, Overview, /me)
  // -------------------------------------------------------------------------

  async listStudents(query: z.infer<typeof listStudentsPerformanceQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const enrollments = await this.repo.listAuthorizedEnrollments(
      {
        studentId: query.studentId,
        batchId: query.batchId,
        academicYearId: query.academicYearId,
        search: query.search,
      },
      auth,
    );

    if (enrollments.length === 0) {
      return paginate<StudentPerformanceListItem>([], query.page, query.limit);
    }

    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    // Pre-aggregate independently per domain to avoid duplicate joins.
    const [examRows, attendanceRows, homeworkRows] = await Promise.all([
      this.repo.getPublishedExamResults({
        studentId: query.studentId,
        batchId: query.batchId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getAttendanceRecords({
        studentId: query.studentId,
        batchId: query.batchId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        todayKolkata,
        teacherIdScope: teacherScope,
      }),
      this.repo.getHomeworkSummaries({
        studentId: query.studentId,
        batchId: query.batchId,
        academicYearId: query.academicYearId,
        nowIso,
        teacherIdScope: teacherScope,
      }),
    ]);

    const examsByEnrollment = new Map<number, PublishedExamResultRow[]>();
    for (const r of examRows) {
      const list = examsByEnrollment.get(r.enrollment_id) ?? [];
      list.push(r);
      examsByEnrollment.set(r.enrollment_id, list);
    }

    const lecAttByEnrollment = new Map<number, AttendanceRecordRow[]>();
    const dailyAttByEnrollment = new Map<number, AttendanceRecordRow[]>();
    for (const r of attendanceRows) {
      const map = r.session_mode === 'daily' ? dailyAttByEnrollment : lecAttByEnrollment;
      const list = map.get(r.enrollment_id) ?? [];
      list.push(r);
      map.set(r.enrollment_id, list);
    }

    const hwByEnrollment = new Map<number, HomeworkSummaryRow>();
    for (const r of homeworkRows) hwByEnrollment.set(r.enrollment_id, r);

    const items: StudentPerformanceListItem[] = enrollments.map((enr) => {
      const eRows = examsByEnrollment.get(enr.enrollment_id) ?? [];
      const distinctExams = new Set(eRows.map((r) => r.exam_id));
      let weightedObt = 0;
      let weightedMax = 0;
      const scoredExams = new Set<number>();

      for (const r of eRows) {
        const c = classifyExamResult(r);
        if (c.kind === 'scored' && r.marks !== null) {
          weightedObt += r.marks * r.weightage;
          weightedMax += r.max_marks * r.weightage;
          scoredExams.add(r.exam_id);
        }
      }

      const lecSummary = summarizeAttendance(lecAttByEnrollment.get(enr.enrollment_id) ?? []);
      const dailySummary = summarizeAttendance(dailyAttByEnrollment.get(enr.enrollment_id) ?? []);
      const hwRow = hwByEnrollment.get(enr.enrollment_id);
      const hwMetrics = summarizeHomework(hwRow ? [hwRow] : []);

      return {
        studentId: enr.student_id,
        enrollmentId: enr.enrollment_id,
        studentName: enr.student_name,
        admissionNumber: enr.admission_number,
        batchId: enr.batch_id,
        batchName: enr.batch_name,
        academicYearId: enr.academic_year_id,
        academicYearName: enr.academic_year_name,
        enrollmentStatus: enr.enrollment_status,
        totalExams: distinctExams.size,
        scoredExams: scoredExams.size,
        examPercent: weightedMax > 0 ? round2((weightedObt / weightedMax) * 100) : null,
        lectureAttendancePercent: lecSummary.attendancePercent,
        dailyAttendancePercent: dailySummary.attendancePercent,
        homeworkCompletionPercent: hwMetrics.completionPercent,
      };
    });

    items.sort((a, b) => {
      let cmp = 0;
      if (query.sortBy === 'name') {
        cmp = query.sortOrder === 'asc'
          ? a.studentName.localeCompare(b.studentName)
          : b.studentName.localeCompare(a.studentName);
      } else if (query.sortBy === 'admissionNumber') {
        cmp = query.sortOrder === 'asc'
          ? a.admissionNumber.localeCompare(b.admissionNumber)
          : b.admissionNumber.localeCompare(a.admissionNumber);
      } else if (query.sortBy === 'examPercent') {
        cmp = compareNullableNumbers(a.examPercent, b.examPercent, query.sortOrder);
      } else if (query.sortBy === 'attendancePercent') {
        cmp = compareNullableNumbers(a.lectureAttendancePercent, b.lectureAttendancePercent, query.sortOrder);
      } else if (query.sortBy === 'homeworkRate') {
        cmp = compareNullableNumbers(a.homeworkCompletionPercent, b.homeworkCompletionPercent, query.sortOrder);
      }
      return cmp !== 0 ? cmp : a.enrollmentId - b.enrollmentId;
    });

    return paginate(items, query.page, query.limit);
  }

  async getMyPerformance(query: z.infer<typeof performanceFilterQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'STUDENT');
    if (!auth.studentId) {
      throw new AppError(403, 'STUDENT_PROFILE_MISSING', 'No student profile is linked to this account');
    }
    return this.getStudentOverview(auth.studentId, query, auth);
  }

  /** Computes comprehensive student progress overview strictly from authoritative records. */
  async getStudentOverview(
    studentId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    const enrollments = await this.assertStudentAccess(studentId, auth);
    await this.assertEnrollmentBelongsToStudent(query.enrollmentId, studentId);

    const activeEnrollment =
      (query.enrollmentId ? enrollments.find((e) => e.enrollment_id === query.enrollmentId) : undefined) ??
      enrollments.find((e) => e.enrollment_status === 'active') ??
      enrollments[0] ??
      null;

    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    const [examRows, attendanceRows, homeworkRows, gradingRules, perfRules, goals] = await Promise.all([
      this.repo.getPublishedExamResults({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId: query.subjectId,
        examId: query.examId,
        examTypeId: query.examTypeId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getAttendanceRecords({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId: query.subjectId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        todayKolkata,
        teacherIdScope: teacherScope,
      }),
      this.repo.getHomeworkSummaries({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId: query.subjectId,
        academicYearId: query.academicYearId,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getGradingRules(),
      this.repo.getEnabledPerformanceRules(),
      activeEnrollment ? this.repo.getStudentGoals([activeEnrollment.enrollment_id]) : Promise.resolve([]),
    ]);

    const examSummaries = summarizeByExam(examRows, gradingRules);
    const scoredExamSummaries = examSummaries.filter((e) => e.weightedPercent !== null);
    const latestExam = scoredExamSummaries[scoredExamSummaries.length - 1] ?? null;
    const previousExam =
      scoredExamSummaries.length >= 2 ? scoredExamSummaries[scoredExamSummaries.length - 2] : null;
    const improvement = computePercentagePointChange(
      previousExam?.weightedPercent ?? null,
      latestExam?.weightedPercent ?? null,
    );

    const scoreAnalysis = computeScoreAnalysis(examRows, gradingRules);
    const lectureRecords = attendanceRows.filter((r) => r.session_mode === 'lecture');
    const dailyRecords = attendanceRows.filter((r) => r.session_mode === 'daily');
    const lectureAttendance = summarizeAttendance(lectureRecords);
    const dailyAttendance = summarizeAttendance(dailyRecords);
    const homework = summarizeHomework(homeworkRows);
    const subjects = this.buildSubjectSummaries(examRows, lectureRecords);

    let totalMarksObtained = 0;
    let totalEligibleMaxMarks = 0;
    for (const r of examRows) {
      const c = classifyExamResult(r);
      if (c.kind === 'scored' && r.marks !== null) {
        totalMarksObtained += r.marks;
        totalEligibleMaxMarks += r.max_marks;
      }
    }

    const totalEligibleExams = examSummaries.length;
    const examinationsAttempted = examSummaries.filter((e) => e.subjectsScored > 0).length;
    const missedExaminations = examSummaries.filter(
      (e) => e.subjectsScored === 0 && e.subjectsAbsent > 0,
    ).length;
    const exemptedExaminations = examSummaries.filter((e) => e.outcome === 'exempted').length;

    return {
      student: activeEnrollment
        ? {
            studentId: activeEnrollment.student_id,
            enrollmentId: activeEnrollment.enrollment_id,
            studentName: activeEnrollment.student_name,
            admissionNumber: activeEnrollment.admission_number,
            batchId: activeEnrollment.batch_id,
            batchName: activeEnrollment.batch_name,
            academicYearId: activeEnrollment.academic_year_id,
            academicYearName: activeEnrollment.academic_year_name,
            enrollmentStatus: activeEnrollment.enrollment_status,
          }
        : null,
      enrollments: enrollments.map((e) => ({
        enrollmentId: e.enrollment_id,
        batchId: e.batch_id,
        batchName: e.batch_name,
        academicYearId: e.academic_year_id,
        academicYearName: e.academic_year_name,
        startDate: e.start_date,
        endDate: e.end_date,
        status: e.enrollment_status,
      })),
      examinations: {
        totalEligible: totalEligibleExams,
        attempted: examinationsAttempted,
        missed: missedExaminations,
        exempted: exemptedExaminations,
        totalMarksObtained: round2(totalMarksObtained) ?? 0,
        totalEligibleMaxMarks,
        overallWeightedPercent: scoreAnalysis.weightedOverallPercent,
        overallArithmeticMeanPercent: scoreAnalysis.arithmeticMeanPercent,
        highestExamPercent:
          scoredExamSummaries.length > 0
            ? round2(Math.max(...scoredExamSummaries.map((e) => e.weightedPercent!)))
            : null,
        lowestExamPercent:
          scoredExamSummaries.length > 0
            ? round2(Math.min(...scoredExamSummaries.map((e) => e.weightedPercent!)))
            : null,
        latestExamination: latestExam,
        previousExamination: previousExam,
        percentagePointChange: improvement.change,
        trendDirection: improvement.direction,
        history: examSummaries,
      },
      attendance: {
        lecture: lectureAttendance,
        daily: dailyAttendance,
      },
      homework,
      subjects,
      activeGoals: goals.filter((g) => g.status === 'active'),
      thresholdIndicators: buildIndicators(
        perfRules,
        scoreAnalysis.weightedOverallPercent,
        lectureAttendance.attendancePercent,
      ),
      gradingConfig: scoreAnalysis.gradingConfig,
    };
  }

  // -------------------------------------------------------------------------
  // 10.2 Subject-wise Performance
  // -------------------------------------------------------------------------

  private buildSubjectSummaries(
    examRows: PublishedExamResultRow[],
    lectureAttendanceRows: AttendanceRecordRow[],
  ): SubjectPerformanceItem[] {
    const examsBySubject = new Map<number, PublishedExamResultRow[]>();
    for (const r of examRows) {
      const list = examsBySubject.get(r.subject_id) ?? [];
      list.push(r);
      examsBySubject.set(r.subject_id, list);
    }

    const attBySubject = new Map<number, AttendanceRecordRow[]>();
    for (const r of lectureAttendanceRows) {
      if (r.subject_id === null) continue;
      const list = attBySubject.get(r.subject_id) ?? [];
      list.push(r);
      attBySubject.set(r.subject_id, list);
    }

    const allSubjectIds = new Set([...examsBySubject.keys(), ...attBySubject.keys()]);
    const items: SubjectPerformanceItem[] = [];

    for (const subjectId of allSubjectIds) {
      const sRows = (examsBySubject.get(subjectId) ?? []).sort(
        (a, b) => a.starts_at.localeCompare(b.starts_at) || a.exam_id - b.exam_id,
      );
      const aRows = attBySubject.get(subjectId) ?? [];
      const subjectName = sRows[0]?.subject_name ?? aRows[0]?.subject_name ?? `Subject #${subjectId}`;
      const subjectCode = sRows[0]?.subject_code ?? '';

      let attempted = 0;
      let missed = 0;
      let exempted = 0;
      let pending = 0;
      let passCount = 0;
      let failCount = 0;
      let marksObtained = 0;
      let maxEligibleMarks = 0;
      let weightedObt = 0;
      let weightedMax = 0;
      const scoredPercents: number[] = [];

      for (const r of sRows) {
        const c = classifyExamResult(r);
        if (c.kind === 'exempted') {
          exempted += 1;
        } else if (c.kind === 'absent') {
          missed += 1;
          failCount += 1;
        } else if (c.kind === 'scored' && c.percent !== null && r.marks !== null) {
          attempted += 1;
          marksObtained += r.marks;
          maxEligibleMarks += r.max_marks;
          weightedObt += r.marks * r.weightage;
          weightedMax += r.max_marks * r.weightage;
          scoredPercents.push(round2(c.percent)!);
          if (c.passed) passCount += 1;
          else failCount += 1;
        } else {
          pending += 1;
        }
      }

      const latestPercent = scoredPercents.length > 0 ? scoredPercents[scoredPercents.length - 1] : null;
      const previousPercent =
        scoredPercents.length >= 2 ? scoredPercents[scoredPercents.length - 2] : null;
      const delta = computePercentagePointChange(previousPercent, latestPercent);

      items.push({
        subjectId,
        subjectName,
        subjectCode,
        totalExaminations: sRows.length,
        attemptedExaminations: attempted,
        missedExaminations: missed,
        exemptedExaminations: exempted,
        pendingExaminations: pending,
        marksObtained: round2(marksObtained) ?? 0,
        maxEligibleMarks,
        weightedPercent: weightedMax > 0 ? round2((weightedObt / weightedMax) * 100) : null,
        arithmeticMeanPercent: computeMean(scoredPercents),
        highestPercent: scoredPercents.length > 0 ? Math.max(...scoredPercents) : null,
        lowestPercent: scoredPercents.length > 0 ? Math.min(...scoredPercents) : null,
        latestPercent,
        previousPercent,
        percentagePointChange: delta.change,
        trendDirection: delta.direction,
        lectureAttendance: aRows.length > 0 ? summarizeAttendance(aRows) : null,
        passCount,
        failCount,
        hasSufficientData: attempted > 0,
      });
    }

    return items.sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  }

  async getStudentSubjects(
    studentId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    await this.assertStudentAccess(studentId, auth);
    await this.assertEnrollmentBelongsToStudent(query.enrollmentId, studentId);

    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    const [examRows, attendanceRows] = await Promise.all([
      this.repo.getPublishedExamResults({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId: query.subjectId,
        examId: query.examId,
        examTypeId: query.examTypeId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getAttendanceRecords({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId: query.subjectId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        todayKolkata,
        teacherIdScope: teacherScope,
      }),
    ]);

    const subjects = this.buildSubjectSummaries(
      examRows,
      attendanceRows.filter((r) => r.session_mode === 'lecture'),
    );

    const ranked = subjects
      .filter((s) => s.hasSufficientData && s.weightedPercent !== null)
      .sort((a, b) => b.weightedPercent! - a.weightedPercent!);

    return {
      studentId,
      subjects,
      strongestSubject: ranked.length > 0 ? ranked[0] : null,
      weakestSubject: ranked.length >= 2 ? ranked[ranked.length - 1] : null,
    };
  }

  async getStudentSubjectDetail(
    studentId: number,
    subjectId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    await this.assertStudentAccess(studentId, auth);
    await this.assertEnrollmentBelongsToStudent(query.enrollmentId, studentId);
    const subject = await this.repo.subjectExists(subjectId);
    if (!subject) throw new AppError(404, 'SUBJECT_NOT_FOUND', `Subject ${subjectId} not found`);

    if (auth.role === 'TEACHER') {
      if (!auth.teacherId || !(await this.repo.isTeacherAssignedToSubject(auth.teacherId, subjectId))) {
        throw new AppError(403, 'FORBIDDEN_SUBJECT', 'You are not assigned to this subject');
      }
    }

    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    const [examRows, attendanceRows] = await Promise.all([
      this.repo.getPublishedExamResults({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId,
        examId: query.examId,
        examTypeId: query.examTypeId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getAttendanceRecords({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        todayKolkata,
        teacherIdScope: teacherScope,
      }),
    ]);

    const summary = this.buildSubjectSummaries(examRows, attendanceRows)[0] ?? {
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.code,
      totalExaminations: 0,
      attemptedExaminations: 0,
      missedExaminations: 0,
      exemptedExaminations: 0,
      pendingExaminations: 0,
      marksObtained: 0,
      maxEligibleMarks: 0,
      weightedPercent: null,
      arithmeticMeanPercent: null,
      highestPercent: null,
      lowestPercent: null,
      latestPercent: null,
      previousPercent: null,
      percentagePointChange: null,
      trendDirection: 'incomparable' as ComparisonDirection,
      lectureAttendance: null,
      passCount: 0,
      failCount: 0,
      hasSufficientData: false,
    };

    const exams = examRows.map((r) => {
      const c = classifyExamResult(r);
      return {
        examId: r.exam_id,
        examTitle: r.exam_title,
        examTypeName: r.exam_type_name,
        examDate: isoToKolkataDateString(r.starts_at),
        marks: r.marks,
        theoryMarks: r.theory_marks,
        practicalMarks: r.practical_marks,
        internalMarks: r.internal_marks,
        maxMarks: r.max_marks,
        passMarks: r.pass_marks,
        weightage: r.weightage,
        percentage: round2(c.percent),
        outcome: c.kind === 'scored' ? (c.passed ? 'pass' : 'fail') : c.kind,
        isRetest: r.is_retest === 1,
      };
    });

    return { studentId, subject: summary, examinations: exams };
  }

  // -------------------------------------------------------------------------
  // 10.3 Examination Comparisons
  // -------------------------------------------------------------------------

  private buildComparisonList(
    rows: PublishedExamResultRow[],
    examId?: number,
    compareExamId?: number,
  ): { latestComparison: ExamComparisonItem; chronologicalComparisons: ExamComparisonItem[] } {
    const byExam = new Map<number, PublishedExamResultRow[]>();
    const examDate = new Map<number, string>();
    for (const r of rows) {
      const list = byExam.get(r.exam_id) ?? [];
      list.push(r);
      byExam.set(r.exam_id, list);
      const d = isoToKolkataDateString(r.starts_at);
      if (!examDate.has(r.exam_id) || d < examDate.get(r.exam_id)!) {
        examDate.set(r.exam_id, d);
      }
    }

    if (examId && compareExamId) {
      const pair = buildComparisonPair(byExam.get(examId) ?? null, byExam.get(compareExamId) ?? null);
      return { latestComparison: pair, chronologicalComparisons: [pair] };
    }

    const orderedExamIds = Array.from(byExam.keys()).sort(
      (a, b) => (examDate.get(a) ?? '').localeCompare(examDate.get(b) ?? '') || a - b,
    );

    if (orderedExamIds.length === 0) {
      return {
        latestComparison: buildComparisonPair(null, null),
        chronologicalComparisons: [],
      };
    }

    if (orderedExamIds.length === 1) {
      const single = buildComparisonPair(null, byExam.get(orderedExamIds[0]) ?? null);
      return { latestComparison: single, chronologicalComparisons: [single] };
    }

    const chronologicalComparisons: ExamComparisonItem[] = [];
    for (let i = 1; i < orderedExamIds.length; i += 1) {
      chronologicalComparisons.push(
        buildComparisonPair(
          byExam.get(orderedExamIds[i - 1]) ?? null,
          byExam.get(orderedExamIds[i]) ?? null,
        ),
      );
    }

    return {
      latestComparison: chronologicalComparisons[chronologicalComparisons.length - 1],
      chronologicalComparisons,
    };
  }

  async getStudentComparisons(
    studentId: number,
    query: z.infer<typeof comparisonQuerySchema>,
    auth: AuthContext,
  ) {
    await this.assertStudentAccess(studentId, auth);
    await this.assertEnrollmentBelongsToStudent(query.enrollmentId, studentId);

    const examIds =
      query.examId && query.compareExamId ? [query.examId, query.compareExamId] : undefined;

    const rows = await this.repo.getPublishedExamResults({
      studentId,
      enrollmentId: query.enrollmentId,
      batchId: query.batchId,
      subjectId: query.subjectId,
      examTypeId: query.examTypeId,
      academicYearId: query.academicYearId,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      examIds,
      nowIso: nowUtcIso(),
      teacherIdScope: this.getTeacherScope(auth),
    });

    return {
      studentId,
      ...this.buildComparisonList(rows, query.examId, query.compareExamId),
    };
  }

  async getBatchComparisons(
    batchId: number,
    query: z.infer<typeof comparisonQuerySchema>,
    auth: AuthContext,
  ) {
    const batch = await this.assertBatchAccess(batchId, auth);
    const examIds =
      query.examId && query.compareExamId ? [query.examId, query.compareExamId] : undefined;

    const rows = await this.repo.getPublishedExamResults({
      batchId,
      subjectId: query.subjectId,
      examTypeId: query.examTypeId,
      academicYearId: query.academicYearId,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      examIds,
      nowIso: nowUtcIso(),
      teacherIdScope: this.getTeacherScope(auth),
    });

    return {
      batchId: batch.id,
      batchName: batch.name,
      ...this.buildComparisonList(rows, query.examId, query.compareExamId),
    };
  }

  // -------------------------------------------------------------------------
  // 10.4 Attendance Trends (Lecture vs Daily Kept Strictly Separate)
  // -------------------------------------------------------------------------

  async getStudentAttendanceTrends(
    studentId: number,
    query: z.infer<typeof attendanceTrendsQuerySchema>,
    auth: AuthContext,
  ) {
    await this.assertStudentAccess(studentId, auth);
    await this.assertEnrollmentBelongsToStudent(query.enrollmentId, studentId);

    const rows = await this.repo.getAttendanceRecords({
      studentId,
      enrollmentId: query.enrollmentId,
      batchId: query.batchId,
      subjectId: query.subjectId,
      academicYearId: query.academicYearId,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      todayKolkata: getKolkataDateString(),
      teacherIdScope: this.getTeacherScope(auth),
    });

    return this.formatAttendanceTrendsResponse({ studentId }, rows, query.period, query.attendanceMode);
  }

  async getBatchAttendanceTrends(
    batchId: number,
    query: z.infer<typeof attendanceTrendsQuerySchema>,
    auth: AuthContext,
  ) {
    const batch = await this.assertBatchAccess(batchId, auth);
    const rows = await this.repo.getAttendanceRecords({
      batchId,
      subjectId: query.subjectId,
      academicYearId: query.academicYearId,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      todayKolkata: getKolkataDateString(),
      teacherIdScope: this.getTeacherScope(auth),
    });

    return this.formatAttendanceTrendsResponse(
      { batchId: batch.id, batchName: batch.name },
      rows,
      query.period,
      query.attendanceMode,
    );
  }

  private formatAttendanceTrendsResponse(
    scope: Record<string, unknown>,
    rows: AttendanceRecordRow[],
    period: AttendanceTrendPeriod,
    mode: 'lecture' | 'daily' | 'separate',
  ) {
    const lectureRows = rows.filter((r) => r.session_mode === 'lecture');
    const dailyRows = rows.filter((r) => r.session_mode === 'daily');

    return {
      ...scope,
      period,
      attendanceMode: mode,
      note: 'Lecture and standalone daily attendance sessions are calculated separately to avoid double-counting. Approved leave is excluded from the denominator; late counts as attended.',
      ...(mode === 'daily'
        ? {}
        : {
            lecture: {
              summary: summarizeAttendance(lectureRows),
              trends: buildAttendanceTrends(lectureRows, period),
            },
          }),
      ...(mode === 'lecture'
        ? {}
        : {
            daily: {
              summary: summarizeAttendance(dailyRows),
              trends: buildAttendanceTrends(dailyRows, period),
            },
          }),
    };
  }

  // -------------------------------------------------------------------------
  // 10.5 Score Analysis
  // -------------------------------------------------------------------------

  async getStudentScoreAnalysis(
    studentId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    await this.assertStudentAccess(studentId, auth);
    await this.assertEnrollmentBelongsToStudent(query.enrollmentId, studentId);

    const [rows, rules] = await Promise.all([
      this.repo.getPublishedExamResults({
        studentId,
        enrollmentId: query.enrollmentId,
        batchId: query.batchId,
        subjectId: query.subjectId,
        examId: query.examId,
        examTypeId: query.examTypeId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso: nowUtcIso(),
        teacherIdScope: this.getTeacherScope(auth),
      }),
      this.repo.getGradingRules(),
    ]);

    return {
      studentId,
      ...computeScoreAnalysis(rows, rules),
    };
  }

  async getBatchScoreAnalysis(
    batchId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    const batch = await this.assertBatchAccess(batchId, auth);
    const [rows, rules] = await Promise.all([
      this.repo.getPublishedExamResults({
        batchId,
        subjectId: query.subjectId,
        examId: query.examId,
        examTypeId: query.examTypeId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso: nowUtcIso(),
        teacherIdScope: this.getTeacherScope(auth),
      }),
      this.repo.getGradingRules(),
    ]);

    return {
      batchId: batch.id,
      batchName: batch.name,
      ...computeScoreAnalysis(rows, rules),
    };
  }

  // -------------------------------------------------------------------------
  // 10.6 Performance History (Chart-Ready Chronological Timeline)
  // -------------------------------------------------------------------------

  async getStudentHistory(
    studentId: number,
    query: z.infer<typeof historyQuerySchema>,
    auth: AuthContext,
  ) {
    await this.assertStudentAccess(studentId, auth);
    await this.assertEnrollmentBelongsToStudent(query.enrollmentId, studentId);

    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    const [examRows, attendanceRows, homeworkRows] = await Promise.all([
      query.entryType === 'all' || query.entryType === 'examination'
        ? this.repo.getPublishedExamResults({
            studentId,
            enrollmentId: query.enrollmentId,
            batchId: query.batchId,
            subjectId: query.subjectId,
            examId: query.examId,
            examTypeId: query.examTypeId,
            academicYearId: query.academicYearId,
            dateFrom: query.dateFrom,
            dateTo: query.dateTo,
            nowIso,
            teacherIdScope: teacherScope,
          })
        : Promise.resolve([]),
      query.entryType === 'all' || query.entryType === 'attendance'
        ? this.repo.getAttendanceRecords({
            studentId,
            enrollmentId: query.enrollmentId,
            batchId: query.batchId,
            subjectId: query.subjectId,
            academicYearId: query.academicYearId,
            dateFrom: query.dateFrom,
            dateTo: query.dateTo,
            todayKolkata,
            teacherIdScope: teacherScope,
          })
        : Promise.resolve([]),
      query.entryType === 'all' || query.entryType === 'homework'
        ? this.repo.getHomeworkSummaries({
            studentId,
            enrollmentId: query.enrollmentId,
            batchId: query.batchId,
            subjectId: query.subjectId,
            academicYearId: query.academicYearId,
            nowIso,
            teacherIdScope: teacherScope,
          })
        : Promise.resolve([]),
    ]);

    const points: HistoryPoint[] = [];

    for (const r of examRows) {
      const c = classifyExamResult(r);
      const d = isoToKolkataDateString(r.starts_at);
      points.push({
        entryType: 'examination',
        date: d,
        periodKey: getPeriodBucket(d, query.period).key,
        academicYearId: r.academic_year_id,
        examId: r.exam_id,
        examTitle: r.exam_title,
        subjectId: r.subject_id,
        subjectName: r.subject_name,
        obtainedMarks: r.marks,
        maxMarks: r.max_marks,
        percentage: round2(c.percent),
        attendance: null,
        status: c.kind === 'scored' ? (c.passed ? 'pass' : 'fail') : c.kind,
      });
    }

    // Group lecture attendance by period bucket to keep chart points readable
    const lectureTrends = buildAttendanceTrends(
      attendanceRows.filter((r) => r.session_mode === 'lecture'),
      query.period,
    );
    for (const t of lectureTrends) {
      points.push({
        entryType: 'attendance',
        date: t.periodStart,
        periodKey: t.periodKey,
        academicYearId: query.academicYearId ?? null,
        examId: null,
        examTitle: null,
        subjectId: query.subjectId ?? null,
        subjectName: null,
        obtainedMarks: null,
        maxMarks: null,
        percentage: t.attendancePercent,
        attendance: {
          eligibleSessions: t.eligibleSessions,
          recordedSessions: t.recordedSessions,
          present: t.present,
          absent: t.absent,
          late: t.late,
          approvedLeave: t.approvedLeave,
          attended: t.attended,
          attendancePercent: t.attendancePercent,
        },
        status: 'lecture',
      });
    }

    if (homeworkRows.length > 0) {
      const hw = summarizeHomework(homeworkRows);
      points.push({
        entryType: 'homework',
        date: todayKolkata,
        periodKey: getPeriodBucket(todayKolkata, query.period).key,
        academicYearId: query.academicYearId ?? null,
        examId: null,
        examTitle: null,
        subjectId: query.subjectId ?? null,
        subjectName: null,
        obtainedMarks: hw.submitted,
        maxMarks: hw.assigned,
        percentage: hw.completionPercent,
        attendance: null,
        status: 'summary',
      });
    }

    points.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return query.sortOrder === 'asc' ? cmp : -cmp;
      return a.entryType.localeCompare(b.entryType);
    });

    return paginate(points, query.page, query.limit);
  }

  // -------------------------------------------------------------------------
  // 10.7 Batch-wise Performance
  // -------------------------------------------------------------------------

  async listBatches(query: z.infer<typeof listBatchesPerformanceQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const batches = await this.repo.listAuthorizedBatches(
      { academicYearId: query.academicYearId, search: query.search },
      auth,
    );

    if (batches.length === 0) {
      return paginate<BatchPerformanceListItem>([], query.page, query.limit);
    }

    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    const [enrollments, examRows, attendanceRows] = await Promise.all([
      this.repo.listAuthorizedEnrollments({ academicYearId: query.academicYearId }, auth),
      this.repo.getPublishedExamResults({
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getAttendanceRecords({
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        todayKolkata,
        teacherIdScope: teacherScope,
      }),
    ]);

    const studentsByBatch = new Map<number, Set<number>>();
    for (const e of enrollments) {
      if (e.enrollment_status !== 'active') continue;
      const set = studentsByBatch.get(e.batch_id) ?? new Set<number>();
      set.add(e.student_id);
      studentsByBatch.set(e.batch_id, set);
    }

    const examsByBatch = new Map<number, PublishedExamResultRow[]>();
    for (const r of examRows) {
      const list = examsByBatch.get(r.batch_id) ?? [];
      list.push(r);
      examsByBatch.set(r.batch_id, list);
    }

    const attByBatch = new Map<number, AttendanceRecordRow[]>();
    for (const r of attendanceRows) {
      const list = attByBatch.get(r.batch_id) ?? [];
      list.push(r);
      attByBatch.set(r.batch_id, list);
    }

    const items: BatchPerformanceListItem[] = batches.map((b) => {
      const eligible = studentsByBatch.get(b.id) ?? new Set<number>();
      const bExamRows = examsByBatch.get(b.id) ?? [];
      const bAttRows = attByBatch.get(b.id) ?? [];

      const withResults = new Set(
        bExamRows.filter((r) => classifyExamResult(r).kind === 'scored').map((r) => r.student_id),
      );
      const analysis = computeScoreAnalysis(bExamRows, []);
      const lecAtt = summarizeAttendance(bAttRows.filter((r) => r.session_mode === 'lecture'));
      const dailyAtt = summarizeAttendance(bAttRows.filter((r) => r.session_mode === 'daily'));

      return {
        batchId: b.id,
        batchName: b.name,
        academicYearId: b.academic_year_id,
        academicYearName: b.academic_year_name,
        courseName: b.course_name,
        status: b.status,
        eligibleStudents: eligible.size,
        studentsWithResults: withResults.size,
        studentsWithoutResults: Math.max(0, eligible.size - withResults.size),
        batchExamAveragePercent: analysis.arithmeticMeanPercent,
        batchWeightedPercent: analysis.weightedOverallPercent,
        passPercent: analysis.passPercent,
        lectureAttendancePercent: lecAtt.attendancePercent,
        dailyAttendancePercent: dailyAtt.attendancePercent,
      };
    });

    items.sort((a, b) => {
      let cmp = 0;
      if (query.sortBy === 'name') {
        cmp = query.sortOrder === 'asc'
          ? a.batchName.localeCompare(b.batchName)
          : b.batchName.localeCompare(a.batchName);
      } else if (query.sortBy === 'studentCount') {
        cmp = query.sortOrder === 'asc'
          ? a.eligibleStudents - b.eligibleStudents
          : b.eligibleStudents - a.eligibleStudents;
      } else if (query.sortBy === 'examPercent') {
        cmp = compareNullableNumbers(a.batchWeightedPercent, b.batchWeightedPercent, query.sortOrder);
      } else if (query.sortBy === 'attendancePercent') {
        cmp = compareNullableNumbers(a.lectureAttendancePercent, b.lectureAttendancePercent, query.sortOrder);
      } else if (query.sortBy === 'passPercent') {
        cmp = compareNullableNumbers(a.passPercent, b.passPercent, query.sortOrder);
      }
      return cmp !== 0 ? cmp : a.batchId - b.batchId;
    });

    return paginate(items, query.page, query.limit);
  }

  async getBatchOverview(
    batchId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    const batch = await this.assertBatchAccess(batchId, auth);
    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    const [enrollments, examRows, attendanceRows, homeworkRows, gradingRules] = await Promise.all([
      this.repo.listAuthorizedEnrollments({ batchId, academicYearId: query.academicYearId }, auth),
      this.repo.getPublishedExamResults({
        batchId,
        subjectId: query.subjectId,
        examId: query.examId,
        examTypeId: query.examTypeId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getAttendanceRecords({
        batchId,
        subjectId: query.subjectId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        todayKolkata,
        teacherIdScope: teacherScope,
      }),
      this.repo.getHomeworkSummaries({
        batchId,
        subjectId: query.subjectId,
        academicYearId: query.academicYearId,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getGradingRules(),
    ]);

    const activeStudents = new Set(
      enrollments.filter((e) => e.enrollment_status === 'active').map((e) => e.student_id),
    );
    const studentsWithResults = new Set(
      examRows.filter((r) => classifyExamResult(r).kind === 'scored').map((r) => r.student_id),
    );

    const scoreAnalysis = computeScoreAnalysis(examRows, gradingRules);
    const lectureRecords = attendanceRows.filter((r) => r.session_mode === 'lecture');
    const dailyRecords = attendanceRows.filter((r) => r.session_mode === 'daily');
    const subjects = this.buildSubjectSummaries(examRows, lectureRecords);
    const examinations = summarizeByExam(examRows, gradingRules);

    return {
      batch: {
        batchId: batch.id,
        batchName: batch.name,
        academicYearId: batch.academic_year_id,
        academicYearName: batch.academic_year_name,
        courseName: batch.course_name,
        capacity: batch.capacity,
        status: batch.status,
      },
      studentCounts: {
        eligible: activeStudents.size,
        withResults: studentsWithResults.size,
        withoutResults: Math.max(0, activeStudents.size - studentsWithResults.size),
      },
      attendance: {
        lecture: summarizeAttendance(lectureRecords),
        daily: summarizeAttendance(dailyRecords),
      },
      homework: summarizeHomework(homeworkRows),
      scores: scoreAnalysis,
      subjects,
      examinations,
    };
  }

  private async computeBatchStudentRows(
    batchId: number,
    filters: {
      subjectId?: number;
      examId?: number;
      examTypeId?: number;
      academicYearId?: number;
      dateFrom?: string;
      dateTo?: string;
      search?: string;
    },
    auth: AuthContext,
  ): Promise<BatchStudentPerformanceRow[]> {
    const nowIso = nowUtcIso();
    const todayKolkata = getKolkataDateString();
    const teacherScope = this.getTeacherScope(auth);

    const [enrollments, examRows, attendanceRows, homeworkRows] = await Promise.all([
      this.repo.listAuthorizedEnrollments(
        { batchId, academicYearId: filters.academicYearId, search: filters.search },
        auth,
      ),
      this.repo.getPublishedExamResults({
        batchId,
        subjectId: filters.subjectId,
        examId: filters.examId,
        examTypeId: filters.examTypeId,
        academicYearId: filters.academicYearId,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        nowIso,
        teacherIdScope: teacherScope,
      }),
      this.repo.getAttendanceRecords({
        batchId,
        subjectId: filters.subjectId,
        academicYearId: filters.academicYearId,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        todayKolkata,
        teacherIdScope: teacherScope,
      }),
      this.repo.getHomeworkSummaries({
        batchId,
        subjectId: filters.subjectId,
        academicYearId: filters.academicYearId,
        nowIso,
        teacherIdScope: teacherScope,
      }),
    ]);

    const examsByEnr = new Map<number, PublishedExamResultRow[]>();
    for (const r of examRows) {
      const list = examsByEnr.get(r.enrollment_id) ?? [];
      list.push(r);
      examsByEnr.set(r.enrollment_id, list);
    }

    const lecByEnr = new Map<number, AttendanceRecordRow[]>();
    const dailyByEnr = new Map<number, AttendanceRecordRow[]>();
    for (const r of attendanceRows) {
      const target = r.session_mode === 'daily' ? dailyByEnr : lecByEnr;
      const list = target.get(r.enrollment_id) ?? [];
      list.push(r);
      target.set(r.enrollment_id, list);
    }

    const hwByEnr = new Map<number, HomeworkSummaryRow>();
    for (const r of homeworkRows) hwByEnr.set(r.enrollment_id, r);

    const rows: BatchStudentPerformanceRow[] = enrollments.map((e) => {
      const eRows = examsByEnr.get(e.enrollment_id) ?? [];
      let scoredSubjects = 0;
      let absentSubjects = 0;
      let exemptedSubjects = 0;
      let rawObt = 0;
      let rawMax = 0;
      let weightedObt = 0;
      let weightedMax = 0;
      let passCount = 0;
      let failCount = 0;
      const percents: number[] = [];

      for (const r of eRows) {
        const c = classifyExamResult(r);
        if (c.kind === 'exempted') {
          exemptedSubjects += 1;
        } else if (c.kind === 'absent') {
          absentSubjects += 1;
          failCount += 1;
        } else if (c.kind === 'scored' && c.percent !== null && r.marks !== null) {
          scoredSubjects += 1;
          rawObt += r.marks;
          rawMax += r.max_marks;
          weightedObt += r.marks * r.weightage;
          weightedMax += r.max_marks * r.weightage;
          percents.push(c.percent);
          if (c.passed) passCount += 1;
          else failCount += 1;
        }
      }

      const hw = hwByEnr.get(e.enrollment_id);
      return {
        rank: null,
        studentId: e.student_id,
        enrollmentId: e.enrollment_id,
        studentName: e.student_name,
        admissionNumber: e.admission_number,
        scoredSubjects,
        absentSubjects,
        exemptedSubjects,
        totalMarksObtained: round2(rawObt) ?? 0,
        totalMaxMarks: rawMax,
        weightedPercent: weightedMax > 0 ? round2((weightedObt / weightedMax) * 100) : null,
        arithmeticMeanPercent: computeMean(percents),
        passCount,
        failCount,
        lectureAttendancePercent: summarizeAttendance(lecByEnr.get(e.enrollment_id) ?? []).attendancePercent,
        dailyAttendancePercent: summarizeAttendance(dailyByEnr.get(e.enrollment_id) ?? []).attendancePercent,
        homeworkCompletionPercent: summarizeHomework(hw ? [hw] : []).completionPercent,
      };
    });

    // Competition ranking (1, 2, 2, 4) based strictly on weightedPercent among students with results
    const rankable = rows
      .filter((r) => r.weightedPercent !== null)
      .sort((a, b) => b.weightedPercent! - a.weightedPercent!);

    let prevPct: number | null = null;
    let currentRank = 0;
    rankable.forEach((r, idx) => {
      if (prevPct === null || r.weightedPercent! < prevPct) {
        currentRank = idx + 1;
        prevPct = r.weightedPercent!;
      }
      r.rank = currentRank;
    });

    return rows;
  }

  async getBatchStudents(
    batchId: number,
    query: z.infer<typeof batchStudentsQuerySchema>,
    auth: AuthContext,
  ) {
    await this.assertBatchAccess(batchId, auth);
    const rows = await this.computeBatchStudentRows(batchId, query, auth);

    rows.sort((a, b) => {
      let cmp = 0;
      if (query.sortBy === 'rank') {
        cmp = compareNullableNumbers(a.rank, b.rank, query.sortOrder);
      } else if (query.sortBy === 'name') {
        cmp = query.sortOrder === 'asc'
          ? a.studentName.localeCompare(b.studentName)
          : b.studentName.localeCompare(a.studentName);
      } else if (query.sortBy === 'admissionNumber') {
        cmp = query.sortOrder === 'asc'
          ? a.admissionNumber.localeCompare(b.admissionNumber)
          : b.admissionNumber.localeCompare(a.admissionNumber);
      } else if (query.sortBy === 'weightedPercent') {
        cmp = compareNullableNumbers(a.weightedPercent, b.weightedPercent, query.sortOrder);
      } else if (query.sortBy === 'arithmeticMeanPercent') {
        cmp = compareNullableNumbers(a.arithmeticMeanPercent, b.arithmeticMeanPercent, query.sortOrder);
      } else if (query.sortBy === 'attendancePercent') {
        cmp = compareNullableNumbers(a.lectureAttendancePercent, b.lectureAttendancePercent, query.sortOrder);
      } else if (query.sortBy === 'homeworkRate') {
        cmp = compareNullableNumbers(a.homeworkCompletionPercent, b.homeworkCompletionPercent, query.sortOrder);
      }
      return cmp !== 0 ? cmp : a.studentId - b.studentId;
    });

    return paginate(rows, query.page, query.limit);
  }

  async getBatchSubjects(
    batchId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    const batch = await this.assertBatchAccess(batchId, auth);
    const [examRows, attendanceRows] = await Promise.all([
      this.repo.getPublishedExamResults({
        batchId,
        subjectId: query.subjectId,
        examId: query.examId,
        examTypeId: query.examTypeId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        nowIso: nowUtcIso(),
        teacherIdScope: this.getTeacherScope(auth),
      }),
      this.repo.getAttendanceRecords({
        batchId,
        subjectId: query.subjectId,
        academicYearId: query.academicYearId,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        todayKolkata: getKolkataDateString(),
        teacherIdScope: this.getTeacherScope(auth),
      }),
    ]);

    return {
      batchId: batch.id,
      batchName: batch.name,
      subjects: this.buildSubjectSummaries(
        examRows,
        attendanceRows.filter((r) => r.session_mode === 'lecture'),
      ),
    };
  }

  // -------------------------------------------------------------------------
  // 10.8 Progress Reports (Structured JSON; Read-Only)
  // -------------------------------------------------------------------------

  async getStudentProgressReport(
    studentId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    const overview = await this.getStudentOverview(studentId, query, auth);
    const enrollmentId = overview.student?.enrollmentId;
    const remarks =
      enrollmentId !== undefined ? await this.repo.getTeacherRemarks([enrollmentId]) : [];

    // Note: Internal performance_flags and student_interventions are intentionally
    // omitted from student progress reports to avoid exposing staff-only records.
    return {
      reportType: 'student_progress_report',
      generatedAt: nowUtcIso(),
      academicPeriod: {
        dateFrom: query.dateFrom ?? null,
        dateTo: query.dateTo ?? null,
        academicYearId: query.academicYearId ?? overview.student?.academicYearId ?? null,
        academicYearName: overview.student?.academicYearName ?? null,
      },
      student: overview.student,
      attendanceSummary: overview.attendance,
      examinationSummary: overview.examinations,
      subjectWisePerformance: overview.subjects,
      homeworkCompletion: overview.homework,
      goals: overview.activeGoals,
      teacherRemarks: remarks.map((r) => ({
        id: r.id,
        teacherName: r.teacher_name,
        remark: r.remark,
        createdAt: r.created_at,
      })),
      // Only expose staff threshold indicators to ADMIN/TEACHER
      ...(auth.role === 'STUDENT' ? {} : { thresholdIndicators: overview.thresholdIndicators }),
      gradingConfig: overview.gradingConfig,
    };
  }

  async getBatchProgressReport(
    batchId: number,
    query: z.infer<typeof performanceFilterQuerySchema>,
    auth: AuthContext,
  ) {
    const [overview, students] = await Promise.all([
      this.getBatchOverview(batchId, query, auth),
      this.computeBatchStudentRows(batchId, query, auth),
    ]);

    students.sort((a, b) => compareNullableNumbers(a.rank, b.rank, 'asc') || a.studentId - b.studentId);

    return {
      reportType: 'batch_progress_report',
      generatedAt: nowUtcIso(),
      academicPeriod: {
        dateFrom: query.dateFrom ?? null,
        dateTo: query.dateTo ?? null,
        academicYearId: query.academicYearId ?? overview.batch.academicYearId,
        academicYearName: overview.batch.academicYearName,
      },
      batch: overview.batch,
      studentCounts: overview.studentCounts,
      attendanceSummary: overview.attendance,
      homeworkSummary: overview.homework,
      scoreAnalysis: overview.scores,
      subjectWisePerformance: overview.subjects,
      examinations: overview.examinations,
      studentSummaries: students,
    };
  }
}
