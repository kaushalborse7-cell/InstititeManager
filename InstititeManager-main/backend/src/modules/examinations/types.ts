export type ExamStatus = 'draft' | 'scheduled' | 'completed' | 'published' | 'cancelled';
export type ExamWorkflowState = 'draft' | 'verified' | 'published' | 'locked';
export type RoundingMode = 'nearest' | 'floor' | 'ceil';
export type EligibilityStatus = 'eligible' | 'exempted' | 'absent' | 'rescheduled';

export interface ExamTypeRow {
  id: number;
  name: string;
}

export interface ExaminationRow {
  id: number;
  batch_id: number;
  batch_name: string;
  exam_type_id: number;
  exam_type_name: string;
  title: string;
  status: ExamStatus;
  workflow_state: ExamWorkflowState;
  is_locked: number;
  rounding_mode: RoundingMode;
  verified_by: number | null;
  verified_at: string | null;
  locked_by: number | null;
  locked_at: string | null;
}

export interface ExamSubjectRow {
  id: number;
  exam_id: number;
  batch_subject_id: number;
  batch_id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  max_marks: number;
  pass_marks: number;
  starts_at: string;
  ends_at: string | null;
  duration_minutes: number;
  room_id: number | null;
  room_name: string | null;
  weightage: number;
}

export interface ExamCandidateRow {
  id: number;
  exam_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  eligibility_status: EligibilityStatus;
  reason: string | null;
  updated_by: number | null;
  updated_at: string | null;
  attendance_percent: number | null;
}

export interface ExamMarkRow {
  id: number | null;
  exam_subject_id: number;
  candidate_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  eligibility_status: EligibilityStatus;
  marks: number | null;
  theory_marks: number | null;
  practical_marks: number | null;
  internal_marks: number | null;
  status: 'scored' | 'absent' | 'pending' | null;
  is_exempted: number;
  is_retest: number;
  prior_mark_id: number | null;
  remarks: string | null;
  version: number | null;
  entered_by: number | null;
  entered_at: string | null;
}

export interface GradingRuleRow {
  id: number;
  grade: string;
  min_percent: number;
  max_percent: number;
  description: string | null;
  is_passing: number;
}

export interface QuestionBankRow {
  id: number;
  subject_id: number;
  subject_name: string;
  teacher_id: number;
  teacher_name: string;
  chapter_id: number | null;
  topic_id: number | null;
  prompt: string;
  question_type: 'theory' | 'mcq';
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface QuestionPaperRow {
  id: number;
  exam_subject_id: number;
  title: string;
  object_key: string | null;
  file_url: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  answer_key_url: string | null;
  answer_key_object_key: string | null;
  access_starts_at: string | null;
  access_ends_at: string | null;
  status: 'draft' | 'approved' | 'archived';
}
