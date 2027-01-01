export type ExportFormat = 'pdf' | 'xlsx';

export type DatePreset =
  | 'today'
  | 'yesterday'
  | 'current_week'
  | 'previous_week'
  | 'current_month'
  | 'previous_month'
  | 'current_academic_year'
  | 'custom';

export type ReportKey =
  | 'fee-collection'
  | 'fee-outstanding'
  | 'attendance'
  | 'attendance-shortage'
  | 'attendance-late'
  | 'examination'
  | 'academic'
  | 'homework'
  | 'syllabus'
  | 'student'
  | 'batch'
  | 'teacher';

export interface ReportsMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface ReportsEnvelope<T> {
  data: T;
  meta: ReportsMeta;
}

export interface ReportFilterParams {
  datePreset?: DatePreset;
  dateFrom?: string;
  dateTo?: string;
  batchId?: number;
  courseId?: number;
  academicYearId?: number;
  search?: string;
  page?: number;
  limit?: number;
}

export interface FeeCollectionSummary {
  confirmedPaymentsCount: number;
  pendingPaymentsExcludedCount: number;
  failedPaymentsExcludedCount: number;
  confirmedRefundsCount: number;
  grossCollectionPaise: number;
  refundPaise: number;
  netCollectionPaise: number;
}

export interface FeeCollectionItem {
  paymentId: number;
  receiptNumber: string | null;
  paymentDate: string;
  method: string;
  status: string;
  studentName: string;
  admissionNumber: string;
  batchName: string;
  amountPaise: number;
  refundPaise: number;
  netPaise: number;
}

export interface FeeOutstandingAgingBucket {
  key: string;
  label: string;
  amountPaise: number;
}

export interface FeeOutstandingSummary {
  totalPayablePaise: number;
  totalPaidPaise: number;
  totalOutstandingPaise: number;
  totalOverduePaise: number;
  totalUpcomingPaise: number;
  studentsWithOutstanding: number;
}

export interface AttendanceBucketSummary {
  eligibleSessions: number;
  recordedSessions: number;
  present: number;
  absent: number;
  late: number;
  approvedLeave: number;
  attended: number;
  attendancePercent: number | null;
}

export interface AttendanceReportSummary {
  thresholdPercent: number;
  lecture: AttendanceBucketSummary;
  daily: AttendanceBucketSummary;
}

export interface AttendanceShortageItem {
  enrollmentId: number;
  studentId: number;
  studentName: string;
  admissionNumber: string;
  batchName: string;
  recordedSessions: number;
  eligibleSessions: number;
  attended: number;
  attendancePercent: number | null;
}

export interface ExamReportItem {
  examId: number;
  examTitle: string;
  examTypeName: string;
  batchName: string;
  examDate: string;
  totalCandidates: number;
  scored: number;
  passed: number;
  failed: number;
  absent: number;
  weightedPercent: number | null;
}

export interface SyllabusReportItem {
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  totalChapters: number;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  pendingTopics: number;
  completionPercent: number | null;
}

export interface HomeworkReportItem {
  enrollmentId: number;
  studentId: number;
  studentName: string;
  admissionNumber: string;
  batchName: string;
  assigned: number;
  submitted: number;
  pending: number;
  submittedLate: number;
  overdue: number;
  reviewed: number;
  completionPercent: number | null;
}

export interface StudentReportRow {
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  academic_year_name: string;
  course_name: string;
  enrollment_status: string;
}

export interface BatchReportRow {
  batchId: number;
  batchName: string;
  courseName: string;
  academicYearName: string;
  activeStudents: number;
  capacity: number;
  availableCapacity: number;
  status: string;
}

export interface TeacherReportRow {
  teacherId: number;
  teacherName: string;
  employeeCode: string | null;
  specialization: string | null;
  status: string;
  assignedBatches: number;
  assignedSubjects: number;
  lectures: {
    scheduled: number;
    completed: number;
    cancelled: number;
    upcoming: number;
  };
  attendanceSessionsSubmitted: number;
  homework: {
    assigned: number;
    reviewed: number;
    pendingEvaluations: number;
  };
  doubtsAnswered: number;
}

export interface SavedReportItem {
  id: number;
  owner_id: number;
  report_key: ReportKey;
  name: string;
  filters_json: string;
}

export interface ReportExportItem {
  id: number;
  owner_id: number;
  report_key: ReportKey;
  format: ExportFormat;
  status: 'pending' | 'ready' | 'failed';
  object_key: string | null;
  created_at: string;
}
