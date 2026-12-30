import { describe, expect, it } from 'vitest';
import {
  assignmentFormSchema,
  chapterFormSchema,
  doubtFormSchema,
  materialFormSchema,
  returnSubmissionFormSchema,
  submissionFormSchema,
  topicFormSchema,
} from '../schemas/learning.schema';

describe('learning schemas', () => {
  it('validates materialFormSchema and rejects unsafe URL schemes', () => {
    expect(
      materialFormSchema.safeParse({
        subjectId: 1,
        materialType: 'external_link',
        title: 'Algebra Notes',
        externalUrl: 'https://drive.google.com/file/d/abc',
      }).success,
    ).toBe(true);

    expect(
      materialFormSchema.safeParse({
        subjectId: 1,
        materialType: 'external_link',
        title: 'Bad Link',
        externalUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false);
  });

  it('validates assignmentFormSchema max marks and due date', () => {
    expect(
      assignmentFormSchema.safeParse({
        batchSubjectId: 2,
        title: 'Sheet 1',
        dueAt: '2026-12-31T18:00',
        maxMarks: '50',
      }).success,
    ).toBe(true);

    expect(
      assignmentFormSchema.safeParse({
        batchSubjectId: 2,
        title: 'Sheet 1',
        dueAt: '2026-12-31T18:00',
        maxMarks: '1500',
      }).success,
    ).toBe(false);
  });

  it('requires at least one payload field in submissionFormSchema', () => {
    expect(submissionFormSchema.safeParse({}).success).toBe(false);
    expect(submissionFormSchema.safeParse({ answerText: 'Completed exercise 1' }).success).toBe(true);
    expect(submissionFormSchema.safeParse({ fileUrl: 'https://example.com/work.pdf' }).success).toBe(true);
  });

  it('validates returnSubmission, doubt, chapter, and topic schemas', () => {
    expect(returnSubmissionFormSchema.safeParse({ feedback: 'x' }).success).toBe(false);
    expect(returnSubmissionFormSchema.safeParse({ feedback: 'Please revise Q2' }).success).toBe(true);
    expect(doubtFormSchema.safeParse({ batchSubjectId: 1, question: 'Why?' }).success).toBe(false);
    expect(doubtFormSchema.safeParse({ batchSubjectId: 1, question: 'How do we factor x^2-1?' }).success).toBe(true);
    expect(chapterFormSchema.safeParse({ subjectId: 1, name: 'Ch 1', sequence: 1 }).success).toBe(true);
    expect(topicFormSchema.safeParse({ chapterId: 1, name: 'Topic 1', sequence: 1 }).success).toBe(true);
  });
});
