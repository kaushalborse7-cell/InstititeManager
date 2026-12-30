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

const optionalDateStr = z
  .string()
  .trim()
  .optional()
  .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), 'Use YYYY-MM-DD format');

export const materialTypeSchema = z.enum(['notes', 'pdf', 'image', 'video_link', 'external_link']);
export const materialStatusSchema = z.enum(['draft', 'published', 'archived']);
export const effectiveAssignmentStatusSchema = z.enum([
  'draft',
  'scheduled',
  'published',
  'closed',
  'archived',
]);
export const syllabusTopicStatusSchema = z.enum(['pending', 'in_progress', 'taught']);

// Form schemas
export const materialFormSchema = z.object({
  subjectId: z.coerce
    .number({ invalid_type_error: 'Subject ID is required' })
    .int('Must be a whole number')
    .positive('Enter a positive Subject ID'),
  courseId: optionalPositiveIntStr,
  chapterId: optionalPositiveIntStr,
  topicId: optionalPositiveIntStr,
  materialType: materialTypeSchema,
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
  description: z.string().trim().max(2000).optional(),
  externalUrl: optionalUrlStr,
  fileUrl: optionalUrlStr,
  storageKey: z.string().trim().max(255).optional(),
  batchIdsInput: z.string().trim().optional(),
  publishNow: z.boolean().default(false),
});

export const assignmentFormSchema = z.object({
  batchSubjectId: z.coerce
    .number({ invalid_type_error: 'Batch Subject ID is required' })
    .int('Must be a whole number')
    .positive('Enter a positive Batch Subject ID'),
  chapterId: optionalPositiveIntStr,
  topicId: optionalPositiveIntStr,
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
  instructions: z.string().trim().max(5000).optional(),
  dueAt: z
    .string()
    .trim()
    .min(1, 'Due date & time is required')
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Enter a valid date and time'),
  maxMarks: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val) return true;
      const n = Number(val);
      return Number.isInteger(n) && n >= 1 && n <= 1000;
    }, 'Max marks must be between 1 and 1000'),
  allowLateSubmission: z.boolean().default(true),
  attachmentUrl: optionalUrlStr,
  publishAt: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), 'Enter a valid publish date/time'),
  publishNow: z.boolean().default(false),
});

export const submissionFormSchema = z
  .object({
    answerText: z.string().trim().max(10000).optional(),
    fileUrl: optionalUrlStr,
    storageKey: z.string().trim().max(255).optional(),
  })
  .refine(
    (data) => Boolean(data.answerText || data.fileUrl || data.storageKey),
    'Provide an answer, file URL, or storage key',
  );

export const returnSubmissionFormSchema = z.object({
  feedback: z.string().trim().min(2, 'Feedback must be at least 2 characters').max(2000),
});

export const gradeSubmissionFormSchema = z.object({
  score: z.string().trim().optional(),
  feedback: z.string().trim().max(2000).optional(),
});

export const doubtFormSchema = z.object({
  batchSubjectId: z.coerce
    .number({ invalid_type_error: 'Batch Subject ID is required' })
    .int('Must be a whole number')
    .positive('Enter a positive Batch Subject ID'),
  chapterId: optionalPositiveIntStr,
  topicId: optionalPositiveIntStr,
  question: z.string().trim().min(5, 'Question must be at least 5 characters').max(5000),
  fileUrl: optionalUrlStr,
});

export const doubtReplyFormSchema = z.object({
  reply: z.string().trim().min(1, 'Reply cannot be empty').max(5000),
  fileUrl: optionalUrlStr,
});

export const chapterFormSchema = z.object({
  subjectId: z.coerce
    .number({ invalid_type_error: 'Subject ID is required' })
    .int('Must be a whole number')
    .positive('Enter a positive Subject ID'),
  name: z.string().trim().min(2, 'Chapter name must be at least 2 characters').max(200),
  sequence: z.coerce
    .number({ invalid_type_error: 'Sequence is required' })
    .int('Must be a whole number')
    .min(1, 'Sequence must be at least 1'),
  description: z.string().trim().max(2000).optional(),
  plannedCompletionDate: optionalDateStr,
});

export const topicFormSchema = z.object({
  chapterId: z.coerce
    .number({ invalid_type_error: 'Chapter ID is required' })
    .int('Must be a whole number')
    .positive('Enter a positive Chapter ID'),
  name: z.string().trim().min(2, 'Topic name must be at least 2 characters').max(200),
  sequence: z.coerce
    .number({ invalid_type_error: 'Sequence is required' })
    .int('Must be a whole number')
    .min(1, 'Sequence must be at least 1'),
  learningObjective: z.string().trim().max(2000).optional(),
  plannedCompletionDate: optionalDateStr,
  status: syllabusTopicStatusSchema.optional(),
});

// Response schemas
export const lmsMetaSchema = z
  .object({
    total: z.number().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
    totalPages: z.number().optional(),
  })
  .passthrough()
  .default({});

export const studyMaterialSchema = z
  .object({
    id: z.number(),
    subject_id: z.number(),
    subject_name: z.string(),
    subject_code: z.string(),
    teacher_id: z.number(),
    teacher_name: z.string(),
    course_id: z.number().nullable(),
    chapter_id: z.number().nullable(),
    topic_id: z.number().nullable(),
    material_type: materialTypeSchema,
    title: z.string(),
    description: z.string().nullable(),
    object_key: z.string().nullable(),
    external_url: z.string().nullable(),
    file_url: z.string().nullable(),
    mime_type: z.string().nullable(),
    file_size_bytes: z.number().nullable(),
    status: materialStatusSchema,
    published_at: z.string().nullable(),
    deleted_at: z.string().nullable(),
    created_at: z.string().nullable(),
    updated_at: z.string().nullable(),
    batchIds: z.array(z.number()).optional(),
  })
  .passthrough();

export const assignmentSchema = z
  .object({
    id: z.number(),
    batch_subject_id: z.number(),
    batch_id: z.number(),
    batch_name: z.string(),
    subject_id: z.number(),
    subject_name: z.string(),
    subject_code: z.string(),
    teacher_id: z.number(),
    teacher_name: z.string(),
    chapter_id: z.number().nullable(),
    topic_id: z.number().nullable(),
    title: z.string(),
    instructions: z.string().nullable(),
    object_key: z.string().nullable(),
    attachments_json: z.string().nullable(),
    published_at: z.string().nullable(),
    publish_at: z.string().nullable(),
    due_at: z.string(),
    max_marks: z.number(),
    is_ungraded: z.boolean(),
    allow_late_submission: z.boolean(),
    is_archived: z.boolean(),
    status: z.enum(['draft', 'published', 'closed']),
    effective_status: effectiveAssignmentStatusSchema,
    attachments: z.array(z.unknown()),
    deleted_at: z.string().nullable(),
    created_at: z.string().nullable(),
    updated_at: z.string().nullable(),
  })
  .passthrough();

export const homeworkSubmissionSchema = z
  .object({
    id: z.number(),
    homework_id: z.number(),
    enrollment_id: z.number(),
    student_id: z.number(),
    student_name: z.string(),
    admission_number: z.string(),
    batch_id: z.number(),
    attempt: z.number(),
    submitted_at: z.string(),
    object_key: z.string().nullable(),
    file_url: z.string().nullable(),
    mime_type: z.string().nullable(),
    file_size_bytes: z.number().nullable(),
    answer_text: z.string().nullable(),
    status: z.enum(['submitted', 'reviewed', 'returned']),
    lifecycle_status: z.enum(['pending', 'submitted', 'late', 'returned', 'resubmitted', 'reviewed']),
    is_late: z.number(),
    marks: z.number().nullable(),
    feedback: z.string().nullable(),
    graded_by: z.number().nullable(),
    graded_at: z.string().nullable(),
  })
  .passthrough();

export const submissionsListDataSchema = z.object({
  items: z.array(homeworkSubmissionSchema),
  summary: z.object({
    submitted: z.number(),
    reviewed: z.number(),
    returned: z.number(),
    late: z.number(),
  }),
});

export const doubtSchema = z
  .object({
    id: z.number(),
    enrollment_id: z.number(),
    student_id: z.number(),
    student_name: z.string(),
    batch_subject_id: z.number(),
    batch_id: z.number(),
    batch_name: z.string(),
    subject_id: z.number(),
    subject_name: z.string(),
    chapter_id: z.number().nullable(),
    topic_id: z.number().nullable(),
    question: z.string(),
    status: z.enum(['open', 'resolved']),
    lifecycle_status: z.enum(['open', 'resolved', 'reopened']),
    is_reopened: z.number(),
    file_url: z.string().nullable(),
    storage_key: z.string().nullable(),
    mime_type: z.string().nullable(),
    file_size_bytes: z.number().nullable(),
    created_at: z.string(),
    resolved_by: z.number().nullable(),
    resolved_at: z.string().nullable(),
    reopened_by: z.number().nullable(),
    reopened_at: z.string().nullable(),
  })
  .passthrough();

export const doubtReplySchema = z
  .object({
    id: z.number(),
    doubt_id: z.number(),
    author_id: z.number(),
    author_name: z.string(),
    author_role: z.string(),
    reply: z.string(),
    file_url: z.string().nullable(),
    storage_key: z.string().nullable(),
    mime_type: z.string().nullable(),
    file_size_bytes: z.number().nullable(),
    created_at: z.string(),
  })
  .passthrough();

export const doubtDetailSchema = doubtSchema.extend({
  replies: z.array(doubtReplySchema),
});

export const syllabusChapterSchema = z
  .object({
    id: z.number(),
    subject_id: z.number(),
    name: z.string(),
    sequence: z.number(),
    description: z.string().nullable(),
    planned_completion_date: z.string().nullable(),
  })
  .passthrough();

export const syllabusTopicSchema = z
  .object({
    id: z.number(),
    chapter_id: z.number(),
    name: z.string(),
    sequence: z.number(),
    learning_objective: z.string().nullable(),
    planned_completion_date: z.string().nullable(),
    status: syllabusTopicStatusSchema,
    completed_at: z.string().nullable(),
    taught_by: z.number().nullable(),
  })
  .passthrough();

export const syllabusResponseSchema = z.object({
  subjectId: z.number(),
  chapters: z.array(
    syllabusChapterSchema.extend({
      topics: z.array(syllabusTopicSchema),
    }),
  ),
});

export const syllabusSubjectSummarySchema = z.object({
  subjectId: z.number(),
  subjectName: z.string(),
  totalTopics: z.number(),
  taughtTopics: z.number(),
  inProgressTopics: z.number(),
  completionPercent: z.number(),
  chapters: z.array(
    z.object({
      chapterId: z.number(),
      chapterName: z.string(),
      sequence: z.number(),
      totalTopics: z.number(),
      taughtTopics: z.number(),
      inProgressTopics: z.number(),
      completionPercent: z.number(),
    }),
  ),
});

export const syllabusSummaryResponseSchema = z.object({
  subjects: z.array(syllabusSubjectSummarySchema),
});

export const studentDashboardAssignmentSchema = z
  .object({
    id: z.number(),
    title: z.string(),
    due_at: z.string(),
    max_marks: z.number(),
    is_ungraded: z.number(),
    allow_late_submission: z.number(),
    status: z.string(),
    subject_id: z.number(),
    subject_name: z.string(),
    batch_id: z.number(),
    batch_name: z.string(),
    enrollment_id: z.number(),
    submission_id: z.number().nullable(),
    submission_status: z.string().nullable(),
    submission_attempt: z.number().nullable(),
    is_late: z.number().nullable(),
    marks: z.number().nullable(),
    submission_lifecycle: z.enum([
      'pending',
      'submitted',
      'late',
      'returned',
      'resubmitted',
      'reviewed',
    ]),
  })
  .passthrough();

export const studentDashboardResponseSchema = z.object({
  upcomingAssignments: z.array(studentDashboardAssignmentSchema),
  pendingOrOverdueCount: z.number(),
  recentMaterials: z.array(studyMaterialSchema),
  recentDoubts: z.array(doubtSchema),
  syllabusProgress: z.array(syllabusSubjectSummarySchema),
});

export const deleteResultSchema = z.object({
  deleted: z.boolean(),
  id: z.number(),
});
