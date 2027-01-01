import { z } from 'zod';
import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  allocateRoomSchema,
  allocateStudentSchema,
  createAcademicYearSchema,
  createBatchSchema,
  createCourseSchema,
  createRoomSchema,
  createSubjectSchema,
  listAcademicYearsQuerySchema,
  listBatchStudentsQuerySchema,
  listBatchesQuerySchema,
  listCoursesQuerySchema,
  listRoomAllocationsQuerySchema,
  listRoomsQuerySchema,
  listSubjectsQuerySchema,
  positiveIntIdSchema,
  transferStudentSchema,
  updateAcademicYearSchema,
  updateBatchSchema,
  updateCourseSchema,
  updateRoomSchema,
  updateSubjectSchema,
} from './schemas';
import { BatchesService } from './service';

const BASE = '/api/v1/batches';

export function registerBatchesRoutes(router: Router): void {
  // 1. Batch creation and seat availability.
  router.get(BASE, async ({ query, env, auth }) => {
    const parsed = listBatchesQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new BatchesService(env).listBatches(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(BASE, async ({ request, env, auth }) => {
    const body = createBatchSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).createBatch(body, auth), {}, 201);
  });

  router.patch(`${BASE}/:batchId`, async ({ params, request, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const body = updateBatchSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).updateBatch(batchId, body, auth));
  });

  // 2. Class management (course master records).
  router.get(`${BASE}/courses`, async ({ query, env, auth }) => {
    const parsed = listCoursesQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new BatchesService(env).listCourses(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/courses`, async ({ request, env, auth }) => {
    const body = createCourseSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).createCourse(body, auth), {}, 201);
  });

  router.patch(`${BASE}/courses/:courseId`, async ({ params, request, env, auth }) => {
    const courseId = positiveIntIdSchema.parse(params.courseId);
    const body = updateCourseSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).updateCourse(courseId, body, auth));
  });

  router.get(`${BASE}/courses/:courseId/subjects`, async ({ params, env, auth }) => {
    const courseId = positiveIntIdSchema.parse(params.courseId);
    return jsonOk(await new BatchesService(env).listCourseSubjects(courseId, auth));
  });

  router.post(`${BASE}/courses/:courseId/subjects`, async ({ params, request, env, auth }) => {
    const courseId = positiveIntIdSchema.parse(params.courseId);
    const body = zSubjectIdSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).addCourseSubject(courseId, body.subjectId, auth), {}, 201);
  });

  router.delete(`${BASE}/courses/:courseId/subjects/:subjectId`, async ({ params, env, auth }) => {
    const courseId = positiveIntIdSchema.parse(params.courseId);
    const subjectId = positiveIntIdSchema.parse(params.subjectId);
    return jsonOk(await new BatchesService(env).removeCourseSubject(courseId, subjectId, auth));
  });

  // 3. Subject master and batch subject assignment.
  router.get(`${BASE}/subjects`, async ({ query, env, auth }) => {
    const parsed = listSubjectsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new BatchesService(env).listSubjects(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/subjects`, async ({ request, env, auth }) => {
    const body = createSubjectSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).createSubject(body, auth), {}, 201);
  });

  router.patch(`${BASE}/subjects/:subjectId`, async ({ params, request, env, auth }) => {
    const subjectId = positiveIntIdSchema.parse(params.subjectId);
    const body = updateSubjectSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).updateSubject(subjectId, body, auth));
  });

  router.get(`${BASE}/:batchId/subjects`, async ({ params, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    return jsonOk(await new BatchesService(env).listBatchSubjects(batchId, auth));
  });

  router.post(`${BASE}/:batchId/subjects`, async ({ params, request, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const body = zSubjectIdSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).addBatchSubject(batchId, body.subjectId, auth), {}, 201);
  });

  router.delete(`${BASE}/:batchId/subjects/:subjectId`, async ({ params, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const subjectId = positiveIntIdSchema.parse(params.subjectId);
    return jsonOk(await new BatchesService(env).removeBatchSubject(batchId, subjectId, auth));
  });

  // 4. Classroom management and capacity.
  router.get(`${BASE}/rooms`, async ({ query, env, auth }) => {
    const parsed = listRoomsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new BatchesService(env).listRooms(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/rooms`, async ({ request, env, auth }) => {
    const body = createRoomSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).createRoom(body, auth), {}, 201);
  });

  router.patch(`${BASE}/rooms/:roomId`, async ({ params, request, env, auth }) => {
    const roomId = positiveIntIdSchema.parse(params.roomId);
    const body = updateRoomSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).updateRoom(roomId, body, auth));
  });

  // 5. Room number allocation attaches a classroom to a scheduled lecture.
  router.get(`${BASE}/rooms/:roomId/allocations`, async ({ params, query, env, auth }) => {
    const roomId = positiveIntIdSchema.parse(params.roomId);
    const parsed = listRoomAllocationsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new BatchesService(env).listRoomAllocations(roomId, parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/rooms/:roomId/allocations`, async ({ params, request, env, auth }) => {
    const roomId = positiveIntIdSchema.parse(params.roomId);
    const body = allocateRoomSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).allocateRoom(roomId, body, auth));
  });

  // 7. Student allocation and roster.
  router.get(`${BASE}/:batchId/students`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = listBatchStudentsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new BatchesService(env).listBatchStudents(batchId, parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/:batchId/students`, async ({ params, request, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const body = allocateStudentSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).allocateStudent(batchId, body, auth), {}, 201);
  });

  router.get(`${BASE}/:batchId/teachers`, async ({ params, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    return jsonOk(await new BatchesService(env).listBatchTeachers(batchId, auth));
  });

  router.post(
    `${BASE}/:batchId/students/:enrollmentId/transfer`,
    async ({ params, request, env, auth }) => {
      const batchId = positiveIntIdSchema.parse(params.batchId);
      const enrollmentId = positiveIntIdSchema.parse(params.enrollmentId);
      const body = transferStudentSchema.parse(await parseJsonBody(request));
      return jsonOk(await new BatchesService(env).transferStudent(batchId, enrollmentId, body, auth));
    },
  );

  // 8. Academic year management.
  router.get(`${BASE}/academic-years`, async ({ query, env, auth }) => {
    const parsed = listAcademicYearsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new BatchesService(env).listAcademicYears(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/academic-years`, async ({ request, env, auth }) => {
    const body = createAcademicYearSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).createAcademicYear(body, auth), {}, 201);
  });

  router.patch(`${BASE}/academic-years/:academicYearId`, async ({ params, request, env, auth }) => {
    const academicYearId = positiveIntIdSchema.parse(params.academicYearId);
    const body = updateAcademicYearSchema.parse(await parseJsonBody(request));
    return jsonOk(await new BatchesService(env).updateAcademicYear(academicYearId, body, auth));
  });

  router.get(`${BASE}/:batchId`, async ({ params, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    return jsonOk(await new BatchesService(env).getBatch(batchId, auth));
  });
}

const zSubjectIdSchema = z.object({
  subjectId: positiveIntIdSchema,
});
