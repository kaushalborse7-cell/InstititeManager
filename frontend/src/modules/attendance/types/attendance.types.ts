export type AttendanceMarkStatus = 'present' | 'absent' | 'late' | 'leave' | 'excused';
export type SessionStatusFilter = 'draft' | 'submitted' | 'finalized' | 'cancelled';
export type SessionType = 'lecture' | 'daily';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';
export type LeaveDecision = 'approved' | 'rejected';
export type AlertStatusFilter =
  | 'pending'
  | 'cancelled'
  | 'processed'
  | 'failed'
  | 'suppressed'
  | 'sent'
  | 'delivered';
export type WorkingDay = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface BackendMeta {
  total?: number;
  limit?: number;
  offset?: number;
}

export interface BackendEnvelope<T> {
  data: T;
  meta: BackendMeta;
}

// 01. Health
export interface HealthStatus {
  status: string;
  service: string;
  environment: string;
  authRequired: boolean;
}

// 02. Sessions
export interface AttendanceSession {
  id: number;
  lecture_id: number | null;
  batch_id: number;
  batch_name: string;
  branch_id: number;
  attendance_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  subject_id: number | null;
  subject_name: string | null;
  subject_code: string | null;
  teacher_id: number | null;
  submitted_by: number;
  submitted_at: string;
  status: string;
  version: number;
  session_type: SessionType;
  is_finalized?: boolean;
  local_date?: string | null;
}

export interface ListSessionsQuery {
  date?: string;
  batchId?: number;
  subjectId?: number;
  status?: SessionStatusFilter;
  type?: SessionType;
  limit?: number;
  offset?: number;
}

// 03. Roster
export interface RosterStudent {
  enrollmentId: number;
  studentId: number;
  admissionNumber: string;
  studentName: string;
  recordId: number | null;
  status: string | null;
  arrivalAt: string | null;
  remarks: string | null;
  version: number | null;
  hasApprovedLeave: boolean;
  approvedLeaveId: number | null;
  approvedLeaveReason: string | null;
}

export interface SessionRosterResponse {
  session: AttendanceSession & {
    is_finalized: boolean;
    local_date: string;
  };
  roster: RosterStudent[];
}

// 04. Create session
export interface CreateSessionPayload {
  lectureId?: number;
  batchId?: number;
  attendanceDate?: string;
}

// 05. Save draft / 06. Finalize
export interface DraftMarkItem {
  enrollmentId: number;
  status: AttendanceMarkStatus;
  arrivalAt?: string | null;
  remarks?: string | null;
}

export interface SaveDraftPayload {
  records: DraftMarkItem[];
}

export interface FinalizeSessionPayload {
  records?: DraftMarkItem[];
}

export interface FinalizeSessionResponse {
  session: AttendanceSession & {
    is_finalized: boolean;
  };
  absenceAlertDelayMinutes: number;
  outboundMessagingEnabled: boolean;
}

// 07. Register
export interface RegisterRecord {
  record_id: number;
  session_id: number;
  session_type: SessionType;
  session_status: string;
  attendance_date: string | null;
  starts_at: string | null;
  batch_id: number;
  batch_name: string;
  subject_id: number | null;
  subject_name: string | null;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  status: string;
  arrival_at: string | null;
  remarks: string | null;
  version: number;
}

export interface StudentAttendanceSummary {
  enrollment_id: number;
  student_id: number;
  batch_id: number;
  recorded_sessions: number;
  attended: number;
  absent: number;
  late: number;
  approved_leave: number;
  attendance_percent: number | null;
}

export interface BatchAttendanceSummary {
  batch_id: number;
  recorded_sessions: number;
  attended: number;
  absent: number;
  late: number;
  approved_leave: number;
  attendance_percent: number | null;
}

export interface RegisterResponseData {
  items: RegisterRecord[];
  summary: {
    students: StudentAttendanceSummary[];
    batches: BatchAttendanceSummary[];
  };
}

export interface RegisterQuery {
  dateFrom?: string;
  dateTo?: string;
  batchId?: number;
  subjectId?: number;
  studentId?: number;
  status?: AttendanceMarkStatus;
  type?: SessionType;
  limit?: number;
  offset?: number;
}

// 08. Correct record
export interface CorrectRecordPayload {
  newStatus: AttendanceMarkStatus;
  reason: string;
  arrivalAt?: string | null;
  remarks?: string | null;
}

export interface AttendanceRecordDetail {
  id: number;
  session_id: number;
  enrollment_id: number;
  student_id: number;
  batch_id: number;
  subject_id: number | null;
  teacher_id: number | null;
  lecture_id: number | null;
  lecture_starts_at: string | null;
  attendance_date: string | null;
  session_status: string;
  submitted_at: string;
  status: string;
  arrival_at: string | null;
  remarks: string | null;
  version: number;
}

// 09. Leaves
export interface LeaveRequest {
  id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  from_date: string;
  to_date: string;
  reason: string;
  status: LeaveStatus;
}

export interface ListLeavesQuery {
  status?: LeaveStatus;
  batchId?: number;
  studentId?: number;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
}

// 10. Create leave
export interface CreateLeavePayload {
  enrollmentId?: number;
  fromDate: string;
  toDate: string;
  reason: string;
  documentKey?: string;
}

// 11. Decide leave
export interface DecideLeavePayload {
  decision: LeaveDecision;
  decisionNote?: string;
}

// 12. Late entry
export interface LateEntryPayload {
  arrivalAt: string;
  reason: string;
}

export interface LateEntryResponse {
  record: AttendanceRecordDetail;
  evaluation: {
    minutesLate: number;
    gracePeriodMinutes: number;
    withinGracePeriod: boolean;
  };
}

// 13. Late summary
export interface LateSummaryItem {
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  batch_name: string;
  late_count: number;
  last_arrival_at: string | null;
}

export interface LateSummaryQuery {
  dateFrom?: string;
  dateTo?: string;
  batchId?: number;
  minCount?: number;
}

// 14. Alerts
export interface AbsenceAlert {
  event_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  batch_id: number;
  batch_name: string;
  event_type: string;
  source_type: string;
  source_id: number;
  source_version: number;
  due_at: string;
  event_status: string;
  session_id: number | null;
  attendance_date: string | null;
  lecture_starts_at: string | null;
  delivery_id: number | null;
  delivery_status: string | null;
  guardian_id: number | null;
  guardian_name: string | null;
  attempts: number | null;
  delivery_updated_at: string | null;
}

export interface ListAlertsQuery {
  status?: AlertStatusFilter;
  batchId?: number;
  studentId?: number;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
}

// 15. Retry alert
export interface RetryAlertResponse {
  eventId: number;
  status: string;
  dueAt: string;
}

// 16 & 17. Rules
export interface AcademicCalendarEvent {
  id: number;
  branch_id: number;
  event_date: string;
  title: string;
  kind: string;
}

export interface AttendanceRules {
  minimumAttendancePercent: number;
  absenceDelayMinutes: number;
  correctionWindowMinutes: number;
  lateGracePeriodMinutes: number;
  workingDays: WorkingDay[];
  outboundEnabled: boolean;
  academicCalendar: AcademicCalendarEvent[];
}

export interface UpdateRulesPayload {
  minimumAttendancePercent?: number;
  absenceDelayMinutes?: number;
  correctionWindowMinutes?: number;
  lateGracePeriodMinutes?: number;
  workingDays?: WorkingDay[];
}
