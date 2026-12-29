import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const optionalDateStringSchema = z
  .string()
  .trim()
  .optional()
  .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), 'Date must be in YYYY-MM-DD format');

const isoTimestampSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO-8601 timestamp');

export const positiveIntIdSchema = z.coerce
  .number({ invalid_type_error: 'Enter a valid positive integer ID' })
  .int('ID must be a whole number')
  .positive('ID must be greater than 0');

export const attendanceMarkStatusSchema = z.enum(['present', 'absent', 'late', 'leave', 'excused']);

export const sessionStatusFilterSchema = z.enum(['draft', 'submitted', 'finalized', 'cancelled']);

export const workingDaySchema = z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);

export const leaveDecisionSchema = z.enum(['approved', 'rejected']);

// Request / Form schemas matching backend/src/modules/attendance/schemas.ts

export const createSessionSchema = z
  .object({
    lectureId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    attendanceDate: dateStringSchema.optional(),
  })
  .refine(
    (data) =>
      (data.lectureId !== undefined &&
        data.batchId === undefined &&
        data.attendanceDate === undefined) ||
      (data.lectureId === undefined &&
        data.batchId !== undefined &&
        data.attendanceDate !== undefined),
    {
      message:
        'Provide either lectureId (for lecture attendance) OR both batchId and attendanceDate (for standalone daily register)',
    },
  );

export const draftMarkItemSchema = z.object({
  enrollmentId: positiveIntIdSchema,
  status: attendanceMarkStatusSchema,
  arrivalAt: isoTimestampSchema.nullable().optional(),
  remarks: z.string().trim().max(500, 'Remarks cannot exceed 500 characters').nullable().optional(),
});

export const saveDraftSchema = z.object({
  records: z.array(draftMarkItemSchema).min(1, 'At least one attendance record is required'),
});

export const correctRecordFormSchema = z.object({
  newStatus: attendanceMarkStatusSchema,
  reason: z
    .string()
    .trim()
    .min(3, 'Correction reason must be at least 3 characters')
    .max(500, 'Correction reason cannot exceed 500 characters'),
  arrivalAt: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      'Arrival time must be a valid date/time',
    ),
  remarks: z.string().trim().max(500, 'Remarks cannot exceed 500 characters').optional(),
});

export type CorrectRecordFormValues = z.infer<typeof correctRecordFormSchema>;

export const createLeaveFormSchema = z
  .object({
    enrollmentId: z.string().trim().optional(),
    fromDate: dateStringSchema,
    toDate: dateStringSchema,
    reason: z
      .string()
      .trim()
      .min(3, 'Leave reason must be at least 3 characters')
      .max(1000, 'Leave reason cannot exceed 1000 characters'),
    documentKey: z.string().trim().max(255, 'Document key cannot exceed 255 characters').optional(),
  })
  .refine((data) => data.toDate >= data.fromDate, {
    message: 'End date must be on or after start date',
    path: ['toDate'],
  })
  .refine(
    (data) => {
      if (!data.enrollmentId) return true;
      const num = Number(data.enrollmentId);
      return Number.isInteger(num) && num > 0;
    },
    {
      message: 'Enrollment ID must be a positive integer',
      path: ['enrollmentId'],
    },
  );

export type CreateLeaveFormValues = z.infer<typeof createLeaveFormSchema>;

export const decideLeaveFormSchema = z.object({
  decision: leaveDecisionSchema,
  decisionNote: z.string().trim().max(500, 'Decision note cannot exceed 500 characters').optional(),
});

export type DecideLeaveFormValues = z.infer<typeof decideLeaveFormSchema>;

export const lateEntryFormSchema = z.object({
  recordId: positiveIntIdSchema,
  arrivalAt: z
    .string()
    .trim()
    .min(1, 'Arrival time is required')
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Enter a valid arrival date and time'),
  reason: z
    .string()
    .trim()
    .min(2, 'Reason must be at least 2 characters')
    .max(500, 'Reason cannot exceed 500 characters'),
});

export type LateEntryFormValues = z.infer<typeof lateEntryFormSchema>;

export const updateRulesFormSchema = z.object({
  minimumAttendancePercent: z.coerce
    .number({ invalid_type_error: 'Enter a valid number' })
    .int('Must be a whole number')
    .min(0, 'Must be at least 0')
    .max(100, 'Cannot exceed 100'),
  absenceDelayMinutes: z.coerce
    .number({ invalid_type_error: 'Enter a valid number' })
    .int('Must be a whole number')
    .min(0, 'Must be at least 0')
    .max(1440, 'Cannot exceed 1440 minutes'),
  correctionWindowMinutes: z.coerce
    .number({ invalid_type_error: 'Enter a valid number' })
    .int('Must be a whole number')
    .min(0, 'Must be at least 0')
    .max(1440, 'Cannot exceed 1440 minutes'),
  lateGracePeriodMinutes: z.coerce
    .number({ invalid_type_error: 'Enter a valid number' })
    .int('Must be a whole number')
    .min(0, 'Must be at least 0')
    .max(180, 'Cannot exceed 180 minutes'),
  workingDays: z.array(workingDaySchema).min(1, 'Select at least one working day').max(7),
});

export type UpdateRulesFormValues = z.infer<typeof updateRulesFormSchema>;

export const dateRangeFilterSchema = z.object({
  dateFrom: optionalDateStringSchema,
  dateTo: optionalDateStringSchema,
});

// Response envelope & payload validation helpers (guard against invalid backend responses)

export const backendMetaSchema = z
  .object({
    total: z.number().optional(),
    limit: z.number().optional(),
    offset: z.number().optional(),
  })
  .passthrough()
  .default({});

export const healthResponseSchema = z.object({
  status: z.string(),
  service: z.string(),
  environment: z.string(),
  authRequired: z.boolean(),
});

export const attendanceSessionSchema = z
  .object({
    id: z.number(),
    lecture_id: z.number().nullable(),
    batch_id: z.number(),
    batch_name: z.string(),
    branch_id: z.number(),
    attendance_date: z.string().nullable(),
    starts_at: z.string().nullable(),
    ends_at: z.string().nullable(),
    subject_id: z.number().nullable(),
    subject_name: z.string().nullable(),
    subject_code: z.string().nullable(),
    teacher_id: z.number().nullable(),
    submitted_by: z.number(),
    submitted_at: z.string(),
    status: z.string(),
    version: z.number(),
    session_type: z.enum(['lecture', 'daily']),
    is_finalized: z.boolean().optional(),
    local_date: z.string().nullable().optional(),
  })
  .passthrough();

export const rosterStudentSchema = z.object({
  enrollmentId: z.number(),
  studentId: z.number(),
  admissionNumber: z.string(),
  studentName: z.string(),
  recordId: z.number().nullable(),
  status: z.string().nullable(),
  arrivalAt: z.string().nullable(),
  remarks: z.string().nullable(),
  version: z.number().nullable(),
  hasApprovedLeave: z.boolean(),
  approvedLeaveId: z.number().nullable(),
  approvedLeaveReason: z.string().nullable(),
});

export const sessionRosterResponseSchema = z.object({
  session: attendanceSessionSchema.extend({
    is_finalized: z.boolean(),
    local_date: z.string(),
  }),
  roster: z.array(rosterStudentSchema),
});

export const finalizeSessionResponseSchema = z.object({
  session: attendanceSessionSchema.extend({
    is_finalized: z.boolean(),
  }),
  absenceAlertDelayMinutes: z.number(),
  outboundMessagingEnabled: z.boolean(),
});

export const registerRecordSchema = z.object({
  record_id: z.number(),
  session_id: z.number(),
  session_type: z.enum(['lecture', 'daily']),
  session_status: z.string(),
  attendance_date: z.string().nullable(),
  starts_at: z.string().nullable(),
  batch_id: z.number(),
  batch_name: z.string(),
  subject_id: z.number().nullable(),
  subject_name: z.string().nullable(),
  enrollment_id: z.number(),
  student_id: z.number(),
  student_name: z.string(),
  admission_number: z.string(),
  status: z.string(),
  arrival_at: z.string().nullable(),
  remarks: z.string().nullable(),
  version: z.number(),
});

export const studentAttendanceSummarySchema = z
  .object({
    enrollment_id: z.number(),
    student_id: z.number(),
    batch_id: z.number(),
    recorded_sessions: z.number(),
    attended: z.number(),
    absent: z.number(),
    late: z.number(),
    approved_leave: z.number(),
    attendance_percent: z.number().nullable(),
  })
  .passthrough();

export const batchAttendanceSummarySchema = z
  .object({
    batch_id: z.number(),
    recorded_sessions: z.number(),
    attended: z.number(),
    absent: z.number(),
    late: z.number(),
    approved_leave: z.number(),
    attendance_percent: z.number().nullable(),
  })
  .passthrough();

export const registerResponseDataSchema = z.object({
  items: z.array(registerRecordSchema),
  summary: z.object({
    students: z.array(studentAttendanceSummarySchema),
    batches: z.array(batchAttendanceSummarySchema),
  }),
});

export const attendanceRecordDetailSchema = z.object({
  id: z.number(),
  session_id: z.number(),
  enrollment_id: z.number(),
  student_id: z.number(),
  batch_id: z.number(),
  subject_id: z.number().nullable(),
  teacher_id: z.number().nullable(),
  lecture_id: z.number().nullable(),
  lecture_starts_at: z.string().nullable(),
  attendance_date: z.string().nullable(),
  session_status: z.string(),
  submitted_at: z.string(),
  status: z.string(),
  arrival_at: z.string().nullable(),
  remarks: z.string().nullable(),
  version: z.number(),
});

export const leaveRequestSchema = z.object({
  id: z.number(),
  enrollment_id: z.number(),
  student_id: z.number(),
  student_name: z.string(),
  admission_number: z.string(),
  batch_id: z.number(),
  batch_name: z.string(),
  from_date: z.string(),
  to_date: z.string(),
  reason: z.string(),
  status: z.enum(['pending', 'approved', 'rejected']),
});

export const lateEntryResponseSchema = z.object({
  record: attendanceRecordDetailSchema,
  evaluation: z.object({
    minutesLate: z.number(),
    gracePeriodMinutes: z.number(),
    withinGracePeriod: z.boolean(),
  }),
});

export const lateSummaryItemSchema = z.object({
  enrollment_id: z.number(),
  student_id: z.number(),
  student_name: z.string(),
  admission_number: z.string(),
  batch_id: z.number(),
  batch_name: z.string(),
  late_count: z.number(),
  last_arrival_at: z.string().nullable(),
});

export const absenceAlertSchema = z.object({
  event_id: z.number(),
  enrollment_id: z.number(),
  student_id: z.number(),
  student_name: z.string(),
  batch_id: z.number(),
  batch_name: z.string(),
  event_type: z.string(),
  source_type: z.string(),
  source_id: z.number(),
  source_version: z.number(),
  due_at: z.string(),
  event_status: z.string(),
  session_id: z.number().nullable(),
  attendance_date: z.string().nullable(),
  lecture_starts_at: z.string().nullable(),
  delivery_id: z.number().nullable(),
  delivery_status: z.string().nullable(),
  guardian_id: z.number().nullable(),
  guardian_name: z.string().nullable(),
  attempts: z.number().nullable(),
  delivery_updated_at: z.string().nullable(),
});

export const retryAlertResponseSchema = z.object({
  eventId: z.number(),
  status: z.string(),
  dueAt: z.string(),
});

export const academicCalendarEventSchema = z.object({
  id: z.number(),
  branch_id: z.number(),
  event_date: z.string(),
  title: z.string(),
  kind: z.string(),
});

export const attendanceRulesSchema = z.object({
  minimumAttendancePercent: z.number(),
  absenceDelayMinutes: z.number(),
  correctionWindowMinutes: z.number(),
  lateGracePeriodMinutes: z.number(),
  workingDays: z.array(workingDaySchema),
  outboundEnabled: z.boolean(),
  academicCalendar: z.array(academicCalendarEventSchema),
});
