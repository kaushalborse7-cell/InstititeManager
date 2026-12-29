import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  bulkMarksEntrySchema,
  correctMarkSchema,
  createExamSchema,
  createExamTypeSchema,
  createQuestionSchema,
  examWorkflowActionSchema,
  generateCandidatesSchema,
  listExamsQuerySchema,
  listQuestionBankQuerySchema,
  positiveIntIdSchema,
  scheduleExamSubjectSchema,
  updateCandidateEligibilitySchema,
  updateExamSchema,
  updateExamSubjectSchema,
  upsertGradingRulesSchema,
  upsertQuestionPaperSchema,
} from './schemas';
import { ExaminationService } from './service';

const BASE = '/api/v1/exams';

export function registerExaminationRoutes(router: Router): void {
  // -------------------------------------------------------------------------
  // 1. Exam Types & Setup / Schedule
  // -------------------------------------------------------------------------
  router.get(`${BASE}/types`, async ({ env }) => {
    const data = await new ExaminationService(env).listExamTypes();
    return jsonOk(data);
  });

  router.post(`${BASE}/types`, async ({ request, env, auth }) => {
    const body = createExamTypeSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).createExamType(body, auth);
    return jsonOk(data, {}, 201);
  });

  // Static sub-paths registered before /:examId
  router.get(`${BASE}/question-bank`, async ({ query, env, auth }) => {
    const parsed = listQuestionBankQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new ExaminationService(env).listQuestionBank(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/question-bank`, async ({ request, env, auth }) => {
    const body = createQuestionSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).createQuestion(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.get(`${BASE}/grading-rules`, async ({ env }) => {
    const data = await new ExaminationService(env).listGradingRules();
    return jsonOk(data);
  });

  router.put(`${BASE}/grading-rules`, async ({ request, env, auth }) => {
    const body = upsertGradingRulesSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).replaceGradingRules(body, auth);
    return jsonOk(data);
  });

  router.get(`${BASE}`, async ({ query, env, auth }) => {
    const parsed = listExamsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new ExaminationService(env).listExams(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}`, async ({ request, env, auth }) => {
    const body = createExamSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).createExam(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.get(`${BASE}/:examId`, async ({ params, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const data = await new ExaminationService(env).getExam(examId, auth);
    return jsonOk(data);
  });

  router.patch(`${BASE}/:examId`, async ({ params, request, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const body = updateExamSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).updateExam(examId, body, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/:examId/subjects`, async ({ params, request, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const body = scheduleExamSubjectSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).scheduleExamSubject(examId, body, auth);
    return jsonOk(data, {}, 201);
  });

  router.patch(`${BASE}/:examId/subjects/:examSubjectId`, async ({ params, request, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const examSubjectId = positiveIntIdSchema.parse(params.examSubjectId);
    const body = updateExamSubjectSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).updateExamSubject(examId, examSubjectId, body, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 2. Question Papers (Access Window Enforced)
  // -------------------------------------------------------------------------
  router.get(`${BASE}/subjects/:examSubjectId/paper`, async ({ params, env, auth }) => {
    const examSubjectId = positiveIntIdSchema.parse(params.examSubjectId);
    const data = await new ExaminationService(env).getQuestionPaper(examSubjectId, auth);
    return jsonOk(data);
  });

  router.put(`${BASE}/subjects/:examSubjectId/paper`, async ({ params, request, env, auth }) => {
    const examSubjectId = positiveIntIdSchema.parse(params.examSubjectId);
    const body = upsertQuestionPaperSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).upsertQuestionPaper(examSubjectId, body, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 3. Exam Eligibility
  // -------------------------------------------------------------------------
  router.get(`${BASE}/:examId/candidates`, async ({ params, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const data = await new ExaminationService(env).listCandidates(examId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/:examId/candidates/generate`, async ({ params, request, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const contentLength = request.headers.get('content-length');
    const rawBody = contentLength && Number(contentLength) > 0 ? await parseJsonBody(request) : undefined;
    const body = generateCandidatesSchema.parse(rawBody);
    const data = await new ExaminationService(env).generateCandidates(examId, body, auth);
    return jsonOk(data, {}, 201);
  });

  router.patch(`${BASE}/:examId/candidates/:candidateId`, async ({ params, request, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const candidateId = positiveIntIdSchema.parse(params.candidateId);
    const body = updateCandidateEligibilitySchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).updateCandidateEligibility(
      examId,
      candidateId,
      body,
      auth,
    );
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 4. Marks Entry & Post-Publish Corrections
  // -------------------------------------------------------------------------
  router.get(`${BASE}/subjects/:examSubjectId/marks`, async ({ params, env, auth }) => {
    const examSubjectId = positiveIntIdSchema.parse(params.examSubjectId);
    const data = await new ExaminationService(env).listMarks(examSubjectId, auth);
    return jsonOk(data);
  });

  router.put(`${BASE}/subjects/:examSubjectId/marks`, async ({ params, request, env, auth }) => {
    const examSubjectId = positiveIntIdSchema.parse(params.examSubjectId);
    const body = bulkMarksEntrySchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).bulkEnterMarks(examSubjectId, body, auth);
    return jsonOk(data);
  });

  router.patch(`${BASE}/marks/:markId/correct`, async ({ params, request, env, auth }) => {
    const markId = positiveIntIdSchema.parse(params.markId);
    const body = correctMarkSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).correctMark(markId, body, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 5 & 6. Results Preview, Workflow & Report Cards
  // -------------------------------------------------------------------------
  router.get(`${BASE}/:examId/results/preview`, async ({ params, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const data = await new ExaminationService(env).previewResults(examId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/:examId/workflow`, async ({ params, request, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const body = examWorkflowActionSchema.parse(await parseJsonBody(request));
    const data = await new ExaminationService(env).transitionWorkflow(examId, body, auth);
    return jsonOk(data);
  });

  router.get(`${BASE}/:examId/report-cards`, async ({ params, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const data = await new ExaminationService(env).getReportCards(examId, auth);
    return jsonOk(data);
  });

  router.get(`${BASE}/:examId/report-cards/:studentId`, async ({ params, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const data = await new ExaminationService(env).getReportCards(examId, auth, studentId);
    return jsonOk(data);
  });
}
