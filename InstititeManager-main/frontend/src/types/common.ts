/**
 * Canonical shared identifiers aligned with Root README.md Section 17.
 */
export interface SharedEntityIds {
  instituteId: string;
  academicYearId: string;
  studentId: string;
  staffId: string;
  teacherId: string;
  batchId: string;
  subjectId: string;
  classroomId: string;
  lectureId: string;
  examinationId: string;
  paymentId: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: PaginationMeta;
}

export interface ApiErrorResponse {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface BaseFilterParams {
  search?: string;
  status?: string;
  batchId?: string;
  academicYearId?: string;
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple';

export interface BatchAttendanceDatum {
  batchId: string;
  batchName: string;
  percentage: number;
}

export interface AttendanceMixDatum {
  present: number;
  absent: number;
  late: number;
  total: number;
}

export interface FeeCollectionSummaryDatum {
  periodLabel: string;
  collectedAmount: number;
  pendingAmount: number;
  targetAmount: number;
}

export interface ActivityItemDatum {
  id: string;
  title: string;
  actor: string;
  module: string;
  timestamp: string;
  tone?: StatusTone;
}

export interface ScheduleItemDatum {
  id: string;
  subject: string;
  batchName?: string;
  teacherName?: string;
  roomNumber?: string;
  startTime: string;
  endTime: string;
  status?: StatusTone;
}

export interface NotificationItemDatum {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  isRead: boolean;
}
