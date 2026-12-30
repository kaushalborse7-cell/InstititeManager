export type MaterialType = 'notes' | 'pdf' | 'image' | 'video_link' | 'external_link';
export type MaterialStatus = 'draft' | 'published' | 'archived';
export type AssignmentDbStatus = 'draft' | 'published' | 'closed';
export type EffectiveAssignmentStatus = 'draft' | 'scheduled' | 'published' | 'closed' | 'archived';
export type SubmissionDbStatus = 'submitted' | 'reviewed' | 'returned';
export type SubmissionLifecycleStatus =
  | 'pending'
  | 'submitted'
  | 'late'
  | 'returned'
  | 'resubmitted'
  | 'reviewed';
export type SubmissionFilterStatus = 'submitted' | 'reviewed' | 'returned' | 'late';
export type DoubtLifecycleStatus = 'open' | 'resolved' | 'reopened';
export type SyllabusTopicStatus = 'pending' | 'in_progress' | 'taught';

export interface LmsMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface LmsEnvelope<T> {
  data: T;
  meta: LmsMeta;
}

export interface AttachmentMeta {
  fileUrl?: string;
  storageKey?: string;
  mimeType?: string;
  fileSizeBytes?: number;
}

// 1. Study Materials
export interface StudyMaterial {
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
  batchIds?: number[];
}

export interface ListMaterialsQuery {
  page?: number;
  limit?: number;
  courseId?: number;
  subjectId?: number;
  chapterId?: number;
  topicId?: number;
  batchId?: number;
  materialType?: MaterialType;
  status?: MaterialStatus;
  search?: string;
}

export interface CreateMaterialPayload {
  subjectId: number;
  courseId?: number;
  chapterId?: number;
  topicId?: number;
  materialType?: MaterialType;
  title: string;
  description?: string;
  fileUrl?: string;
  storageKey?: string;
  externalUrl?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  batchIds?: number[];
  publishNow?: boolean;
}

export interface UpdateMaterialPayload {
  courseId?: number | null;
  chapterId?: number | null;
  topicId?: number | null;
  materialType?: MaterialType;
  title?: string;
  description?: string | null;
  fileUrl?: string | null;
  storageKey?: string | null;
  externalUrl?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  batchIds?: number[];
}

// 2. Homework & Assignments
export interface Assignment {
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
  is_ungraded: boolean;
  allow_late_submission: boolean;
  is_archived: boolean;
  status: AssignmentDbStatus;
  effective_status: EffectiveAssignmentStatus;
  attachments: unknown[];
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ListAssignmentsQuery {
  page?: number;
  limit?: number;
  batchId?: number;
  subjectId?: number;
  chapterId?: number;
  topicId?: number;
  status?: EffectiveAssignmentStatus;
  search?: string;
}

export interface CreateAssignmentPayload {
  batchSubjectId: number;
  chapterId?: number;
  topicId?: number;
  title: string;
  instructions?: string;
  attachments?: AttachmentMeta[];
  dueAt: string;
  maxMarks?: number | null;
  allowLateSubmission?: boolean;
  publishAt?: string;
  publishNow?: boolean;
}

export interface UpdateAssignmentPayload {
  chapterId?: number | null;
  topicId?: number | null;
  title?: string;
  instructions?: string | null;
  attachments?: AttachmentMeta[] | null;
  dueAt?: string;
  maxMarks?: number | null;
  allowLateSubmission?: boolean;
  publishAt?: string | null;
  status?: AssignmentDbStatus;
}

// 3. Submissions
export interface HomeworkSubmission {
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
  status: SubmissionDbStatus;
  lifecycle_status: SubmissionLifecycleStatus;
  is_late: number;
  marks: number | null;
  feedback: string | null;
  graded_by: number | null;
  graded_at: string | null;
}

export interface SubmissionsSummary {
  submitted: number;
  reviewed: number;
  returned: number;
  late: number;
}

export interface ListSubmissionsData {
  items: HomeworkSubmission[];
  summary: SubmissionsSummary;
}

export interface ListSubmissionsQuery {
  page?: number;
  limit?: number;
  status?: SubmissionFilterStatus;
}

export interface CreateSubmissionPayload {
  answerText?: string;
  fileUrl?: string;
  storageKey?: string;
  mimeType?: string;
  fileSizeBytes?: number;
}

export interface ReturnSubmissionPayload {
  feedback: string;
}

export interface GradeSubmissionPayload {
  score?: number | null;
  feedback?: string;
}

// 4. Doubts
export interface Doubt {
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
  lifecycle_status: DoubtLifecycleStatus;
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

export interface DoubtReply {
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

export interface DoubtDetail extends Doubt {
  replies: DoubtReply[];
}

export interface ListDoubtsQuery {
  page?: number;
  limit?: number;
  batchId?: number;
  subjectId?: number;
  studentId?: number;
  status?: DoubtLifecycleStatus;
  search?: string;
}

export interface CreateDoubtPayload {
  batchSubjectId: number;
  chapterId?: number;
  topicId?: number;
  question: string;
  fileUrl?: string;
  storageKey?: string;
  mimeType?: string;
  fileSizeBytes?: number;
}

export interface CreateDoubtReplyPayload {
  reply: string;
  fileUrl?: string;
  storageKey?: string;
  mimeType?: string;
  fileSizeBytes?: number;
}

// 5. Syllabus
export interface SyllabusChapter {
  id: number;
  subject_id: number;
  name: string;
  sequence: number;
  description: string | null;
  planned_completion_date: string | null;
}

export interface SyllabusTopic {
  id: number;
  chapter_id: number;
  name: string;
  sequence: number;
  learning_objective: string | null;
  planned_completion_date: string | null;
  status: SyllabusTopicStatus;
  completed_at: string | null;
  taught_by: number | null;
  subject_id?: number;
}

export interface SyllabusChapterWithTopics extends SyllabusChapter {
  topics: SyllabusTopic[];
}

export interface SyllabusResponse {
  subjectId: number;
  chapters: SyllabusChapterWithTopics[];
}

export interface SyllabusChapterSummary {
  chapterId: number;
  chapterName: string;
  sequence: number;
  totalTopics: number;
  taughtTopics: number;
  inProgressTopics: number;
  completionPercent: number;
}

export interface SyllabusSubjectSummary {
  subjectId: number;
  subjectName: string;
  totalTopics: number;
  taughtTopics: number;
  inProgressTopics: number;
  completionPercent: number;
  chapters: SyllabusChapterSummary[];
}

export interface SyllabusSummaryResponse {
  subjects: SyllabusSubjectSummary[];
}

export interface CreateChapterPayload {
  subjectId: number;
  name: string;
  sequence: number;
  description?: string;
  plannedCompletionDate?: string;
}

export interface UpdateChapterPayload {
  name?: string;
  sequence?: number;
  description?: string | null;
  plannedCompletionDate?: string | null;
}

export interface CreateTopicPayload {
  chapterId: number;
  name: string;
  sequence: number;
  learningObjective?: string;
  plannedCompletionDate?: string;
}

export interface UpdateTopicPayload {
  name?: string;
  sequence?: number;
  learningObjective?: string | null;
  plannedCompletionDate?: string | null;
  status?: SyllabusTopicStatus;
}

// 6. Student Dashboard
export interface StudentDashboardAssignment {
  id: number;
  title: string;
  due_at: string;
  max_marks: number;
  is_ungraded: number;
  allow_late_submission: number;
  status: string;
  subject_id: number;
  subject_name: string;
  batch_id: number;
  batch_name: string;
  enrollment_id: number;
  submission_id: number | null;
  submission_status: string | null;
  submission_attempt: number | null;
  is_late: number | null;
  marks: number | null;
  submission_lifecycle: SubmissionLifecycleStatus;
}

export interface StudentDashboardResponse {
  upcomingAssignments: StudentDashboardAssignment[];
  pendingOrOverdueCount: number;
  recentMaterials: StudyMaterial[];
  recentDoubts: Doubt[];
  syllabusProgress: SyllabusSubjectSummary[];
}

export interface DeleteResult {
  deleted: boolean;
  id: number;
}
