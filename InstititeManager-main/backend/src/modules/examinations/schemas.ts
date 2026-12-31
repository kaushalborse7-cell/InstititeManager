import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

const isoTimestampSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO-8601 timestamp');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------------------------------------------------------------------------
// 1. Exam Setup & Schedule
// ---------------------------------------------------------------------------
export const createExamTypeSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

export const listExamsQuerySchema = paginationQuerySchema.extend({
  batchId: positiveIntIdSchema.optional(),
  examTypeId: positiveIntIdSchema.optional(),
  status: z.enum(['draft', 'scheduled', 'completed', 'published', 'cancelled']).optional(),
  workflowState: z.enum(['draft', 'verified', 'published', 'locked']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createExamSchema = z.object({
  batchId: positiveIntIdSchema,
  examTypeId: positiveIntIdSchema,
  title: z.string().trim().min(2).max(200),
  status: z.enum(['draft', 'scheduled']).default('draft'),
  roundingMode: z.enum(['nearest', 'floor', 'ceil']).default('nearest'),
});

export const updateExamSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  examTypeId: positiveIntIdSchema.optional(),
  status: z.enum(['draft', 'scheduled', 'completed', 'published', 'cancelled']).optional(),
  roundingMode: z.enum(['nearest', 'floor', 'ceil']).optional(),
});

export const scheduleExamSubjectSchema = z.object({
  batchSubjectId: positiveIntIdSchema,
  maxMarks: z.number().int().min(1).max(1000),
  passMarks: z.number().int().min(0).max(1000),
  startsAt: isoTimestampSchema,
  durationMinutes: z.number().int().min(10).max(600).default(60),
  roomId: positiveIntIdSchema.optional(),
  weightage: z.number().min(0.1).max(10).default(1),
}).refine((d) => d.passMarks <= d.maxMarks, {
  message: 'passMarks cannot exceed maxMarks',
  path: ['passMarks'],
});

export const updateExamSubjectSchema = z.object({
  maxMarks: z.number().int().min(1).max(1000).optional(),
  passMarks: z.number().int().min(0).max(1000).optional(),
  startsAt: isoTimestampSchema.optional(),
  durationMinutes: z.number().int().min(10).max(600).optional(),
  roomId: positiveIntIdSchema.nullable().optional(),
  weightage: z.number().min(0.1).max(10).optional(),
});

// ---------------------------------------------------------------------------
// 2. Question Paper Management
// ---------------------------------------------------------------------------
export const listQuestionBankQuerySchema = paginationQuerySchema.extend({
  subjectId: positiveIntIdSchema.optional(),
  chapterId: positiveIntIdSchema.optional(),
  topicId: positiveIntIdSchema.optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  questionType: z.enum(['theory', 'mcq']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createQuestionSchema = z.object({
  subjectId: positiveIntIdSchema,
  chapterId: positiveIntIdSchema.optional(),
  topicId: positiveIntIdSchema.optional(),
  prompt: z.string().trim().min(3).max(5000),
  questionType: z.enum(['theory', 'mcq']),
  marks: z.number().int().min(1).max(100),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  options: z
    .array(
      z.object({
        optionText: z.string().trim().min(1).max(1000),
        isCorrect: z.boolean().default(false),
      }),
    )
    .optional(),
});

export const upsertQuestionPaperSchema = z.object({
  title: z.string().trim().min(2).max(200),
  fileUrl: z.string().url().max(1000).optional(),
  storageKey: z.string().trim().max(255).optional(),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.number().int().min(0).max(500_000_000).optional(),
  answerKeyUrl: z.string().url().max(1000).optional(),
  answerKeyStorageKey: z.string().trim().max(255).optional(),
  accessStartsAt: isoTimestampSchema.optional(),
  accessEndsAt: isoTimestampSchema.optional(),
  status: z.enum(['draft', 'approved', 'archived']).default('draft'),
  questions: z
    .array(
      z.object({
        questionId: positiveIntIdSchema,
        sequence: z.number().int().min(1),
        marks: z.number().int().min(1),
      }),
    )
    .optional(),
});

// ---------------------------------------------------------------------------
// 3. Exam Eligibility
// ---------------------------------------------------------------------------
export const generateCandidatesSchema = z
  .object({
    minAttendancePercent: z.number().min(0).max(100).optional(),
  })
  .optional();

export const updateCandidateEligibilitySchema = z.object({
  eligibilityStatus: z.enum(['eligible', 'exempted', 'absent', 'rescheduled']),
  reason: z.string().trim().min(3).max(500),
});

// ---------------------------------------------------------------------------
// 4. Marks Entry & Corrections
// ---------------------------------------------------------------------------
export const marksEntryItemSchema = z.object({
  candidateId: positiveIntIdSchema,
  status: z.enum(['scored', 'absent', 'exempted']),
  marks: z.number().int().min(0).nullable().optional(),
  theoryMarks: z.number().int().min(0).nullable().optional(),
  practicalMarks: z.number().int().min(0).nullable().optional(),
  internalMarks: z.number().int().min(0).nullable().optional(),
  isRetest: z.boolean().default(false),
  priorMarkId: positiveIntIdSchema.optional(),
  remarks: z.string().trim().max(500).nullable().optional(),
});

export const bulkMarksEntrySchema = z.object({
  entries: z.array(marksEntryItemSchema).min(1),
});

export const correctMarkSchema = z.object({
  status: z.enum(['scored', 'absent', 'exempted']).default('scored'),
  marks: z.number().int().min(0).nullable().optional(),
  theoryMarks: z.number().int().min(0).nullable().optional(),
  practicalMarks: z.number().int().min(0).nullable().optional(),
  internalMarks: z.number().int().min(0).nullable().optional(),
  reason: z.string().trim().min(3).max(500),
  remarks: z.string().trim().max(500).nullable().optional(),
});

// ---------------------------------------------------------------------------
// 5 & 6. Grading Rules & Workflow
// ---------------------------------------------------------------------------
export const upsertGradingRulesSchema = z.object({
  rules: z
    .array(
      z
        .object({
          grade: z.string().trim().min(1).max(20),
          minPercent: z.number().int().min(0).max(100),
          maxPercent: z.number().int().min(0).max(100),
          description: z.string().trim().max(200).optional(),
          isPassing: z.boolean().default(true),
        })
        .refine((r) => r.maxPercent >= r.minPercent, {
          message: 'maxPercent must be >= minPercent',
        }),
    )
    .min(1),
});

export const examWorkflowActionSchema = z.object({
  action: z.enum(['verify', 'publish', 'lock', 'unlock']),
  releaseAt: isoTimestampSchema.optional(),
});
