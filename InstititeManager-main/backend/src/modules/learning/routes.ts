import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  createAssignmentSchema,
  createChapterSchema,
  createDoubtReplySchema,
  createDoubtSchema,
  createMaterialSchema,
  createSubmissionSchema,
  createTopicSchema,
  gradeSubmissionSchema,
  listAssignmentsQuerySchema,
  listDoubtsQuerySchema,
  listMaterialsQuerySchema,
  listSubmissionsQuerySchema,
  positiveIntIdSchema,
  publishAssignmentSchema,
  publishMaterialSchema,
  returnSubmissionSchema,
  syllabusQuerySchema,
  syllabusSummaryQuerySchema,
  updateAssignmentSchema,
  updateChapterSchema,
  updateMaterialSchema,
  updateTopicSchema,
} from './schemas';
import { LearningService } from './service';

const BASE = '/api/v1/lms';

export function registerLearningRoutes(router: Router): void {
  // -------------------------------------------------------------------------
  // 1. Study Materials
  // -------------------------------------------------------------------------
  router.get(`${BASE}/materials`, async ({ query, env, auth }) => {
    const parsed = listMaterialsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new LearningService(env).listMaterials(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.get(`${BASE}/materials/:materialId`, async ({ params, env, auth }) => {
    const materialId = positiveIntIdSchema.parse(params.materialId);
    const data = await new LearningService(env).getMaterial(materialId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/materials`, async ({ request, env, auth }) => {
    const body = createMaterialSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).createMaterial(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.patch(`${BASE}/materials/:materialId`, async ({ params, request, env, auth }) => {
    const materialId = positiveIntIdSchema.parse(params.materialId);
    const body = updateMaterialSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).updateMaterial(materialId, body, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/materials/:materialId/publish`, async ({ params, request, env, auth }) => {
    const materialId = positiveIntIdSchema.parse(params.materialId);
    const contentLength = request.headers.get('content-length');
    const rawBody = contentLength && Number(contentLength) > 0 ? await parseJsonBody(request) : undefined;
    const body = publishMaterialSchema.parse(rawBody);
    const data = await new LearningService(env).setMaterialStatus(
      materialId,
      'published',
      auth,
      body?.batchIds,
    );
    return jsonOk(data);
  });

  router.post(`${BASE}/materials/:materialId/unpublish`, async ({ params, env, auth }) => {
    const materialId = positiveIntIdSchema.parse(params.materialId);
    const data = await new LearningService(env).setMaterialStatus(materialId, 'draft', auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/materials/:materialId/archive`, async ({ params, env, auth }) => {
    const materialId = positiveIntIdSchema.parse(params.materialId);
    const data = await new LearningService(env).setMaterialStatus(materialId, 'archived', auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/materials/:materialId/unarchive`, async ({ params, env, auth }) => {
    const materialId = positiveIntIdSchema.parse(params.materialId);
    const data = await new LearningService(env).setMaterialStatus(materialId, 'draft', auth);
    return jsonOk(data);
  });

  router.delete(`${BASE}/materials/:materialId`, async ({ params, env, auth }) => {
    const materialId = positiveIntIdSchema.parse(params.materialId);
    const data = await new LearningService(env).deleteMaterial(materialId, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 2. Homework & Assignments
  // -------------------------------------------------------------------------
  router.get(`${BASE}/assignments`, async ({ query, env, auth }) => {
    const parsed = listAssignmentsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new LearningService(env).listAssignments(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.get(`${BASE}/assignments/:assignmentId`, async ({ params, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const data = await new LearningService(env).getAssignment(assignmentId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/assignments`, async ({ request, env, auth }) => {
    const body = createAssignmentSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).createAssignment(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.patch(`${BASE}/assignments/:assignmentId`, async ({ params, request, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const body = updateAssignmentSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).updateAssignment(assignmentId, body, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/assignments/:assignmentId/publish`, async ({ params, request, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const contentLength = request.headers.get('content-length');
    const rawBody = contentLength && Number(contentLength) > 0 ? await parseJsonBody(request) : undefined;
    const body = publishAssignmentSchema.parse(rawBody);
    const data = await new LearningService(env).publishAssignment(assignmentId, body, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/assignments/:assignmentId/archive`, async ({ params, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const data = await new LearningService(env).archiveAssignment(assignmentId, true, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/assignments/:assignmentId/unarchive`, async ({ params, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const data = await new LearningService(env).archiveAssignment(assignmentId, false, auth);
    return jsonOk(data);
  });

  router.delete(`${BASE}/assignments/:assignmentId`, async ({ params, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const data = await new LearningService(env).deleteAssignment(assignmentId, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 3. Student Submissions
  // -------------------------------------------------------------------------
  router.get(`${BASE}/assignments/:assignmentId/submissions`, async ({ params, query, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const parsed = listSubmissionsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new LearningService(env).listSubmissions(assignmentId, parsed, auth);
    return jsonOk({ items: result.items, summary: result.summary }, result.meta);
  });

  router.post(`${BASE}/assignments/:assignmentId/submissions`, async ({ params, request, env, auth }) => {
    const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
    const body = createSubmissionSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).submitAssignment(assignmentId, body, auth);
    return jsonOk(data, {}, 201);
  });

  router.get(`${BASE}/submissions/:submissionId`, async ({ params, env, auth }) => {
    const submissionId = positiveIntIdSchema.parse(params.submissionId);
    const data = await new LearningService(env).getSubmission(submissionId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/submissions/:submissionId/return`, async ({ params, request, env, auth }) => {
    const submissionId = positiveIntIdSchema.parse(params.submissionId);
    const body = returnSubmissionSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).returnSubmission(submissionId, body, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/submissions/:submissionId/grade`, async ({ params, request, env, auth }) => {
    const submissionId = positiveIntIdSchema.parse(params.submissionId);
    const body = gradeSubmissionSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).gradeSubmission(submissionId, body, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 4. Doubt Management
  // -------------------------------------------------------------------------
  router.get(`${BASE}/doubts`, async ({ query, env, auth }) => {
    const parsed = listDoubtsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new LearningService(env).listDoubts(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.get(`${BASE}/doubts/:doubtId`, async ({ params, env, auth }) => {
    const doubtId = positiveIntIdSchema.parse(params.doubtId);
    const data = await new LearningService(env).getDoubt(doubtId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/doubts`, async ({ request, env, auth }) => {
    const body = createDoubtSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).createDoubt(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.post(`${BASE}/doubts/:doubtId/replies`, async ({ params, request, env, auth }) => {
    const doubtId = positiveIntIdSchema.parse(params.doubtId);
    const body = createDoubtReplySchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).addDoubtReply(doubtId, body, auth);
    return jsonOk(data, {}, 201);
  });

  router.post(`${BASE}/doubts/:doubtId/resolve`, async ({ params, env, auth }) => {
    const doubtId = positiveIntIdSchema.parse(params.doubtId);
    const data = await new LearningService(env).resolveDoubt(doubtId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/doubts/:doubtId/reopen`, async ({ params, env, auth }) => {
    const doubtId = positiveIntIdSchema.parse(params.doubtId);
    const data = await new LearningService(env).reopenDoubt(doubtId, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 5. Syllabus & Learning Plan
  // -------------------------------------------------------------------------
  router.get(`${BASE}/syllabus`, async ({ query, env }) => {
    const parsed = syllabusQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new LearningService(env).getSyllabus(parsed);
    return jsonOk(data);
  });

  router.get(`${BASE}/syllabus/summary`, async ({ query, env }) => {
    const parsed = syllabusSummaryQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new LearningService(env).getSyllabusSummary(parsed);
    return jsonOk(data);
  });

  router.post(`${BASE}/syllabus/chapters`, async ({ request, env, auth }) => {
    const body = createChapterSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).createChapter(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.patch(`${BASE}/syllabus/chapters/:chapterId`, async ({ params, request, env, auth }) => {
    const chapterId = positiveIntIdSchema.parse(params.chapterId);
    const body = updateChapterSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).updateChapter(chapterId, body, auth);
    return jsonOk(data);
  });

  router.delete(`${BASE}/syllabus/chapters/:chapterId`, async ({ params, env, auth }) => {
    const chapterId = positiveIntIdSchema.parse(params.chapterId);
    const data = await new LearningService(env).deleteChapter(chapterId, auth);
    return jsonOk(data);
  });

  router.post(`${BASE}/syllabus/topics`, async ({ request, env, auth }) => {
    const body = createTopicSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).createTopic(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.patch(`${BASE}/syllabus/topics/:topicId`, async ({ params, request, env, auth }) => {
    const topicId = positiveIntIdSchema.parse(params.topicId);
    const body = updateTopicSchema.parse(await parseJsonBody(request));
    const data = await new LearningService(env).updateTopic(topicId, body, auth);
    return jsonOk(data);
  });

  router.delete(`${BASE}/syllabus/topics/:topicId`, async ({ params, env, auth }) => {
    const topicId = positiveIntIdSchema.parse(params.topicId);
    const data = await new LearningService(env).deleteTopic(topicId, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 6. Student Dashboard Feed
  // -------------------------------------------------------------------------
  router.get(`${BASE}/student/dashboard`, async ({ env, auth }) => {
    const data = await new LearningService(env).getStudentDashboard(auth);
    return jsonOk(data);
  });
}
