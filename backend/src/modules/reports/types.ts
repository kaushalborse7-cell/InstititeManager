// ---------------------------------------------------------------------------
// Module 12 — Reports & Analytics Domain & DTO Types
// ---------------------------------------------------------------------------

export type SortOrder = 'asc' | 'desc';
export type ExportFormat = 'pdf' | 'xlsx';
export type ExportStatus = 'pending' | 'ready' | 'failed';
export type AttendanceTrendPeriod = 'daily' | 'weekly' | 'monthly';
export type AttendanceMode = 'lecture' | 'daily' | 'separate';

export type DatePreset =
  | 'today'
  | 'yesterday'
  | 'current_week'
  | 'previous_week'
  | 'current_month'
  | 'previous_month'
  | 'current_academic_year'
  | 'custom';

export const ALLOWED_REPORT_KEYS = [
  'fee-collection',
  'fee-outstanding',
  'attendance',
  'attendance-shortage',
  'attendance-late',
  'examination',
  'academic',
  'homework',
  'syllabus',
  'student',
  'batch',
  'teacher',
] as const;

export type ReportKey = (typeof ALLOWED_REPORT_KEYS)[number];

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DateRange {
  dateFrom: string | null;
  dateTo: string | null;
  preset: DatePreset | null;
  timeZone: 'Asia/Kolkata';
}

// ---------------------------------------------------------------------------
// Shared Export Document Structures (PDF & Excel)
// ---------------------------------------------------------------------------

export interface ExportColumn {
  key: string;
  header: string;
  width?: number; // Excel character width & relative PDF column weight
  align?: 'left' | 'right' | 'center';
  kind?: 'text' | 'integer' | 'currency_paise' | 'percent' | 'date';
}

export interface ExportSummaryItem {
  label: string;
  value: string | number | null;
  kind?: 'text' | 'integer' | 'currency_paise' | 'percent';
}

export interface ExportSheetSpec {
  name: string;
  columns: ExportColumn[];
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
  totalsRow?: Record<string, string | number | null | undefined>;
}

export interface ReportExportDocument {
  reportKey: ReportKey;
  title: string;
  subtitle?: string;
  instituteName: string;
  academicYearLabel?: string | null;
  periodLabel: string;
  generatedAt: string; // ISO-8601 UTC (rendered with Asia/Kolkata label)
  orientation?: 'portrait' | 'landscape';
  filters: Record<string, string | number | boolean | null | undefined>;
  summary: ExportSummaryItem[];
  columns: ExportColumn[];
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
  totalsRow?: Record<string, string | number | null | undefined>;
  extraSheets?: ExportSheetSpec[];
}

// ---------------------------------------------------------------------------
// Raw Database Rows
// ---------------------------------------------------------------------------

export interface PaymentTransactionRow {
  payment_id: number;
  receipt_number: string | null;
  received_at: string;
  payment_date: string; // Asia/Kolkata YYYY-MM-DD
  method: string;
  status: string;
  amount_paise: number;
  allocated_paise: number;
  refunded_paise: number;
  student_fee_plan_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  course_id: number;
  course_name: string;
  academic_year_id: number;
  academic_year_name: string;
}

export interface RefundEventRow {
  refund_id: number;
  payment_id: number;
  allocation_id: number;
  amount_paise: number;
  refunded_at: string;
  refund_date: string; // Asia/Kolkata YYYY-MM-DD
  method: string;
  reason: string;
  batch_id: number;
  batch_name: string;
  course_id: number;
  course_name: string;
  student_id: number;
}

export interface InstallmentBalanceRow {
  installment_id: number;
  student_fee_plan_id: number;
  fee_plan_name: string;
  sequence: number;
  due_date: string;
  amount_paise: number;
  paid_paise: number;
  outstanding_paise: number;
  base_paise: number;
  concession_paise: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  course_id: number;
  course_name: string;
  academic_year_id: number;
  academic_year_name: string;
}

export interface AttendanceReportRow {
  record_id: number;
  session_id: number;
  session_mode: 'lecture' | 'daily';
  session_date: string;
  batch_id: number;
  batch_name: string;
  academic_year_id: number;
  subject_id: number | null;
  subject_name: string | null;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  status: 'present' | 'absent' | 'late' | 'leave';
  arrival_at: string | null;
  remarks: string | null;
}

export interface ExamReportRow {
  mark_id: number | null;
  exam_id: number;
  exam_title: string;
  exam_type_id: number;
  exam_type_name: string;
  exam_status: string;
  exam_subject_id: number;
  starts_at: string;
  max_marks: number;
  pass_marks: number;
  weightage: number;
  batch_id: number;
  batch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  candidate_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  eligibility_status: string;
  mark_status: 'scored' | 'absent' | 'pending' | null;
  marks: number | null;
  is_exempted: number;
}

export interface HomeworkReportRow {
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  academic_year_id: number;
  assigned: number;
  submitted: number;
  submitted_late: number;
  overdue: number;
  reviewed: number;
}

export interface SyllabusProgressRow {
  subject_id: number;
  subject_name: string;
  subject_code: string;
  total_chapters: number;
  total_topics: number;
  completed_topics: number;
  in_progress_topics: number;
  pending_topics: number;
}

export interface SavedReportRow {
  id: number;
  owner_id: number;
  report_key: string;
  name: string;
  filters_json: string;
}

export interface ReportExportRow {
  id: number;
  owner_id: number;
  report_key: string;
  format: ExportFormat;
  status: ExportStatus;
  object_key: string | null;
  created_at: string;
}

export interface TeacherReportRow {
  teacher_id: number;
  user_id: number;
  teacher_name: string;
  employee_code: string | null;
  specialization: string | null;
  status: string;
}

export interface GradingRuleRow {
  id: number;
  grade: string;
  min_percent: number;
  max_percent: number;
  is_passing: number;
}
