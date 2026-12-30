import type { z } from 'zod';
import { apiClient } from '@/services/apiClient';
import type { ApiErrorResponse } from '@/types/common';
import {
  examCandidateSchema,
  examinationSchema,
  examMarkSchema,
  examMetaSchema,
  examTypeSchema,
  gradingRuleSchema,
  questionBankItemSchema,
  questionPaperSchema,
  reportCardsResponseSchema,
  resultsPreviewResponseSchema,
  scheduleSubjectResponseSchema,
} from '../schemas/examinations.schema';
import type {
  CorrectMarkPayload,
  CreateExamPayload,
  CreateQuestionPayload,
  ExamCandidate,
  ExamEnvelope,
  Examination,
  ExamMark,
  ExamType,
  ExamWorkflowPayload,
  GradingRule,
  ListExamsQuery,
  ListQuestionBankQuery,
  MarksEntryItemPayload,
  QuestionBankItem,
  QuestionPaper,
  ReportCardsResponse,
  ResultsPreviewResponse,
  ScheduleExamSubjectPayload,
  ScheduleExamSubjectResponse,
  UpdateCandidateEligibilityPayload,
  UpdateExamPayload,
  UpdateExamSubjectPayload,
  UpsertGradingRulesPayload,
  UpsertQuestionPaperPayload,
} from '../types/examinations.types';

const BASE = '/api/v1/exams';
const REQUEST_CONFIG = { withCredentials: false } as const;

function stripEmptyParams<T extends object>(params?: T): Record<string, string | number> {
  if (!params) return {};
  const cleaned: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value as string | number;
    }
  }
  return cleaned;
}

function parseEnvelope<T>(
  raw: unknown,
  dataSchema: z.ZodType<T>,
  endpointLabel: string,
): ExamEnvelope<T> {
  if (!raw || typeof raw !== 'object' || !('data' in raw)) {
    const err: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: `Invalid response format received from ${endpointLabel}.`,
    };
    throw err;
  }
  const record = raw as { data: unknown; meta?: unknown };
  const parsed = dataSchema.safeParse(record.data);
  if (!parsed.success) {
    const err: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_SCHEMA',
      message: `Unexpected response data received from ${endpointLabel}.`,
      details: parsed.error.issues,
    };
    throw err;
  }
  const meta = examMetaSchema.safeParse(record.meta ?? {});
  return { data: parsed.data, meta: meta.success ? meta.data : {} };
}

// 1. Exam Types
export async function listExamTypes(): Promise<ExamEnvelope<ExamType[]>> {
  const res = await apiClient.get(`${BASE}/types`, REQUEST_CONFIG);
  return parseEnvelope(res.data, examTypeSchema.array(), 'GET /api/v1/exams/types');
}

export async function createExamType(name: string): Promise<ExamEnvelope<ExamType>> {
  const res = await apiClient.post(`${BASE}/types`, { name }, REQUEST_CONFIG);
  return parseEnvelope(res.data, examTypeSchema, 'POST /api/v1/exams/types');
}

// 2. Question Bank
export async function listQuestionBank(
  query?: ListQuestionBankQuery,
): Promise<ExamEnvelope<QuestionBankItem[]>> {
  const res = await apiClient.get(`${BASE}/question-bank`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(
    res.data,
    questionBankItemSchema.array(),
    'GET /api/v1/exams/question-bank',
  );
}

export async function createQuestion(
  payload: CreateQuestionPayload,
): Promise<ExamEnvelope<Record<string, unknown>>> {
  const res = await apiClient.post(`${BASE}/question-bank`, payload, REQUEST_CONFIG);
  return res.data as ExamEnvelope<Record<string, unknown>>;
}

// 3. Grading Rules
export async function listGradingRules(): Promise<ExamEnvelope<GradingRule[]>> {
  const res = await apiClient.get(`${BASE}/grading-rules`, REQUEST_CONFIG);
  return parseEnvelope(res.data, gradingRuleSchema.array(), 'GET /api/v1/exams/grading-rules');
}

export async function replaceGradingRules(
  payload: UpsertGradingRulesPayload,
): Promise<ExamEnvelope<GradingRule[]>> {
  const res = await apiClient.put(`${BASE}/grading-rules`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, gradingRuleSchema.array(), 'PUT /api/v1/exams/grading-rules');
}

// 4. Exams & Exam Subjects
export async function listExams(query?: ListExamsQuery): Promise<ExamEnvelope<Examination[]>> {
  const res = await apiClient.get(BASE, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(res.data, examinationSchema.array(), 'GET /api/v1/exams');
}

export async function getExam(examId: number): Promise<ExamEnvelope<Examination>> {
  const res = await apiClient.get(`${BASE}/${examId}`, REQUEST_CONFIG);
  return parseEnvelope(res.data, examinationSchema, `GET /api/v1/exams/${examId}`);
}

export async function createExam(payload: CreateExamPayload): Promise<ExamEnvelope<Examination>> {
  const res = await apiClient.post(BASE, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, examinationSchema, 'POST /api/v1/exams');
}

export async function updateExam(
  examId: number,
  payload: UpdateExamPayload,
): Promise<ExamEnvelope<Examination>> {
  const res = await apiClient.patch(`${BASE}/${examId}`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, examinationSchema, `PATCH /api/v1/exams/${examId}`);
}

export async function scheduleExamSubject(
  examId: number,
  payload: ScheduleExamSubjectPayload,
): Promise<ExamEnvelope<ScheduleExamSubjectResponse>> {
  const res = await apiClient.post(`${BASE}/${examId}/subjects`, payload, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    scheduleSubjectResponseSchema,
    `POST /api/v1/exams/${examId}/subjects`,
  );
}

export async function updateExamSubject(
  examId: number,
  examSubjectId: number,
  payload: UpdateExamSubjectPayload,
): Promise<ExamEnvelope<ScheduleExamSubjectResponse>> {
  const res = await apiClient.patch(
    `${BASE}/${examId}/subjects/${examSubjectId}`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    scheduleSubjectResponseSchema,
    `PATCH /api/v1/exams/${examId}/subjects/${examSubjectId}`,
  );
}

// 5. Question Papers
export async function getQuestionPaper(examSubjectId: number): Promise<ExamEnvelope<QuestionPaper>> {
  const res = await apiClient.get(`${BASE}/subjects/${examSubjectId}/paper`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    questionPaperSchema,
    `GET /api/v1/exams/subjects/${examSubjectId}/paper`,
  ) as unknown as ExamEnvelope<QuestionPaper>;
}

export async function upsertQuestionPaper(
  examSubjectId: number,
  payload: UpsertQuestionPaperPayload,
): Promise<ExamEnvelope<QuestionPaper>> {
  const res = await apiClient.put(`${BASE}/subjects/${examSubjectId}/paper`, payload, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    questionPaperSchema,
    `PUT /api/v1/exams/subjects/${examSubjectId}/paper`,
  ) as unknown as ExamEnvelope<QuestionPaper>;
}

// 6. Candidates
export async function listCandidates(examId: number): Promise<ExamEnvelope<ExamCandidate[]>> {
  const res = await apiClient.get(`${BASE}/${examId}/candidates`, REQUEST_CONFIG);
  return parseEnvelope(res.data, examCandidateSchema.array(), `GET /api/v1/exams/${examId}/candidates`);
}

export async function generateCandidates(
  examId: number,
  minAttendancePercent?: number,
): Promise<ExamEnvelope<ExamCandidate[]>> {
  const res = await apiClient.post(
    `${BASE}/${examId}/candidates/generate`,
    minAttendancePercent !== undefined ? { minAttendancePercent } : {},
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    examCandidateSchema.array(),
    `POST /api/v1/exams/${examId}/candidates/generate`,
  );
}

export async function updateCandidateEligibility(
  examId: number,
  candidateId: number,
  payload: UpdateCandidateEligibilityPayload,
): Promise<ExamEnvelope<ExamCandidate>> {
  const res = await apiClient.patch(
    `${BASE}/${examId}/candidates/${candidateId}`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    examCandidateSchema,
    `PATCH /api/v1/exams/${examId}/candidates/${candidateId}`,
  );
}

// 7. Marks Entry & Corrections
export async function listMarks(examSubjectId: number): Promise<ExamEnvelope<ExamMark[]>> {
  const res = await apiClient.get(`${BASE}/subjects/${examSubjectId}/marks`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    examMarkSchema.array(),
    `GET /api/v1/exams/subjects/${examSubjectId}/marks`,
  );
}

export async function bulkEnterMarks(
  examSubjectId: number,
  entries: MarksEntryItemPayload[],
): Promise<ExamEnvelope<ExamMark[]>> {
  const res = await apiClient.put(
    `${BASE}/subjects/${examSubjectId}/marks`,
    { entries },
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    examMarkSchema.array(),
    `PUT /api/v1/exams/subjects/${examSubjectId}/marks`,
  );
}

export async function correctMark(
  markId: number,
  payload: CorrectMarkPayload,
): Promise<ExamEnvelope<Record<string, unknown>>> {
  const res = await apiClient.patch(`${BASE}/marks/${markId}/correct`, payload, REQUEST_CONFIG);
  return res.data as ExamEnvelope<Record<string, unknown>>;
}

// 8. Results Preview, Workflow & Report Cards
export async function previewResults(examId: number): Promise<ExamEnvelope<ResultsPreviewResponse>> {
  const res = await apiClient.get(`${BASE}/${examId}/results/preview`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    resultsPreviewResponseSchema,
    `GET /api/v1/exams/${examId}/results/preview`,
  );
}

export async function transitionExamWorkflow(
  examId: number,
  payload: ExamWorkflowPayload,
): Promise<ExamEnvelope<Examination>> {
  const res = await apiClient.post(`${BASE}/${examId}/workflow`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, examinationSchema, `POST /api/v1/exams/${examId}/workflow`);
}

export async function getReportCards(
  examId: number,
  studentId?: number,
): Promise<ExamEnvelope<ReportCardsResponse>> {
  const path =
    studentId !== undefined
      ? `${BASE}/${examId}/report-cards/${studentId}`
      : `${BASE}/${examId}/report-cards`;
  const res = await apiClient.get(path, REQUEST_CONFIG);
  return parseEnvelope(res.data, reportCardsResponseSchema, `GET ${path}`);
}
