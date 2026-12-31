// ---------------------------------------------------------------------------
// Module 10 — Performance Analysis Domain & DTO Types
// ---------------------------------------------------------------------------

export type AttendanceTrendPeriod = 'daily' | 'weekly' | 'monthly';
export type AttendanceMode = 'lecture' | 'daily' | 'separate';
export type ComparisonDirection = 'improved' | 'declined' | 'unchanged' | 'incomparable';
export type SortOrder = 'asc' | 'desc';

export type StudentListSortBy =
  | 'name'
  | 'admissionNumber'
  | 'examPercent'
  | 'attendancePercent'
  | 'homeworkRate';

export type BatchListSortBy =
  | 'name'
  | 'studentCount'
  | 'examPercent'
  | 'attendancePercent'
  | 'passPercent';

export type BatchStudentSortBy =
  | 'rank'
  | 'name'
  | 'admissionNumber'
  | 'weightedPercent'
  | 'arithmeticMeanPercent'
  | 'attendancePercent'
  | 'homeworkRate';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface GradingConfigStatus {
  isConsistent: boolean;
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Raw Database Row Types (Parameterised D1 Queries)
// ---------------------------------------------------------------------------

export interface StudentEnrollmentRow {
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  student_status: string;
  batch_id: number;
  batch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  start_date: string;
  end_date: string | null;
  enrollment_status: string;
}

export interface BatchInfoRow {
  id: number;
  name: string;
  academic_year_id: number;
  academic_year_name: string;
  course_id: number;
  course_name: string;
  capacity: number;
  status: string;
}

export interface PublishedExamResultRow {
  mark_id: number | null;
  exam_id: number;
  exam_title: string;
  exam_type_id: number;
  exam_type_name: string;
  exam_status: string;
  rounding_mode: 'nearest' | 'floor' | 'ceil';
  exam_subject_id: number;
  batch_id: number;
  batch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  batch_subject_id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  starts_at: string;
  max_marks: number;
  pass_marks: number;
  weightage: number;
  candidate_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  eligibility_status: string;
  mark_status: 'scored' | 'absent' | 'pending' | null;
  marks: number | null;
  theory_marks: number | null;
  practical_marks: number | null;
  internal_marks: number | null;
  is_exempted: number;
  is_retest: number;
  release_at: string;
  publication_version: number;
}

export interface AttendanceRecordRow {
  session_id: number;
  session_mode: 'lecture' | 'daily';
  session_date: string; // YYYY-MM-DD (Asia/Kolkata date derived or stored)
  batch_id: number;
  subject_id: number | null;
  subject_name: string | null;
  enrollment_id: number;
  student_id: number;
  status: 'present' | 'absent' | 'late' | 'leave';
}

export interface HomeworkSummaryRow {
  enrollment_id: number;
  student_id: number;
  batch_id: number;
  assigned: number;
  submitted: number;
  submitted_late: number;
  overdue: number;
  reviewed: number;
}

export interface GradingRuleRow {
  id: number;
  grade: string;
  min_percent: number;
  max_percent: number;
  description: string | null;
  is_passing: number;
}

export interface PerformanceRuleRow {
  id: number;
  code: string;
  threshold: number;
  enabled: number;
}

export interface StudentGoalRow {
  id: number;
  enrollment_id: number;
  subject_id: number | null;
  subject_name: string | null;
  target: string;
  due_date: string | null;
  status: string;
}

export interface TeacherRemarkRow {
  id: number;
  enrollment_id: number;
  teacher_id: number;
  teacher_name: string;
  remark: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Computed Analytics & Response DTOs
// ---------------------------------------------------------------------------

export interface AttendanceBucketSummary {
  eligibleSessions: number;
  recordedSessions: number;
  present: number;
  absent: number;
  late: number;
  approvedLeave: number;
  attended: number; // present + late
  attendancePercent: number | null;
}

export interface AttendanceTrendPoint {
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  recordedSessions: number;
  eligibleSessions: number;
  present: number;
  absent: number;
  late: number;
  approvedLeave: number;
  attended: number;
  attendancePercent: number | null;
  previousPeriodPercent: number | null;
  percentagePointChange: number | null;
}

export interface HomeworkMetrics {
  assigned: number;
  submitted: number;
  submittedLate: number;
  overdue: number;
  reviewed: number;
  completionPercent: number | null;
}

export interface ExaminationOutcomeSummary {
  examId: number;
  examTitle: string;
  examTypeId: number;
  examTypeName: string;
  batchId: number;
  academicYearId: number;
  examDate: string; // YYYY-MM-DD (Asia/Kolkata)
  subjectsTotal: number;
  subjectsScored: number;
  subjectsAbsent: number;
  subjectsExempted: number;
  subjectsPending: number;
  totalMarksObtained: number;
  totalMaxMarks: number;
  weightedPercent: number | null;
  arithmeticMeanPercent: number | null;
  outcome: 'pass' | 'fail' | 'exempted' | 'pending';
  grade: string | null;
}

export interface SubjectPerformanceItem {
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  totalExaminations: number;
  attemptedExaminations: number;
  missedExaminations: number;
  exemptedExaminations: number;
  pendingExaminations: number;
  marksObtained: number;
  maxEligibleMarks: number;
  weightedPercent: number | null;
  arithmeticMeanPercent: number | null;
  highestPercent: number | null;
  lowestPercent: number | null;
  latestPercent: number | null;
  previousPercent: number | null;
  percentagePointChange: number | null;
  trendDirection: ComparisonDirection;
  lectureAttendance: AttendanceBucketSummary | null;
  passCount: number;
  failCount: number;
  hasSufficientData: boolean;
}

export interface ExamComparisonItem {
  previousExam: {
    examId: number;
    title: string;
    date: string;
    marksObtained: number;
    maxMarks: number;
    percentage: number | null;
  } | null;
  currentExam: {
    examId: number;
    title: string;
    date: string;
    marksObtained: number;
    maxMarks: number;
    percentage: number | null;
  } | null;
  percentagePointChange: number | null;
  direction: ComparisonDirection;
  comparable: boolean;
  reason: string | null;
  subjectBreakdown: Array<{
    subjectId: number;
    subjectName: string;
    previousMarks: number | null;
    previousMaxMarks: number | null;
    previousPercent: number | null;
    currentMarks: number | null;
    currentMaxMarks: number | null;
    currentPercent: number | null;
    percentagePointChange: number | null;
    direction: ComparisonDirection;
  }>;
}

export interface DistributionBucket {
  label: string;
  minPercent: number;
  maxPercent: number;
  count: number;
}

export interface ScoreAnalysisSummary {
  totalExaminationSubjects: number;
  scoredCount: number;
  absentCount: number;
  exemptedCount: number;
  pendingCount: number;
  weightedOverallPercent: number | null;
  arithmeticMeanPercent: number | null;
  medianPercent: number | null;
  highestPercent: number | null;
  lowestPercent: number | null;
  passCount: number;
  failCount: number;
  passPercent: number | null;
  gradeDistribution: Array<{ grade: string; count: number; isPassing: boolean }>;
  scoreRangeDistribution: DistributionBucket[];
  subjectDistribution: Array<{
    subjectId: number;
    subjectName: string;
    subjectCode: string;
    scoredCount: number;
    weightedPercent: number | null;
    arithmeticMeanPercent: number | null;
    passCount: number;
    failCount: number;
  }>;
  gradingConfig: GradingConfigStatus;
}

export interface HistoryPoint {
  entryType: 'examination' | 'attendance' | 'homework';
  date: string;
  periodKey: string;
  academicYearId: number | null;
  examId: number | null;
  examTitle: string | null;
  subjectId: number | null;
  subjectName: string | null;
  obtainedMarks: number | null;
  maxMarks: number | null;
  percentage: number | null;
  attendance: AttendanceBucketSummary | null;
  status: string;
}

export interface PerformanceThresholdIndicator {
  code: string;
  threshold: number;
  observedValue: number | null;
  status: 'ok' | 'below_threshold' | 'unavailable';
}

export interface StudentPerformanceListItem {
  studentId: number;
  enrollmentId: number;
  studentName: string;
  admissionNumber: string;
  batchId: number;
  batchName: string;
  academicYearId: number;
  academicYearName: string;
  enrollmentStatus: string;
  totalExams: number;
  scoredExams: number;
  examPercent: number | null;
  lectureAttendancePercent: number | null;
  dailyAttendancePercent: number | null;
  homeworkCompletionPercent: number | null;
}

export interface BatchPerformanceListItem {
  batchId: number;
  batchName: string;
  academicYearId: number;
  academicYearName: string;
  courseName: string;
  status: string;
  eligibleStudents: number;
  studentsWithResults: number;
  studentsWithoutResults: number;
  batchExamAveragePercent: number | null;
  batchWeightedPercent: number | null;
  passPercent: number | null;
  lectureAttendancePercent: number | null;
  dailyAttendancePercent: number | null;
}

export interface BatchStudentPerformanceRow {
  rank: number | null;
  studentId: number;
  enrollmentId: number;
  studentName: string;
  admissionNumber: string;
  scoredSubjects: number;
  absentSubjects: number;
  exemptedSubjects: number;
  totalMarksObtained: number;
  totalMaxMarks: number;
  weightedPercent: number | null;
  arithmeticMeanPercent: number | null;
  passCount: number;
  failCount: number;
  lectureAttendancePercent: number | null;
  dailyAttendancePercent: number | null;
  homeworkCompletionPercent: number | null;
}
