import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  correctRecordSchema,
  createLeaveSchema,
  createSessionSchema,
  decideLeaveSchema,
  finalizeSessionSchema,
  lateEntrySchema,
  lateSummaryQuerySchema,
  listAlertsQuerySchema,
  listLeavesQuerySchema,
  listSessionsQuerySchema,
  positiveIntIdSchema,
  registerQuerySchema,
  saveDraftSchema,
  updateRulesSchema,
} from './schemas';
import { AttendanceService } from './service';

const BASE = '/api/v1/attendance';

export function registerAttendanceRoutes(router: Router): void {
  // 1. Daily Attendance (Draft & Finalize)
  router.get(`${BASE}/sessions`, async ({ query, env, auth }) => {
    const parsed = listSessionsQuerySchema.parse(Object.fromEntries(query.entries()));
    const service = new AttendanceService(env);
    const result = await service.listSessions(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.get(`${BASE}/sessions/:sessionId/roster`, async ({ params, env, auth }) => {
    const sessionId = positiveIntIdSchema.parse(params.sessionId);
    const service = new AttendanceService(env);
    const result = await service.getSessionRoster(sessionId, auth);
    return jsonOk(result);
  });

  router.post(`${BASE}/sessions`, async ({ request, env, auth }) => {
    const body = createSessionSchema.parse(await parseJsonBody(request));
    const service = new AttendanceService(env);
    const session = await service.createSession(body, auth);
    return jsonOk(session, {}, 201);
  });

  router.put(`${BASE}/sessions/:sessionId/draft`, async ({ params, request, env, auth }) => {
    const sessionId = positiveIntIdSchema.parse(params.sessionId);
    const body = saveDraftSchema.parse(await parseJsonBody(request));
    const service = new AttendanceService(env);
    const result = await service.saveDraft(sessionId, body, auth);
    return jsonOk(result);
  });

  router.post(`${BASE}/sessions/:sessionId/finalize`, async ({ params, request, env, auth }) => {
    const sessionId = positiveIntIdSchema.parse(params.sessionId);
    let rawBody: unknown = undefined;
    const contentLength = request.headers.get('content-length');
    if (contentLength && Number(contentLength) > 0) {
      rawBody = await parseJsonBody(request);
    }
    const body = finalizeSessionSchema.parse(rawBody);
    const service = new AttendanceService(env);
    const result = await service.finalizeSession(sessionId, body, auth);
    return jsonOk(result);
  });

  // 2. Attendance Register (History & Corrections)
  router.get(`${BASE}/register`, async ({ query, env, auth }) => {
    const parsed = registerQuerySchema.parse(Object.fromEntries(query.entries()));
    const service = new AttendanceService(env);
    const result = await service.getRegister(parsed, auth);
    return jsonOk({ items: result.items, summary: result.summary }, result.meta);
  });

  router.patch(`${BASE}/records/:recordId/correct`, async ({ params, request, env, auth }) => {
    const recordId = positiveIntIdSchema.parse(params.recordId);
    const body = correctRecordSchema.parse(await parseJsonBody(request));
    const service = new AttendanceService(env);
    const updated = await service.correctRecord(recordId, body, auth);
    return jsonOk(updated);
  });

  // 3. Leave & Exceptions
  router.get(`${BASE}/leaves`, async ({ query, env, auth }) => {
    const parsed = listLeavesQuerySchema.parse(Object.fromEntries(query.entries()));
    const service = new AttendanceService(env);
    const result = await service.listLeaves(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/leaves`, async ({ request, env, auth }) => {
    const body = createLeaveSchema.parse(await parseJsonBody(request));
    const service = new AttendanceService(env);
    const created = await service.createLeave(body, auth);
    return jsonOk(created, {}, 201);
  });

  router.patch(`${BASE}/leaves/:leaveId/decision`, async ({ params, request, env, auth }) => {
    const leaveId = positiveIntIdSchema.parse(params.leaveId);
    const body = decideLeaveSchema.parse(await parseJsonBody(request));
    const service = new AttendanceService(env);
    const updated = await service.decideLeave(leaveId, body, auth);
    return jsonOk(updated);
  });

  // 4. Late Entry Tracking
  router.patch(`${BASE}/records/:recordId/late-entry`, async ({ params, request, env, auth }) => {
    const recordId = positiveIntIdSchema.parse(params.recordId);
    const body = lateEntrySchema.parse(await parseJsonBody(request));
    const service = new AttendanceService(env);
    const result = await service.recordLateEntry(recordId, body, auth);
    return jsonOk(result);
  });

  router.get(`${BASE}/late-summary`, async ({ query, env, auth }) => {
    const parsed = lateSummaryQuerySchema.parse(Object.fromEntries(query.entries()));
    const service = new AttendanceService(env);
    const result = await service.getLateSummary(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  // 5. Absence Alerts (Status & Suppression Log)
  router.get(`${BASE}/alerts`, async ({ query, env, auth }) => {
    const parsed = listAlertsQuerySchema.parse(Object.fromEntries(query.entries()));
    const service = new AttendanceService(env);
    const result = await service.listAlerts(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/alerts/:eventId/retry`, async ({ params, env, auth }) => {
    const eventId = positiveIntIdSchema.parse(params.eventId);
    const service = new AttendanceService(env);
    const result = await service.retryAlert(eventId, auth);
    return jsonOk(result);
  });

  // 6. Attendance Rules
  router.get(`${BASE}/rules`, async ({ query, env }) => {
    const branchIdRaw = query.get('branchId');
    const branchId = branchIdRaw ? positiveIntIdSchema.parse(branchIdRaw) : undefined;
    const service = new AttendanceService(env);
    const rules = await service.getRules(branchId);
    return jsonOk(rules);
  });

  router.put(`${BASE}/rules`, async ({ request, env, auth }) => {
    const body = updateRulesSchema.parse(await parseJsonBody(request));
    const service = new AttendanceService(env);
    const rules = await service.updateRules(body, auth);
    return jsonOk(rules);
  });
}
