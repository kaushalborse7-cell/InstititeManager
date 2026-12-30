import { z } from 'zod';

const optionalPositiveIntStr = z
  .string()
  .trim()
  .optional()
  .refine((val) => {
    if (!val) return true;
    const n = Number(val);
    return Number.isInteger(n) && n > 0;
  }, 'Enter a valid positive integer ID');

const optionalUrlStr = z
  .string()
  .trim()
  .optional()
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Enter a valid http:// or https:// URL');

export const examStatusSchema = z.enum(['draft', 'scheduled', 'completed', 'published', 'cancelled']);
export const examWorkflowStateSchema = z.enum(['draft', 'verified', 'published', 'locked']);
export const roundingModeSchema = z.enum(['nearest', 'floor', 'ceil']);
export const eligibilityStatusSchema = z.enum(['eligible', 'exempted', 'absent', 'rescheduled']);
export const questionTypeSchema = z.enum(['theory', 'mcq']);
export const questionDifficultySchema = z.enum(['easy', 'medium', 'hard']);
export const paperStatusSchema = z.enum(['draft', 'approved', 'archived']);
export const markInputStatusSchema = z.enum(['scored', 'absent', 'exempted']);

// Form schemas
export const createExamTypeFormSchema = z.object({
  name: z.string().trim().min(2, 'Exam type name must be at least 2 characters').max(100),
});

export const examFormSchema = z.object({
  batchId: z.coerce
    .number({ invalid_type_error: 'Batch ID is required' })
    .int('Must be a whole number')
    .positive('Enter a positive Batch ID'),
  examTypeId: z.coerce
    .number({ invalid_type_error: 'Exam Type ID is required' })
    .int('Must be a whole number')
    .positive('Enter a positive Exam Type ID'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
  status: z.enum(['draft', 'scheduled', 'completed', 'published', 'cancelled']).default('draft'),
  roundingMode: roundingModeSchema.default('nearest'),
});

export const scheduleSubjectFormSchema = z
  .object({
    batchSubjectId: z.coerce.number().int().positive('Enter a positive Batch Subject ID'),
    maxMarks: z.coerce.number().int().min(1, 'Min 1').max(1000, 'Max 1000'),
    passMarks: z.coerce.number().int().min(0, 'Min 0').max(1000, 'Max 1000'),
    startsAt: z
      .string()
      .trim()
      .min(1, 'Start date & time is required')
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date/time'),
    durationMinutes: z.coerce.number().int().min(10).max(600).default(60),
    roomId: optionalPositiveIntStr,
    weightage: z.coerce.number().min(0.1).max(10).default(1),
  })
  .refine((d) => d.passMarks <= d.maxMarks, {
    message: 'Pass marks cannot exceed max marks',
    path: ['passMarks'],
  });

export const createQuestionFormSchema = z.object({
  subjectId: z.coerce.number().int().positive('Enter a positive Subject ID'),
  chapterId: optionalPositiveIntStr,
  topicId: optionalPositiveIntStr,
  prompt: z.string().trim().min(3, 'Prompt must be at least 3 characters').max(5000),
  questionType: questionTypeSchema,
  marks: z.coerce.number().int().min(1).max(100),
  difficulty: questionDifficultySchema.default('medium'),
});

export const upsertPaperFormSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
  fileUrl: optionalUrlStr,
  storageKey: z.string().trim().max(255).optional(),
  answerKeyUrl: optionalUrlStr,
  accessStartsAt: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Enter a valid date/time'),
  accessEndsAt: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Enter a valid date/time'),
  status: paperStatusSchema.default('draft'),
});

export const candidateEligibilityFormSchema = z.object({
  eligibilityStatus: eligibilityStatusSchema,
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
});

export const correctMarkFormSchema = z.object({
  status: markInputStatusSchema,
  marks: z.string().trim().optional(),
  theoryMarks: z.string().trim().optional(),
  practicalMarks: z.string().trim().optional(),
  internalMarks: z.string().trim().optional(),
  reason: z.string().trim().min(3, 'Correction reason must be at least 3 characters').max(500),
  remarks: z.string().trim().max(500).optional(),
});

export const gradingRuleRowSchema = z
  .object({
    grade: z.string().trim().min(1, 'Grade label required').max(20),
    minPercent: z.coerce.number().int().min(0).max(100),
    maxPercent: z.coerce.number().int().min(0).max(100),
    description: z.string().trim().max(200).optional(),
    isPassing: z.boolean().default(true),
  })
  .refine((r) => r.maxPercent >= r.minPercent, {
    message: 'Max % must be >= Min %',
    path: ['maxPercent'],
  });

// Response schemas
export const examMetaSchema = z
  .object({
    total: z.number().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
    totalPages: z.number().optional(),
  })
  .passthrough()
  .default({});

export const examTypeSchema = z.object({
  id: z.number(),
  name: z.string(),
});

export const examSubjectSchema = z
  .object({
    id: z.number(),
    exam_id: z.number(),
    batch_subject_id: z.number(),
    batch_id: z.number(),
    subject_id: z.number(),
    subject_name: z.string(),
    subject_code: z.string(),
    max_marks: z.number(),
    pass_marks: z.number(),
    starts_at: z.string(),
    ends_at: z.string().nullable(),
    duration_minutes: z.number(),
    room_id: z.number().nullable(),
    room_name: z.string().nullable(),
    weightage: z.number(),
  })
  .passthrough();

export const examinationSchema = z
  .object({
    id: z.number(),
    batch_id: z.number(),
    batch_name: z.string(),
    exam_type_id: z.number(),
    exam_type_name: z.string(),
    title: z.string(),
    status: examStatusSchema,
    workflow_state: examWorkflowStateSchema,
    is_locked: z.boolean(),
    rounding_mode: roundingModeSchema,
    verified_by: z.number().nullable(),
    verified_at: z.string().nullable(),
    locked_by: z.number().nullable(),
    locked_at: z.string().nullable(),
    subjects: z.array(examSubjectSchema).optional(),
  })
  .passthrough();

export const scheduleSubjectResponseSchema = z.object({
  subject: examSubjectSchema,
  overlapWarnings: z.array(z.unknown()),
});

export const questionBankItemSchema = z
  .object({
    id: z.number(),
    subject_id: z.number(),
    subject_name: z.string(),
    teacher_id: z.number(),
    teacher_name: z.string(),
    chapter_id: z.number().nullable(),
    topic_id: z.number().nullable(),
    prompt: z.string(),
    question_type: questionTypeSchema,
    marks: z.number(),
    difficulty: questionDifficultySchema,
  })
  .passthrough();

export const questionPaperSchema = z
  .object({
    id: z.number(),
    exam_subject_id: z.number(),
    title: z.string(),
    file_url: z.string().nullable(),
    mime_type: z.string().nullable(),
    file_size_bytes: z.number().nullable(),
    status: paperStatusSchema,
    questions: z.array(z.record(z.unknown())),
  })
  .passthrough();

export const examCandidateSchema = z
  .object({
    id: z.number(),
    exam_id: z.number(),
    enrollment_id: z.number(),
    student_id: z.number(),
    student_name: z.string(),
    admission_number: z.string(),
    eligibility_status: eligibilityStatusSchema,
    reason: z.string().nullable(),
    updated_by: z.number().nullable(),
    updated_at: z.string().nullable(),
    attendance_percent: z.number().nullable(),
  })
  .passthrough();

export const examMarkSchema = z
  .object({
    id: z.number().nullable(),
    exam_subject_id: z.number(),
    candidate_id: z.number(),
    enrollment_id: z.number(),
    student_id: z.number(),
    student_name: z.string(),
    admission_number: z.string(),
    eligibility_status: eligibilityStatusSchema,
    marks: z.number().nullable(),
    theory_marks: z.number().nullable(),
    practical_marks: z.number().nullable(),
    internal_marks: z.number().nullable(),
    status: z.enum(['scored', 'absent', 'pending']).nullable(),
    is_exempted: z.number(),
    is_retest: z.number(),
    prior_mark_id: z.number().nullable(),
    remarks: z.string().nullable(),
    version: z.number().nullable(),
    entered_by: z.number().nullable(),
    entered_at: z.string().nullable(),
  })
  .passthrough();

export const gradingRuleSchema = z
  .object({
    id: z.number(),
    grade: z.string(),
    min_percent: z.number(),
    max_percent: z.number(),
    description: z.string().nullable(),
    is_passing: z.number(),
  })
  .passthrough();

export const resultSubjectBreakdownSchema = z
  .object({
    examSubjectId: z.number(),
    subjectId: z.number(),
    subjectName: z.string(),
    subjectCode: z.string(),
    marks: z.number().nullable(),
    theoryMarks: z.number().nullable(),
    practicalMarks: z.number().nullable(),
    internalMarks: z.number().nullable(),
    maxMarks: z.number(),
    passMarks: z.number(),
    weightage: z.number(),
    percentage: z.number().nullable(),
    outcome: z.string(),
    isRetest: z.boolean(),
    priorMarkId: z.number().nullable(),
  })
  .passthrough();

export const reportCardSchema = z
  .object({
    candidateId: z.number(),
    enrollmentId: z.number(),
    studentId: z.number(),
    studentName: z.string(),
    admissionNumber: z.string(),
    eligibilityStatus: z.string(),
    attendancePercent: z.number().nullable(),
    totalMarksObtained: z.number(),
    totalMaxMarks: z.number(),
    percentage: z.number(),
    roundedPercentage: z.number(),
    grade: z.string().nullable(),
    outcome: z.string(),
    rank: z.number().nullable(),
    subjects: z.array(resultSubjectBreakdownSchema),
  })
  .passthrough();

export const resultsPreviewResponseSchema = z.object({
  exam: z.record(z.unknown()),
  cards: z.array(reportCardSchema),
});

export const reportCardsResponseSchema = z.object({
  exam: z.record(z.unknown()),
  reportCards: z.array(reportCardSchema).optional(),
  reportCard: reportCardSchema.optional(),
});
