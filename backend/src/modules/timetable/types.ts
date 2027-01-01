// ---------------------------------------------------------------------------
// Module 06: Timetable & Scheduling — Row & Domain Types
// Aligned strictly to D1 schema (migrations 000-021)
// ---------------------------------------------------------------------------

export type LectureStatus = 'scheduled' | 'completed' | 'cancelled';
export type CalendarEventKind = 'holiday' | 'event' | 'working_day';

export interface LectureScheduleRow {
  id: number;
  batch_subject_id: number;
  batch_id: number;
  batch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  branch_id: number;
  branch_name: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  teacher_id: number;
  teacher_name: string;
  employee_code: string;
  room_id: number;
  room_name: string;
  room_capacity: number;
  batch_capacity: number;
  starts_at: string;
  ends_at: string;
  status: LectureStatus;
}

export interface ExamScheduleItemRow {
  exam_subject_id: number;
  exam_id: number;
  exam_title: string;
  exam_status: string;
  batch_id: number;
  batch_name: string;
  subject_id: number;
  subject_name: string;
  room_id: number | null;
  room_name: string | null;
  starts_at: string;
  ends_at: string | null;
  duration_minutes: number;
}

export interface AcademicCalendarRow {
  id: number;
  branch_id: number;
  branch_name: string;
  event_date: string;
  title: string;
  kind: CalendarEventKind;
}

export interface ScheduleConflict {
  type:
    | 'TEACHER_CONFLICT'
    | 'ROOM_CONFLICT'
    | 'BATCH_CONFLICT'
    | 'TEACHER_ON_LEAVE'
    | 'TEACHER_UNAVAILABLE'
    | 'EXAM_BATCH_CONFLICT'
    | 'EXAM_ROOM_CONFLICT'
    | 'HOLIDAY_CONFLICT';
  message: string;
  conflictingId?: number;
  startsAt?: string;
  endsAt?: string;
}

export interface ConflictCheckResult {
  hasConflicts: boolean;
  conflicts: ScheduleConflict[];
  warnings: ScheduleConflict[];
}

export interface BatchSubjectLookup {
  id: number;
  batch_id: number;
  batch_name: string;
  batch_status: string;
  batch_capacity: number;
  branch_id: number;
  academic_year_id: number;
  academic_year_start: string;
  academic_year_end: string;
  subject_id: number;
  subject_name: string;
}

export interface RoomLookup {
  id: number;
  branch_id: number;
  name: string;
  capacity: number;
}

export interface TeacherLookup {
  id: number;
  user_id: number;
  full_name: string;
  user_status: string;
}
