export type ExamStatus = 'draft' | 'scheduled' | 'completed' | 'published' | 'cancelled';
export type ExamWorkflowState = 'draft' | 'verified' | 'published' | 'locked';
export type RoundingMode = 'nearest' | 'floor' | 'ceil';
export type EligibilityStatus = 'eligible' | 'exempted' | 'absent' | 'rescheduled';
export type QuestionType = 'theory' | 'mcq';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type PaperStatus = 'draft' | 'approved' | 'archived';
export type MarkInputStatus = 'scored' | 'absent' | 'exempted';
export type WorkflowAction = 'verify' | 'publish' | 'lock' | 'unlock';

export interface ExamMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface ExamEnvelope<T> {
  data: T;
  meta: ExamMeta;
}

export interface ExamType {
  id: number;
  name: string;
}

export interface ExamSubject {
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

export interface Examination {
  id: number;
  batch_id: number;
  batch_name: string;
  exam_type_id: number;
  exam_type_name: string;
  title: string;
  status: ExamStatus;
  workflow_state: ExamWorkflowState;
  is_locked: boolean;
  rounding_mode: RoundingMode;
  verified_by: number | null;
  verified_at: string | null;
  locked_by: number | null;
  locked_at: string | null;
  subjects?: ExamSubject[];
}

export interface ListExamsQuery {
  page?: number;
  limit?: number;
  batchId?: number;
  examTypeId?: number;
  status?: ExamStatus;
  workflowState?: ExamWorkflowState;
  search?: string;
}

export interface CreateExamPayload {
  batchId: number;
  examTypeId: number;
  title: string;
  status?: 'draft' | 'scheduled';
  roundingMode?: RoundingMode;
}

export interface UpdateExamPayload {
  title?: string;
  examTypeId?: number;
  status?: ExamStatus;
  roundingMode?: RoundingMode;
}

export interface ScheduleExamSubjectPayload {
  batchSubjectId: number;
  maxMarks: number;
  passMarks: number;
  startsAt: string;
  durationMinutes?: number;
  roomId?: number;
  weightage?: number;
}

export interface UpdateExamSubjectPayload {
  maxMarks?: number;
  passMarks?: number;
  startsAt?: string;
  durationMinutes?: number;
  roomId?: number | null;
  weightage?: number;
}

export interface ScheduleExamSubjectResponse {
  subject: ExamSubject;
  overlapWarnings: unknown[];
}

// Question Bank & Paper
export interface QuestionBankItem {
  id: number;
  subject_id: number;
  subject_name: string;
  teacher_id: number;
  teacher_name: string;
  chapter_id: number | null;
  topic_id: number | null;
  prompt: string;
  question_type: QuestionType;
  marks: number;
  difficulty: QuestionDifficulty;
}

export interface ListQuestionBankQuery {
  page?: number;
  limit?: number;
  subjectId?: number;
  chapterId?: number;
  topicId?: number;
  difficulty?: QuestionDifficulty;
  questionType?: QuestionType;
  search?: string;
}

export interface CreateQuestionPayload {
  subjectId: number;
  chapterId?: number;
  topicId?: number;
  prompt: string;
  questionType: QuestionType;
  marks: number;
  difficulty?: QuestionDifficulty;
  options?: Array<{ optionText: string; isCorrect: boolean }>;
}

export interface PaperQuestion {
  id?: number;
  question_id?: number;
  sequence: number;
  marks: number;
  prompt?: string;
  question_type?: QuestionType;
  difficulty?: QuestionDifficulty;
  options?: unknown[];
}

export interface QuestionPaper {
  id: number;
  exam_subject_id: number;
  title: string;
  object_key?: string | null;
  file_url: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  answer_key_url?: string | null;
  answer_key_object_key?: string | null;
  access_starts_at?: string | null;
  access_ends_at?: string | null;
  status: PaperStatus;
  questions: PaperQuestion[];
}

export interface UpsertQuestionPaperPayload {
  title: string;
  fileUrl?: string;
  storageKey?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  answerKeyUrl?: string;
  answerKeyStorageKey?: string;
  accessStartsAt?: string;
  accessEndsAt?: string;
  status?: PaperStatus;
  questions?: Array<{ questionId: number; sequence: number; marks: number }>;
}

// Candidates
export interface ExamCandidate {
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

export interface UpdateCandidateEligibilityPayload {
  eligibilityStatus: EligibilityStatus;
  reason: string;
}

// Marks
export interface ExamMark {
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
  is_missing?: boolean;
}

export interface MarksEntryItemPayload {
  candidateId: number;
  status: MarkInputStatus;
  marks?: number | null;
  theoryMarks?: number | null;
  practicalMarks?: number | null;
  internalMarks?: number | null;
  isRetest?: boolean;
  priorMarkId?: number;
  remarks?: string | null;
}

export interface CorrectMarkPayload {
  status: MarkInputStatus;
  marks?: number | null;
  theoryMarks?: number | null;
  practicalMarks?: number | null;
  internalMarks?: number | null;
  reason: string;
  remarks?: string | null;
}

// Grading Rules
export interface GradingRule {
  id: number;
  grade: string;
  min_percent: number;
  max_percent: number;
  description: string | null;
  is_passing: number;
}

export interface UpsertGradingRulesPayload {
  rules: Array<{
    grade: string;
    minPercent: number;
    maxPercent: number;
    description?: string;
    isPassing: boolean;
  }>;
}

// Results & Report Cards
export interface ResultSubjectBreakdown {
  examSubjectId: number;
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  marks: number | null;
  theoryMarks: number | null;
  practicalMarks: number | null;
  internalMarks: number | null;
  maxMarks: number;
  passMarks: number;
  weightage: number;
  percentage: number | null;
  outcome: string;
  isRetest: boolean;
  priorMarkId: number | null;
}

export interface ReportCard {
  candidateId: number;
  enrollmentId: number;
  studentId: number;
  studentName: string;
  admissionNumber: string;
  eligibilityStatus: string;
  attendancePercent: number | null;
  totalMarksObtained: number;
  totalMaxMarks: number;
  percentage: number;
  roundedPercentage: number;
  grade: string | null;
  outcome: string;
  rank: number | null;
  subjects: ResultSubjectBreakdown[];
}

export interface ResultsPreviewResponse {
  exam: Record<string, unknown>;
  cards: ReportCard[];
}

export interface ReportCardsResponse {
  exam: Record<string, unknown>;
  reportCards?: ReportCard[];
  reportCard?: ReportCard;
}

export interface ExamWorkflowPayload {
  action: WorkflowAction;
  releaseAt?: string;
}
