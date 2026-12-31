// Safe template variable validation, INR formatting, and default English message templates.
// Uses literal {{placeholder}} substitution only — never executes expressions or renders HTML.

import type { MessageType } from './types';

export const ALLOWED_TEMPLATE_VARIABLES: Record<string, readonly string[]> = {
  absence: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'attendance_date',
    'lecture_line',
    'subject_name',
    'lecture_time',
  ],
  result: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'exam_title',
    'subject_name',
    'result_line',
    'marks_obtained',
    'max_marks',
    'percentage',
    'outcome',
  ],
  fee_due: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'installment_number',
    'due_date',
    'amount_due',
    'outstanding_total',
  ],
  receipt: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'receipt_number',
    'amount_paid',
    'payment_date',
    'payment_method',
  ],
  ptm: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'ptm_title',
    'event_date',
    'slot_time',
    'teacher_name',
    'location_line',
    'instructions_line',
  ],
  ptm_reminder: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'ptm_title',
    'event_date',
    'slot_time',
    'teacher_name',
    'location_line',
  ],
  notice: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'notice_title',
    'notice_body',
    'published_date',
  ],
  homework: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'subject_name',
    'homework_title',
    'due_date',
  ],
  exam_reminder: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'exam_title',
    'subject_name',
    'exam_date',
    'max_marks',
  ],
  individual: [
    'institute_name',
    'guardian_name',
    'student_name',
    'batch_name',
    'message_body',
  ],
};

export const DEFAULT_TEMPLATES: Record<MessageType, string> = {
  absence:
    'Namaste {{guardian_name}},\n\nThis is to inform you that {{student_name}} ({{batch_name}}) was marked absent on {{attendance_date}}.{{lecture_line}}\n\nKindly let us know if this was planned.\n- {{institute_name}}',
  result:
    'Namaste {{guardian_name}},\n\nThe result for {{exam_title}} ({{subject_name}}) has been published for {{student_name}} ({{batch_name}}).{{result_line}}\n\n- {{institute_name}}',
  fee_due:
    'Namaste {{guardian_name}},\n\nGentle reminder: Fee installment #{{installment_number}} for {{student_name}} ({{batch_name}}) of {{amount_due}} is due on {{due_date}}.\nTotal outstanding: {{outstanding_total}}.\n\nThank you,\n- {{institute_name}}',
  receipt:
    'Namaste {{guardian_name}},\n\nWe have received a fee payment of {{amount_paid}} for {{student_name}} ({{batch_name}}) on {{payment_date}} via {{payment_method}}.\nReceipt No: {{receipt_number}}.\n\nThank you,\n- {{institute_name}}',
  ptm:
    'Namaste {{guardian_name}},\n\nYou are invited to the Parent-Teacher Meeting: {{ptm_title}} for {{student_name}} ({{batch_name}}).\nDate: {{event_date}}\nTime: {{slot_time}}\nTeacher: {{teacher_name}}{{location_line}}{{instructions_line}}\n\n- {{institute_name}}',
  ptm_reminder:
    'Namaste {{guardian_name}},\n\nReminder: {{ptm_title}} for {{student_name}} ({{batch_name}}) is scheduled on {{event_date}} at {{slot_time}} with {{teacher_name}}.{{location_line}}\n\n- {{institute_name}}',
  notice:
    'Namaste {{guardian_name}},\n\n{{notice_title}}\n\n{{notice_body}}\n\n- {{institute_name}}',
  homework:
    'Namaste {{guardian_name}},\n\nHomework reminder for {{student_name}} ({{batch_name}}):\nSubject: {{subject_name}}\nTitle: {{homework_title}}\nDue: {{due_date}}\n\n- {{institute_name}}',
  exam_reminder:
    'Namaste {{guardian_name}},\n\nUpcoming Exam Reminder for {{student_name}} ({{batch_name}}):\nExam: {{exam_title}}\nSubject: {{subject_name}}\nDate: {{exam_date}}\nMax Marks: {{max_marks}}\n\n- {{institute_name}}',
  individual:
    'Namaste {{guardian_name}},\n\n{{message_body}}\n\n- {{institute_name}}',
};

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

/**
 * Format integer paise strictly as Indian INR string (e.g. 1250000 -> "₹12,500.00" or "₹12,500").
 */
export function formatInrFromPaise(paise: number): string {
  const safePaise = Math.round(Number.isFinite(paise) ? paise : 0);
  const sign = safePaise < 0 ? '-' : '';
  const abs = Math.abs(safePaise);
  const rupees = Math.floor(abs / 100);
  const remainder = abs % 100;
  const formattedRupees = rupees.toLocaleString('en-IN');
  return remainder === 0
    ? `${sign}₹${formattedRupees}`
    : `${sign}₹${formattedRupees}.${String(remainder).padStart(2, '0')}`;
}

export function extractTemplateVariables(templateBody: string): string[] {
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  const rx = new RegExp(PLACEHOLDER_REGEX.source, 'g');
  while ((match = rx.exec(templateBody)) !== null) {
    found.add(match[1]);
  }
  return Array.from(found);
}

export function getAllowedVariables(category: string): string[] {
  return [...(ALLOWED_TEMPLATE_VARIABLES[category] ?? ALLOWED_TEMPLATE_VARIABLES.individual)];
}

/**
 * Validate that a template body contains only approved placeholders for its category.
 */
export function validateTemplatePlaceholders(
  category: string,
  templateBody: string,
): { valid: boolean; unknownVariables: string[]; usedVariables: string[] } {
  const allowed = new Set(ALLOWED_TEMPLATE_VARIABLES[category] ?? []);
  const used = extractTemplateVariables(templateBody);
  const unknown = used.filter((v) => !allowed.has(v));
  return { valid: unknown.length === 0, unknownVariables: unknown, usedVariables: used };
}

export interface RenderTemplateResult {
  valid: boolean;
  rendered: string | null;
  missingVariables: string[];
  unknownVariables: string[];
  error: string | null;
}

/**
 * Safely render a template with literal substitution.
 * Rejects unknown placeholders, missing/null/undefined values, and leftover "{{...}}" tags.
 * Allows empty string "" specifically for optional composed lines like lecture_line/location_line.
 */
export function renderTemplate(
  category: string,
  templateBody: string,
  variables: Record<string, string | number | null | undefined>,
  options?: { allowUnlistedVariables?: boolean },
): RenderTemplateResult {
  if (!templateBody.trim()) {
    return { valid: false, rendered: null, missingVariables: [], unknownVariables: [], error: 'Template body is empty' };
  }

  const allowed = new Set(ALLOWED_TEMPLATE_VARIABLES[category] ?? []);
  const used = extractTemplateVariables(templateBody);
  const unknownVariables = options?.allowUnlistedVariables
    ? []
    : used.filter((v) => !allowed.has(v));

  if (unknownVariables.length > 0) {
    return {
      valid: false,
      rendered: null,
      missingVariables: [],
      unknownVariables,
      error: `Template contains unapproved placeholders: ${unknownVariables.join(', ')}`,
    };
  }

  const missingVariables: string[] = [];
  const rendered = templateBody.replace(new RegExp(PLACEHOLDER_REGEX.source, 'g'), (_, key: string) => {
    const val = variables[key];
    if (val === undefined || val === null) {
      missingVariables.push(key);
      return '';
    }
    return String(val);
  });

  if (missingVariables.length > 0) {
    const uniqueMissing = Array.from(new Set(missingVariables));
    return {
      valid: false,
      rendered: null,
      missingVariables: uniqueMissing,
      unknownVariables: [],
      error: `Missing required template values: ${uniqueMissing.join(', ')}`,
    };
  }

  // Collapse accidental 3+ blank lines and trim
  const cleaned = rendered.replace(/\n{3,}/g, '\n\n').trim();
  if (/\{\{|\}\}/.test(cleaned)) {
    return {
      valid: false,
      rendered: null,
      missingVariables: [],
      unknownVariables: [],
      error: 'Rendered message still contains unresolved placeholder braces',
    };
  }

  return { valid: true, rendered: cleaned, missingVariables: [], unknownVariables: [], error: null };
}

/**
 * Helper to resolve a readable absence lecture line.
 * Standalone daily attendance sessions MUST omit subject and lecture time.
 */
export function formatAbsenceLectureLine(
  isStandaloneDaily: boolean,
  subjectName: string | null | undefined,
  lectureTime: string | null | undefined,
): string {
  if (isStandaloneDaily || (!subjectName && !lectureTime)) {
    return '';
  }
  const parts = [subjectName, lectureTime].filter((v): v is string => Boolean(v && v.trim()));
  return parts.length > 0 ? `\nSession: ${parts.join(' · ')}` : '';
}

/**
 * Helper to format result details respecting institute privacy setting.
 */
export function formatResultLine(
  includeMarks: boolean,
  status: string | null,
  marks: number | null,
  maxMarks: number | null,
  percentage: number | null,
  outcome: string | null,
): string {
  if (!includeMarks) {
    return '\nPlease contact the institute office or check the student portal to view the full scorecard.';
  }
  if (status === 'absent') {
    return '\nStatus: Absent';
  }
  if (status !== 'scored' || marks === null || maxMarks === null) {
    return '';
  }
  const pct = percentage !== null ? ` (${percentage}%)` : '';
  const outcomePart = outcome ? ` — ${outcome.toUpperCase()}` : '';
  return `\nScore: ${marks}/${maxMarks}${pct}${outcomePart}`;
}
