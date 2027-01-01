// HTTP route registration for Module 11 — Communication Management (/api/v1/communication).
// Static routes are registered before dynamic :id routes. Sensitive responses use Cache-Control: no-store.

import { jsonError, jsonOk, parseJsonBody, type Router } from '../../core';
import {
  actionReasonSchema,
  attendanceAlertsQuerySchema,
  confirmSentSchema,
  createFeeRemindersSchema,
  createManualMessageSchema,
  createNoticeSchema,
  createPtmBookingSchema,
  createPtmSchema,
  createPtmSlotSchema,
  createReminderSchema,
  createTemplateSchema,
  feeRemindersQuerySchema,
  generatePtmSlotsSchema,
  historyQuerySchema,
  inboxQuerySchema,
  noticeRecipientsQuerySchema,
  noticesQuerySchema,
  positiveIntId,
  previewMessageOverrideSchema,
  previewTemplateSchema,
  ptmBookingsQuerySchema,
  ptmQuerySchema,
  publishNoticeSchema,
  queueQuerySchema,
  remindersQuerySchema,
  reschedulePtmBookingSchema,
  resultNotificationsQuerySchema,
  templatesQuerySchema,
  updateNoticeSchema,
  updatePtmSchema,
  updateRecipientPhoneSchema,
  updateReminderSchema,
  updateTemplateSchema,
} from './schemas';
import { CommunicationService } from './service';

function jsonNoStore<T>(data: T, meta: Record<string, unknown> = {}, status = 200): Response {
  return new Response(JSON.stringify({ data, meta }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function runNoStore<T>(fn: () => Promise<T>): Promise<Response> {
  try {
    return jsonNoStore(await fn());
  } catch (err) {
    const resp = jsonError(err);
    const headers = new Headers(resp.headers);
    headers.set('Cache-Control', 'no-store');
    return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
  }
}

function queryObj(searchParams: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of searchParams.entries()) out[k] = v;
  return out;
}

export function registerCommunicationRoutes(router: Router): void {
  const base = '/api/v1/communication';

  // Overview & Queue
  router.get(`${base}/summary`, async ({ env, auth }) => {
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getSummary(auth));
  });

  router.get(`${base}/queue/summary`, async ({ env, auth }) => {
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getQueueSummary(auth));
  });

  router.get(`${base}/queue`, async ({ env, auth, query }) => {
    const parsed = queueQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listQueue(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  // Manual WhatsApp Click-to-Chat Lifecycle
  router.post(`${base}/messages`, async ({ env, auth, request }) => {
    const body = createManualMessageSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    const result = await svc.createManualMessage(auth, body);
    return jsonOk(result, {}, result.deduplicated ? 200 : 201);
  });

  router.get(`${base}/messages/:messageId`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.messageId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getManualMessage(auth, id));
  });

  router.post(`${base}/messages/:messageId/preview`, async ({ env, auth, params, request }) =>
    runNoStore(async () => {
      const id = positiveIntId.parse(params.messageId);
      const raw = await request.text();
      const parsed = raw.trim() ? previewMessageOverrideSchema.parse(JSON.parse(raw)) : {};
      const svc = new CommunicationService(env.DB);
      return svc.previewManualMessage(auth, id, parsed.messageBody);
    }),
  );

  router.post(`${base}/messages/:messageId/whatsapp-link`, async ({ env, auth, params }) =>
    runNoStore(async () => {
      const id = positiveIntId.parse(params.messageId);
      const svc = new CommunicationService(env.DB);
      return svc.generateWhatsAppLink(auth, id);
    }),
  );

  router.post(`${base}/messages/:messageId/recipient-phone`, async ({ env, auth, params, request }) =>
    runNoStore(async () => {
      const id = positiveIntId.parse(params.messageId);
      const body = updateRecipientPhoneSchema.parse(await parseJsonBody(request));
      const svc = new CommunicationService(env.DB);
      return svc.updateRecipientPhone(auth, id, body);
    }),
  );

  router.post(`${base}/messages/:messageId/confirm-sent`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.messageId);
    const raw = await request.text();
    const parsed = raw.trim() ? confirmSentSchema.parse(JSON.parse(raw)) : {};
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.confirmManualSent(auth, id, parsed.expectedVersion, parsed.note));
  });

  router.post(`${base}/messages/:messageId/skip`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.messageId);
    const { reason } = actionReasonSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.skipManualMessage(auth, id, reason));
  });

  router.post(`${base}/messages/:messageId/fail`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.messageId);
    const { reason } = actionReasonSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.failManualMessage(auth, id, reason));
  });

  router.post(`${base}/messages/:messageId/retry`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.messageId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.retryManualMessage(auth, id));
  });

  router.post(`${base}/messages/:messageId/cancel`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.messageId);
    const { reason } = actionReasonSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.cancelManualMessage(auth, id, reason));
  });

  // Source Views (read-only over Modules 07, 09, Fees) & Fee Reminder Queue
  router.get(`${base}/attendance-alerts`, async ({ env, auth, query }) => {
    const parsed = attendanceAlertsQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listAttendanceAlerts(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${base}/result-notifications`, async ({ env, auth, query }) => {
    const parsed = resultNotificationsQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listResultNotifications(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${base}/fee-reminders`, async ({ env, auth, query }) => {
    const parsed = feeRemindersQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listFeeReminders(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.post(`${base}/fee-reminders`, async ({ env, auth, request }) => {
    const body = createFeeRemindersSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.createFeeReminders(auth, body), {}, 201);
  });

  // Notices & Batch Broadcast Queue
  router.get(`${base}/notices`, async ({ env, auth, query }) => {
    const parsed = noticesQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listNotices(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.post(`${base}/notices`, async ({ env, auth, request }) => {
    const body = createNoticeSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.createNotice(auth, body), {}, 201);
  });

  router.get(`${base}/notices/:noticeId/recipients`, async ({ env, auth, params, query }) => {
    const id = positiveIntId.parse(params.noticeId);
    const parsed = noticeRecipientsQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listNoticeRecipients(auth, id, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${base}/notices/:noticeId/progress`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.noticeId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getNoticeProgress(auth, id));
  });

  router.get(`${base}/notices/:noticeId/next-recipient`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.noticeId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getNextNoticeRecipient(auth, id));
  });

  router.post(`${base}/notices/:noticeId/publish`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.noticeId);
    const raw = await request.text();
    const parsed = publishNoticeSchema.parse(raw.trim() ? JSON.parse(raw) : {});
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.publishNotice(auth, id, parsed));
  });

  router.post(`${base}/notices/:noticeId/archive`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.noticeId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.archiveNotice(auth, id));
  });

  router.get(`${base}/notices/:noticeId`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.noticeId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getNotice(auth, id));
  });

  router.put(`${base}/notices/:noticeId`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.noticeId);
    const body = updateNoticeSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.updateNotice(auth, id, body));
  });

  // Notification Templates
  router.get(`${base}/templates`, async ({ env, auth, query }) => {
    const parsed = templatesQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listTemplates(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.post(`${base}/templates`, async ({ env, auth, request }) => {
    const body = createTemplateSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.createTemplate(auth, body), {}, 201);
  });

  router.post(`${base}/templates/:templateId/preview`, async ({ env, auth, params, request }) =>
    runNoStore(async () => {
      const id = positiveIntId.parse(params.templateId);
      const body = previewTemplateSchema.parse(await parseJsonBody(request));
      const svc = new CommunicationService(env.DB);
      return svc.previewTemplate(auth, id, body.variables);
    }),
  );

  router.get(`${base}/templates/:templateId`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.templateId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getTemplate(auth, id));
  });

  router.put(`${base}/templates/:templateId`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.templateId);
    const body = updateTemplateSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.updateTemplate(auth, id, body));
  });

  // PTM Events, Slots & Bookings (static /ptm/bookings BEFORE /ptm/:ptmId!)
  router.post(`${base}/ptm/bookings`, async ({ env, auth, request }) => {
    const body = createPtmBookingSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.createPtmBooking(auth, body), {}, 201);
  });

  router.patch(`${base}/ptm/bookings/:bookingId/reschedule`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.bookingId);
    const body = reschedulePtmBookingSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.reschedulePtmBooking(auth, id, body.newSlotId, body.reason));
  });

  router.post(`${base}/ptm/bookings/:bookingId/cancel`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.bookingId);
    const { reason } = actionReasonSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.cancelPtmBooking(auth, id, reason));
  });

  router.post(`${base}/ptm/bookings/:bookingId/complete`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.bookingId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.completePtmBooking(auth, id));
  });

  router.get(`${base}/ptm`, async ({ env, auth, query }) => {
    const parsed = ptmQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listPtmEvents(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.post(`${base}/ptm`, async ({ env, auth, request }) => {
    const body = createPtmSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.createPtmEvent(auth, body), {}, 201);
  });

  router.post(`${base}/ptm/:ptmId/cancel`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.ptmId);
    const { reason } = actionReasonSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.cancelPtmEvent(auth, id, reason));
  });

  router.get(`${base}/ptm/:ptmId/slots`, async ({ env, auth, params, query }) => {
    const id = positiveIntId.parse(params.ptmId);
    const teacherId = query.get('teacherId') ? positiveIntId.parse(query.get('teacherId')) : undefined;
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.listPtmSlots(auth, id, teacherId));
  });

  router.post(`${base}/ptm/:ptmId/slots`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.ptmId);
    const body = createPtmSlotSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.createPtmSlot(auth, id, body), {}, 201);
  });

  router.post(`${base}/ptm/:ptmId/generate-slots`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.ptmId);
    const body = generatePtmSlotsSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.generatePtmSlots(auth, id, body), {}, 201);
  });

  router.get(`${base}/ptm/:ptmId/bookings`, async ({ env, auth, params, query }) => {
    const id = positiveIntId.parse(params.ptmId);
    const parsed = ptmBookingsQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listPtmBookings(auth, id, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${base}/ptm/:ptmId`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.ptmId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getPtmEvent(auth, id));
  });

  router.put(`${base}/ptm/:ptmId`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.ptmId);
    const body = updatePtmSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.updatePtmEvent(auth, id, body));
  });

  // Scheduled Reminders
  router.get(`${base}/reminders`, async ({ env, auth, query }) => {
    const parsed = remindersQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listReminders(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.post(`${base}/reminders`, async ({ env, auth, request }) => {
    const body = createReminderSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    const result = await svc.createReminder(auth, body);
    return jsonOk(result, {}, result.deduplicated ? 200 : 201);
  });

  router.patch(`${base}/reminders/:reminderId`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.reminderId);
    const body = updateReminderSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.updateReminder(auth, id, body));
  });

  router.post(`${base}/reminders/:reminderId/cancel`, async ({ env, auth, params, request }) => {
    const id = positiveIntId.parse(params.reminderId);
    const { reason } = actionReasonSchema.parse(await parseJsonBody(request));
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.cancelReminder(auth, id, reason));
  });

  // Unified History
  router.get(`${base}/history`, async ({ env, auth, query }) => {
    const parsed = historyQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listHistory(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${base}/history/:notificationId`, async ({ env, auth, params, query }) => {
    const id = positiveIntId.parse(params.notificationId);
    const source = query.get('recordSource') === 'provider_event' ? 'provider_event' : 'manual_dispatch';
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getHistoryItem(auth, id, source));
  });

  // In-App Notification Inbox (static routes BEFORE :notificationId)
  router.get(`${base}/inbox/unread-count`, async ({ env, auth }) => {
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.getUnreadInboxCount(auth));
  });

  router.patch(`${base}/inbox/read-all`, async ({ env, auth }) => {
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.markAllInboxRead(auth));
  });

  router.get(`${base}/inbox`, async ({ env, auth, query }) => {
    const parsed = inboxQuerySchema.parse(queryObj(query));
    const svc = new CommunicationService(env.DB);
    const result = await svc.listInbox(auth, parsed);
    return jsonOk(result.items, { ...result.meta });
  });

  router.patch(`${base}/inbox/:notificationId/read`, async ({ env, auth, params }) => {
    const id = positiveIntId.parse(params.notificationId);
    const svc = new CommunicationService(env.DB);
    return jsonOk(await svc.markInboxRead(auth, id));
  });
}
