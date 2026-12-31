export type MaterialType = 'notes' | 'pdf' | 'image' | 'video_link' | 'external_link';
export type MaterialStatus = 'draft' | 'published' | 'archived';
export type EffectiveAssignmentStatus = 'draft' | 'scheduled' | 'published' | 'closed' | 'archived';
export type SubmissionLifecycleStatus = 'pending' | 'submitted' | 'late' | 'returned' | 'resubmitted' | 'reviewed';
export type DoubtLifecycleStatus = 'open' | 'resolved' | 'reopened';
export type SyllabusTopicStatus = 'pending' | 'in_progress' | 'taught';

export interface StudyMaterialRow {
  id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  teacher_id: number;
  teacher_name: string;
  course_id: number | null;
  chapter_id: number | null;
  topic_id: number | null;
  material_type: MaterialType;
  title: string;
  description: string | null;
  object_key: string | null;
  external_url: string | null;
  file_url: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  status: MaterialStatus;
  published_at: string | null;
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface HomeworkRow {
  id: number;
  batch_subject_id: number;
  batch_id: number;
  batch_name: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  teacher_id: number;
  teacher_name: string;
  chapter_id: number | null;
  topic_id: number | null;
  title: string;
  instructions: string | null;
  object_key: string | null;
  attachments_json: string | null;
  published_at: string | null;
  publish_at: string | null;
  due_at: string;
  max_marks: number;
  is_ungraded: number;
  allow_late_submission: number;
  is_archived: number;
  status: 'draft' | 'published' | 'closed';
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface HomeworkSubmissionRow {
  id: number;
  homework_id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  batch_id: number;
  attempt: number;
  submitted_at: string;
  object_key: string | null;
  file_url: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  answer_text: string | null;
  status: 'submitted' | 'reviewed' | 'returned';
  is_late: number;
  marks: number | null;
  feedback: string | null;
  graded_by: number | null;
  graded_at: string | null;
}

export interface DoubtRow {
  id: number;
  enrollment_id: number;
  student_id: number;
  student_name: string;
  batch_subject_id: number;
  batch_id: number;
  batch_name: string;
  subject_id: number;
  subject_name: string;
  chapter_id: number | null;
  topic_id: number | null;
  question: string;
  status: 'open' | 'resolved';
  is_reopened: number;
  file_url: string | null;
  storage_key: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  created_at: string;
  resolved_by: number | null;
  resolved_at: string | null;
  reopened_by: number | null;
  reopened_at: string | null;
}

export interface DoubtReplyRow {
  id: number;
  doubt_id: number;
  author_id: number;
  author_name: string;
  author_role: string;
  reply: string;
  file_url: string | null;
  storage_key: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  created_at: string;
}

export interface SyllabusChapterRow {
  id: number;
  subject_id: number;
  name: string;
  sequence: number;
  description: string | null;
  planned_completion_date: string | null;
}

export interface SyllabusTopicRow {
  id: number;
  chapter_id: number;
  name: string;
  sequence: number;
  learning_objective: string | null;
  planned_completion_date: string | null;
  status: SyllabusTopicStatus;
  completed_at: string | null;
  taught_by: number | null;
}
