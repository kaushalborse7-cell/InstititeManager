import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  addDocumentSchema,
  assignBatchSchema,
  guardianInputSchema,
  listHistoryQuerySchema,
  listStudentsQuerySchema,
  positiveIntIdSchema,
  transferBatchSchema,
  updateGuardianSchema,
  updateLoginStatusSchema,
  updateStudentProfileSchema,
  updateStudentStatusSchema,
  withdrawStudentSchema,
} from './schemas';
import { StudentsService } from './service';

const BASE = '/api/v1/students';

export function registerStudentsRoutes(router: Router): void {
  router.get(`${BASE}/me`, async ({ env, auth }) => {
    return jsonOk(await new StudentsService(env).getOwnProfile(auth));
  });

  router.get(BASE, async ({ query, env, auth }) => {
    const parsed = listStudentsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new StudentsService(env).list(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.get(`${BASE}/:studentId`, async ({ params, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    return jsonOk(await new StudentsService(env).get(studentId, auth));
  });

  router.patch(`${BASE}/:studentId/profile`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const body = updateStudentProfileSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).updateProfile(studentId, body, auth));
  });

  router.get(`${BASE}/:studentId/login`, async ({ params, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const student = await new StudentsService(env).get(studentId, auth);
    return jsonOk(student.login);
  });

  router.patch(`${BASE}/:studentId/login`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const body = updateLoginStatusSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).updateLoginStatus(studentId, body, auth));
  });

  router.get(`${BASE}/:studentId/academics`, async ({ params, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const profile = await new StudentsService(env).get(studentId, auth);
    return jsonOk(profile.academicRecords);
  });

  router.get(`${BASE}/:studentId/guardians`, async ({ params, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const profile = await new StudentsService(env).get(studentId, auth);
    return jsonOk({
      items: profile.guardians,
      primaryWhatsappNumber: profile.primaryWhatsappNumber,
      whatsappNotificationsEnabled: profile.whatsappNotificationsEnabled,
    });
  });

  router.post(`${BASE}/:studentId/guardians`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const body = guardianInputSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).addGuardian(studentId, body, auth), {}, 201);
  });

  router.patch(`${BASE}/:studentId/guardians/:guardianId`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const guardianId = positiveIntIdSchema.parse(params.guardianId);
    const body = updateGuardianSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).updateGuardian(studentId, guardianId, body, auth));
  });

  router.get(`${BASE}/:studentId/documents`, async ({ params, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    return jsonOk(await new StudentsService(env).listDocuments(studentId, auth));
  });

  router.post(`${BASE}/:studentId/documents`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const body = addDocumentSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).addDocument(studentId, body, auth), {}, 201);
  });

  router.delete(`${BASE}/documents/:documentId`, async ({ params, query, env, auth }) => {
    const documentId = positiveIntIdSchema.parse(params.documentId);
    const reason = query.get('reason')?.trim() || null;
    return jsonOk(await new StudentsService(env).deleteDocument(documentId, reason, auth));
  });

  router.patch(`${BASE}/:studentId/status`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const body = updateStudentStatusSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).updateStudentStatus(studentId, body, auth));
  });

  router.get(`${BASE}/:studentId/history`, async ({ params, query, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const parsed = listHistoryQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new StudentsService(env).listHistory(studentId, parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/:studentId/enrollments`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const body = assignBatchSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).assignBatch(studentId, body, auth), {}, 201);
  });

  router.post(
    `${BASE}/:studentId/enrollments/:enrollmentId/transfer`,
    async ({ params, request, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const enrollmentId = positiveIntIdSchema.parse(params.enrollmentId);
      const body = transferBatchSchema.parse(await parseJsonBody(request));
      return jsonOk(await new StudentsService(env).transferBatch(studentId, enrollmentId, body, auth));
    },
  );

  router.post(`${BASE}/:studentId/withdraw`, async ({ params, request, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const body = withdrawStudentSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StudentsService(env).withdrawStudent(studentId, body, auth));
  });
}
