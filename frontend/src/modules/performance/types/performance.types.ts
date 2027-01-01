export type AttendanceTrendPeriod = 'daily' | 'weekly' | 'monthly';
export type AttendanceMode = 'lecture' | 'daily' | 'separate';
export type SortOrder = 'asc' | 'desc';

export interface PerformanceMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface PerformanceEnvelope<T> {
  data: T;
  meta: PerformanceMeta;
}

export interface GradingConfigStatus {
  isConsistent: boolean;
  warnings: string[];
}

export interface PerformanceFilterQuery {
  enrollmentId?: number;
  batchId?: number;
  subjectId?: number;
  examId?: number;
  examTypeId?: number;
  academicYearId?: number;
  dateFrom?: string;
  dateTo?: string;
}

export interface ListStudentsQuery extends PerformanceFilterQuery {
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'admissionNumber' | 'examPercent' | 'attendancePercent' | 'homeworkRate';
  sortOrder?: SortOrder;
}

export interface ListBatchesQuery {
  academicYearId?: number;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'studentCount' | 'examPercent' | 'attendancePercent' | 'passPercent';
  sortOrder?: SortOrder;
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
  trendDirection: 'improved' | 'declined' | 'unchanged' | 'incomparable';
  lectureAttendance: AttendanceBucketSummary | null;
  passCount: number;
  failCount: number;
  hasSufficientData: boolean;
}

export interface ExaminationOutcomeSummary {
  examId: number;
  examTitle: string;
  examTypeId: number;
  examTypeName: string;
  batchId: number;
  academicYearId: number;
  examDate: string;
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

export interface StudentOverviewResponse {
  student: {
    studentId: number;
    enrollmentId: number;
    studentName: string;
    admissionNumber: string;
    batchId: number;
    batchName: string;
    academicYearId: number;
    academicYearName: string;
    enrollmentStatus: string;
  } | null;
  examinations: {
    totalEligible: number;
    attempted: number;
    missed: number;
    exempted: number;
    totalMarksObtained: number;
    totalEligibleMaxMarks: number;
    overallWeightedPercent: number | null;
    overallArithmeticMeanPercent: number | null;
    highestExamPercent: number | null;
    lowestExamPercent: number | null;
    history: ExaminationOutcomeSummary[];
  };
  attendance: {
    lecture: AttendanceBucketSummary;
    daily: AttendanceBucketSummary;
  };
  homework: {
    assigned: number;
    submitted: number;
    submittedLate: number;
    overdue: number;
    reviewed: number;
    completionPercent: number | null;
  };
  subjects: SubjectPerformanceItem[];
  activeGoals: Array<{
    id: number;
    subject_id: number | null;
    subject_name?: string | null;
    target: string;
    due_date: string | null;
    status: string;
  }>;
  gradingConfig: GradingConfigStatus;
}

export interface StudentSubjectsResponse {
  subjects: SubjectPerformanceItem[];
  strongestSubject: SubjectPerformanceItem | null;
  weakestSubject: SubjectPerformanceItem | null;
}

export interface ComparisonItem {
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
  direction: 'improved' | 'declined' | 'unchanged' | 'incomparable';
  comparable: boolean;
  reason: string | null;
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
}

export interface AttendanceTrendsResponse {
  period: AttendanceTrendPeriod;
  attendanceMode: AttendanceMode;
  lecture?: {
    summary: AttendanceBucketSummary;
    trends: AttendanceTrendPoint[];
  };
  daily?: {
    summary: AttendanceBucketSummary;
    trends: AttendanceTrendPoint[];
  };
}

export interface ScoreAnalysisResponse {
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
  scoreRangeDistribution: Array<{
    label: string;
    minPercent: number;
    maxPercent: number;
    count: number;
  }>;
  gradingConfig: GradingConfigStatus;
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

export interface BatchOverviewResponse {
  batch: {
    batchId: number;
    batchName: string;
    academicYearId: number;
    academicYearName: string;
    courseName: string;
    capacity: number;
    status: string;
  };
  studentCounts: {
    eligible: number;
    withResults: number;
    withoutResults: number;
  };
  attendance: {
    lecture: AttendanceBucketSummary;
    daily: AttendanceBucketSummary;
  };
  scores: ScoreAnalysisResponse;
}

export interface BatchStudentRankItem {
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
