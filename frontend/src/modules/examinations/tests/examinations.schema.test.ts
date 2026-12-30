import { describe, expect, it } from 'vitest';
import {
  candidateEligibilityFormSchema,
  correctMarkFormSchema,
  createExamTypeFormSchema,
  createQuestionFormSchema,
  examFormSchema,
  examinationSchema,
  gradingRuleRowSchema,
  scheduleSubjectFormSchema,
  upsertPaperFormSchema,
} from '../schemas/examinations.schema';

describe('examinations schemas', () => {
  it('validates exam type creation', () => {
    expect(createExamTypeFormSchema.safeParse({ name: 'Midterm' }).success).toBe(true);
    expect(createExamTypeFormSchema.safeParse({ name: 'A' }).success).toBe(false);
  });

  it('validates exam creation form', () => {
    const valid = examFormSchema.safeParse({
      batchId: '1',
      examTypeId: '2',
      title: 'Unit Test 1',
      status: 'draft',
      roundingMode: 'nearest',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.batchId).toBe(1);
      expect(valid.data.examTypeId).toBe(2);
    }

    expect(
      examFormSchema.safeParse({
        batchId: '-1',
        examTypeId: '1',
        title: 'Bad',
      }).success,
    ).toBe(false);
  });

  it('rejects pass marks greater than max marks', () => {
    const bad = scheduleSubjectFormSchema.safeParse({
      batchSubjectId: '1',
      maxMarks: '50',
      passMarks: '60',
      startsAt: '2026-06-01T10:00',
      durationMinutes: '90',
      weightage: '1',
    });
    expect(bad.success).toBe(false);

    const ok = scheduleSubjectFormSchema.safeParse({
      batchSubjectId: '1',
      maxMarks: '100',
      passMarks: '35',
      startsAt: '2026-06-01T10:00',
      durationMinutes: '90',
      weightage: '1.5',
    });
    expect(ok.success).toBe(true);
  });

  it('validates question form and paper URLs', () => {
    expect(
      createQuestionFormSchema.safeParse({
        subjectId: '1',
        prompt: 'What is Newton second law?',
        questionType: 'theory',
        marks: '5',
      }).success,
    ).toBe(true);

    expect(
      upsertPaperFormSchema.safeParse({
        title: 'Physics Paper',
        fileUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false);

    expect(
      upsertPaperFormSchema.safeParse({
        title: 'Physics Paper',
        fileUrl: 'https://example.com/paper.pdf',
      }).success,
    ).toBe(true);
  });

  it('validates candidate eligibility, mark corrections, and grading bands', () => {
    expect(
      candidateEligibilityFormSchema.safeParse({
        eligibilityStatus: 'exempted',
        reason: 'Medical leave approved',
      }).success,
    ).toBe(true);
    expect(
      candidateEligibilityFormSchema.safeParse({
        eligibilityStatus: 'absent',
        reason: 'no',
      }).success,
    ).toBe(false);

    expect(
      correctMarkFormSchema.safeParse({
        status: 'absent',
        reason: 'Verified attendance register mismatch',
      }).success,
    ).toBe(true);

    expect(
      gradingRuleRowSchema.safeParse({
        grade: 'A',
        minPercent: '80',
        maxPercent: '100',
        isPassing: true,
      }).success,
    ).toBe(true);
    expect(
      gradingRuleRowSchema.safeParse({
        grade: 'Bad',
        minPercent: '90',
        maxPercent: '50',
        isPassing: false,
      }).success,
    ).toBe(false);
  });

  it('parses examination response schema', () => {
    const parsed = examinationSchema.safeParse({
      id: 1,
      batch_id: 2,
      batch_name: 'Batch A',
      exam_type_id: 1,
      exam_type_name: 'Unit Test',
      title: 'Math Unit 1',
      status: 'scheduled',
      workflow_state: 'draft',
      is_locked: false,
      rounding_mode: 'nearest',
      verified_by: null,
      verified_at: null,
      locked_by: null,
      locked_at: null,
      subjects: [],
    });
    expect(parsed.success).toBe(true);
  });
});
