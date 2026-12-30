import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
import {
  bulkEnterMarks,
  correctMark,
  createExam,
  createExamType,
  createQuestion,
  generateCandidates,
  getExam,
  getQuestionPaper,
  getReportCards,
  listCandidates,
  listExams,
  listExamTypes,
  listGradingRules,
  listMarks,
  listQuestionBank,
  previewResults,
  replaceGradingRules,
  scheduleExamSubject,
  transitionExamWorkflow,
  updateCandidateEligibility,
  updateExam,
  updateExamSubject,
  upsertQuestionPaper,
} from '../services/examinations.service';

vi.mock('@/services/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);
const mockedPut = vi.mocked(apiClient.put);
const mockedPatch = vi.mocked(apiClient.patch);

const sampleExam = {
  id: 10,
  batch_id: 1,
  batch_name: 'Batch Alpha',
  exam_type_id: 1,
  exam_type_name: 'Midterm',
  title: 'Midterm 2026',
  status: 'draft',
  workflow_state: 'draft',
  is_locked: false,
  rounding_mode: 'nearest',
  verified_by: null,
  verified_at: null,
  locked_by: null,
  locked_at: null,
  subjects: [],
};

const sampleSubject = {
  id: 20,
  exam_id: 10,
  batch_subject_id: 5,
  batch_id: 1,
  subject_id: 3,
  subject_name: 'Physics',
  subject_code: 'PHY',
  max_marks: 100,
  pass_marks: 35,
  starts_at: '2026-06-01T10:00:00Z',
  ends_at: '2026-06-01T11:30:00Z',
  duration_minutes: 90,
  room_id: null,
  room_name: null,
  weightage: 1,
};

const sampleCandidate = {
  id: 30,
  exam_id: 10,
  enrollment_id: 100,
  student_id: 50,
  student_name: 'Test Student',
  admission_number: 'ADM-001',
  eligibility_status: 'eligible',
  reason: null,
  updated_by: null,
  updated_at: null,
  attendance_percent: 90,
};

const sampleMark = {
  id: 40,
  exam_subject_id: 20,
  candidate_id: 30,
  enrollment_id: 100,
  student_id: 50,
  student_name: 'Test Student',
  admission_number: 'ADM-001',
  eligibility_status: 'eligible',
  marks: 80,
  theory_marks: 60,
  practical_marks: 20,
  internal_marks: null,
  status: 'scored',
  is_exempted: 0,
  is_retest: 0,
  prior_mark_id: null,
  remarks: null,
  version: 1,
  entered_by: 1,
  entered_at: '2026-06-02T10:00:00Z',
};

const sampleCard = {
  candidateId: 30,
  enrollmentId: 100,
  studentId: 50,
  studentName: 'Test Student',
  admissionNumber: 'ADM-001',
  eligibilityStatus: 'eligible',
  attendancePercent: 90,
  totalMarksObtained: 80,
  totalMaxMarks: 100,
  percentage: 80,
  roundedPercentage: 80,
  grade: 'A',
  outcome: 'pass',
  rank: 1,
  subjects: [],
};

describe('examinations.service (24 endpoints)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls exam type endpoints', async () => {
    mockedGet.mockResolvedValueOnce({ data: { data: [{ id: 1, name: 'Midterm' }], meta: {} } });
    mockedPost.mockResolvedValueOnce({ data: { data: { id: 2, name: 'Final' }, meta: {} } });

    await expect(listExamTypes()).resolves.toMatchObject({ data: [{ id: 1 }] });
    await expect(createExamType('Final')).resolves.toMatchObject({ data: { id: 2 } });
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/exams/types', { withCredentials: false });
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/exams/types',
      { name: 'Final' },
      { withCredentials: false },
    );
  });

  it('calls question bank and grading rules endpoints', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 1,
            subject_id: 3,
            subject_name: 'Physics',
            teacher_id: 2,
            teacher_name: 'Teacher',
            chapter_id: null,
            topic_id: null,
            prompt: 'Define force.',
            question_type: 'theory',
            marks: 5,
            difficulty: 'easy',
          },
        ],
        meta: { total: 1 },
      },
    });
    mockedPost.mockResolvedValueOnce({ data: { data: { id: 2 }, meta: {} } });
    mockedGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 1, grade: 'A', min_percent: 80, max_percent: 100, description: null, is_passing: 1 }],
        meta: {},
      },
    });
    mockedPut.mockResolvedValueOnce({
      data: {
        data: [{ id: 1, grade: 'A', min_percent: 80, max_percent: 100, description: null, is_passing: 1 }],
        meta: {},
      },
    });

    await listQuestionBank({ subjectId: 3, search: '' });
    await createQuestion({
      subjectId: 3,
      prompt: 'Define force.',
      questionType: 'theory',
      marks: 5,
    });
    await listGradingRules();
    await replaceGradingRules({
      rules: [{ grade: 'A', minPercent: 80, maxPercent: 100, isPassing: true }],
    });

    expect(mockedGet).toHaveBeenCalledWith('/api/v1/exams/question-bank', {
      withCredentials: false,
      params: { subjectId: 3 },
    });
    expect(mockedPut).toHaveBeenCalledWith(
      '/api/v1/exams/grading-rules',
      { rules: [{ grade: 'A', minPercent: 80, maxPercent: 100, isPassing: true }] },
      { withCredentials: false },
    );
  });

  it('calls exam and subject schedule endpoints', async () => {
    mockedGet.mockResolvedValueOnce({ data: { data: [sampleExam], meta: { total: 1 } } });
    mockedGet.mockResolvedValueOnce({ data: { data: sampleExam, meta: {} } });
    mockedPost.mockResolvedValueOnce({ data: { data: sampleExam, meta: {} } });
    mockedPatch.mockResolvedValueOnce({ data: { data: sampleExam, meta: {} } });
    mockedPost.mockResolvedValueOnce({
      data: { data: { subject: sampleSubject, overlapWarnings: [] }, meta: {} },
    });
    mockedPatch.mockResolvedValueOnce({
      data: { data: { subject: sampleSubject, overlapWarnings: [] }, meta: {} },
    });

    await listExams({ batchId: 1 });
    await getExam(10);
    await createExam({ batchId: 1, examTypeId: 1, title: 'Midterm 2026' });
    await updateExam(10, { title: 'Midterm Updated' });
    await scheduleExamSubject(10, {
      batchSubjectId: 5,
      maxMarks: 100,
      passMarks: 35,
      startsAt: '2026-06-01T10:00:00Z',
    });
    await updateExamSubject(10, 20, { durationMinutes: 90 });

    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/exams/10/subjects',
      expect.objectContaining({ batchSubjectId: 5 }),
      { withCredentials: false },
    );
  });

  it('calls paper, candidate, marks, and results endpoints', async () => {
    const samplePaper = {
      id: 9,
      exam_subject_id: 20,
      title: 'Paper 1',
      file_url: null,
      mime_type: null,
      file_size_bytes: null,
      status: 'draft',
      questions: [],
    };
    mockedGet.mockResolvedValueOnce({ data: { data: samplePaper, meta: {} } });
    mockedPut.mockResolvedValueOnce({ data: { data: samplePaper, meta: {} } });
    mockedGet.mockResolvedValueOnce({ data: { data: [sampleCandidate], meta: {} } });
    mockedPost.mockResolvedValueOnce({ data: { data: [sampleCandidate], meta: {} } });
    mockedPatch.mockResolvedValueOnce({ data: { data: sampleCandidate, meta: {} } });
    mockedGet.mockResolvedValueOnce({ data: { data: [sampleMark], meta: {} } });
    mockedPut.mockResolvedValueOnce({ data: { data: [sampleMark], meta: {} } });
    mockedPatch.mockResolvedValueOnce({ data: { data: sampleMark, meta: {} } });
    mockedGet.mockResolvedValueOnce({ data: { data: { exam: { id: 10 }, cards: [sampleCard] }, meta: {} } });
    mockedPost.mockResolvedValueOnce({ data: { data: sampleExam, meta: {} } });
    mockedGet.mockResolvedValueOnce({ data: { data: { exam: { id: 10 }, reportCards: [sampleCard] }, meta: {} } });
    mockedGet.mockResolvedValueOnce({ data: { data: { exam: { id: 10 }, reportCard: sampleCard }, meta: {} } });

    await getQuestionPaper(20);
    await upsertQuestionPaper(20, { title: 'Paper 1' });
    await listCandidates(10);
    await generateCandidates(10);
    await updateCandidateEligibility(10, 30, { eligibilityStatus: 'eligible', reason: 'Confirmed' });
    await listMarks(20);
    await bulkEnterMarks(20, [{ candidateId: 30, status: 'absent', marks: null }]);
    await correctMark(40, { status: 'scored', marks: 82, reason: 'Recounted' });
    await previewResults(10);
    await transitionExamWorkflow(10, { action: 'verify' });
    await getReportCards(10);
    await getReportCards(10, 50);

    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/exams/10/candidates/generate',
      {},
      { withCredentials: false },
    );
    expect(mockedPut).toHaveBeenCalledWith(
      '/api/v1/exams/subjects/20/marks',
      { entries: [{ candidateId: 30, status: 'absent', marks: null }] },
      { withCredentials: false },
    );
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/exams/10/report-cards/50', {
      withCredentials: false,
    });
  });

  it('rejects malformed response envelopes', async () => {
    mockedGet.mockResolvedValueOnce({ data: { unexpected: true } });
    await expect(listExams()).rejects.toMatchObject({ code: 'INVALID_RESPONSE_ENVELOPE' });
  });
});
