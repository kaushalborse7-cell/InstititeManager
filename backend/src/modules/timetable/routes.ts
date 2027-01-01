import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  cancelLectureSchema,
  checkConflictsSchema,
  createCalendarEventSchema,
  createLectureSchema,
  createRecurringLecturesSchema,
  dailyTimetableQuerySchema,
  listCalendarQuerySchema,
  listExamScheduleQuerySchema,
  listLecturesQuerySchema,
  positiveIntIdSchema,
  rescheduleLectureSchema,
  resourceScheduleQuerySchema,
  updateLectureSchema,
  weeklyTimetableQuerySchema,
} from './schemas';
import { TimetableService } from './service';

const BASE = '/api/v1/timetable';

function parseOptionalJsonBody(request: Request): Promise<unknown> {
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > 0) return parseJsonBody(request);
  return Promise.resolve(undefined);
}

export function registerTimetableRoutes(router: Router): void {
  // Static paths registered before /:lectureId
  router.get(`${BASE}/daily`, async ({ query, env, auth }) => {
    const parsed = dailyTimetableQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new TimetableService(env).getDailyTimetable(parsed, auth));
  });

  router.get(`${BASE}/weekly`, async ({ query, env, auth }) => {
    const parsed = weeklyTimetableQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new TimetableService(env).getWeeklyTimetable(parsed, auth));
  });

  router.get(`${BASE}/exams`, async ({ query, env, auth }) => {
    const parsed = listExamScheduleQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new TimetableService(env).listExamSchedule(parsed, auth));
  });

  router.post(`${BASE}/conflicts/check`, async ({ request, env, auth }) => {
    const body = checkConflictsSchema.parse(await parseJsonBody(request));
    return jsonOk(await new TimetableService(env).checkConflicts(body, auth));
  });

  router.get(`${BASE}/teachers/:teacherId/schedule`, async ({ params, query, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    const parsed = resourceScheduleQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new TimetableService(env).getTeacherSchedule(teacherId, parsed, auth));
  });

  router.get(`${BASE}/rooms/:roomId/schedule`, async ({ params, query, env, auth }) => {
    const roomId = positiveIntIdSchema.parse(params.roomId);
    const parsed = resourceScheduleQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new TimetableService(env).getRoomSchedule(roomId, parsed, auth));
  });

  // Academic calendar
  router.get(`${BASE}/calendar`, async ({ query, env }) => {
    const parsed = listCalendarQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new TimetableService(env).listCalendarEvents(parsed));
  });

  router.post(`${BASE}/calendar`, async ({ request, env, auth }) => {
    const body = createCalendarEventSchema.parse(await parseJsonBody(request));
    return jsonOk(await new TimetableService(env).createCalendarEvent(body, auth), {}, 201);
  });

  router.delete(`${BASE}/calendar/:eventId`, async ({ params, env, auth }) => {
    const eventId = positiveIntIdSchema.parse(params.eventId);
    return jsonOk(await new TimetableService(env).deleteCalendarEvent(eventId, auth));
  });

  // Lectures CRUD + recurring + reschedule + cancel
  router.post(`${BASE}/lectures/recurring`, async ({ request, env, auth }) => {
    const body = createRecurringLecturesSchema.parse(await parseJsonBody(request));
    return jsonOk(await new TimetableService(env).createRecurringLectures(body, auth), {}, 201);
  });

  router.get(`${BASE}/lectures`, async ({ query, env, auth }) => {
    const parsed = listLecturesQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new TimetableService(env).listLectures(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/lectures`, async ({ request, env, auth }) => {
    const body = createLectureSchema.parse(await parseJsonBody(request));
    return jsonOk(await new TimetableService(env).createLecture(body, auth), {}, 201);
  });

  router.get(`${BASE}/lectures/:lectureId`, async ({ params, env, auth }) => {
    const lectureId = positiveIntIdSchema.parse(params.lectureId);
    return jsonOk(await new TimetableService(env).getLecture(lectureId, auth));
  });

  router.patch(`${BASE}/lectures/:lectureId`, async ({ params, request, env, auth }) => {
    const lectureId = positiveIntIdSchema.parse(params.lectureId);
    const body = updateLectureSchema.parse(await parseJsonBody(request));
    return jsonOk(await new TimetableService(env).updateLecture(lectureId, body, auth));
  });

  router.post(`${BASE}/lectures/:lectureId/reschedule`, async ({ params, request, env, auth }) => {
    const lectureId = positiveIntIdSchema.parse(params.lectureId);
    const body = rescheduleLectureSchema.parse(await parseJsonBody(request));
    return jsonOk(await new TimetableService(env).rescheduleLecture(lectureId, body, auth));
  });

  router.post(`${BASE}/lectures/:lectureId/cancel`, async ({ params, request, env, auth }) => {
    const lectureId = positiveIntIdSchema.parse(params.lectureId);
    const body = cancelLectureSchema.parse(await parseOptionalJsonBody(request));
    return jsonOk(await new TimetableService(env).cancelLecture(lectureId, body, auth));
  });
}
