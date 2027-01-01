import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  assignPlanSchema,
  collectPaymentSchema,
  correctPaymentSchema,
  createDiscountSchema,
  createFollowupSchema,
  createInstallmentsSchema,
  createRefundSchema,
  createReminderSchema,
  createStructureSchema,
  listFollowupsQuerySchema,
  listOutstandingQuerySchema,
  listOverdueInstallmentsQuerySchema,
  listPaymentsQuerySchema,
  listPlansQuerySchema,
  listRemindersQuerySchema,
  listStructuresQuerySchema,
  positiveIntIdSchema,
  updateFollowupSchema,
  updateStructureSchema,
} from './schemas';
import { FeesService } from './service';

const BASE = '/api/v1/fees';

export function registerFeesRoutes(router: Router): void {
  // 1. Fee structures
  router.get(`${BASE}/structures`, async ({ query, env, auth }) => {
    const parsed = listStructuresQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new FeesService(env).listStructures(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/structures`, async ({ request, env, auth }) => {
    const body = createStructureSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).createStructure(body, auth), {}, 201);
  });

  router.patch(`${BASE}/structures/:structureId`, async ({ params, request, env, auth }) => {
    const structureId = positiveIntIdSchema.parse(params.structureId);
    const body = updateStructureSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).updateStructure(structureId, body, auth));
  });

  // 2. Enrollment fee plans
  router.get(`${BASE}/plans`, async ({ query, env, auth }) => {
    const parsed = listPlansQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new FeesService(env).listPlans(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/plans`, async ({ request, env, auth }) => {
    const body = assignPlanSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).assignPlan(body, auth), {}, 201);
  });

  // 3. Instalments
  router.get(`${BASE}/plans/:planId/installments`, async ({ params, env, auth }) => {
    const planId = positiveIntIdSchema.parse(params.planId);
    return jsonOk(await new FeesService(env).listInstallments(planId, auth));
  });

  router.post(`${BASE}/plans/:planId/installments`, async ({ params, request, env, auth }) => {
    const planId = positiveIntIdSchema.parse(params.planId);
    const body = createInstallmentsSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).createInstallments(planId, body, auth), {}, 201);
  });

  // 4. Discounts / concessions
  router.get(`${BASE}/plans/:planId/discounts`, async ({ params, env, auth }) => {
    const planId = positiveIntIdSchema.parse(params.planId);
    return jsonOk(await new FeesService(env).listDiscounts(planId, auth));
  });

  router.post(`${BASE}/plans/:planId/discounts`, async ({ params, request, env, auth }) => {
    const planId = positiveIntIdSchema.parse(params.planId);
    const body = createDiscountSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).addDiscount(planId, body, auth), {}, 201);
  });

  // 5. Payment collection and 6. payment history
  router.get(`${BASE}/payments`, async ({ query, env, auth }) => {
    const parsed = listPaymentsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new FeesService(env).listPayments(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/payments`, async ({ request, env, auth }) => {
    const body = collectPaymentSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).collectPayment(body, auth), {}, 201);
  });

  router.get(`${BASE}/payments/:paymentId`, async ({ params, env, auth }) => {
    const paymentId = positiveIntIdSchema.parse(params.paymentId);
    return jsonOk(await new FeesService(env).getPayment(paymentId, auth));
  });

  // 7. Receipt metadata is created with collection; explicit generation is admin-only and idempotent.
  router.get(`${BASE}/payments/:paymentId/receipt`, async ({ params, env, auth }) => {
    const paymentId = positiveIntIdSchema.parse(params.paymentId);
    return jsonOk(await new FeesService(env).getReceiptForPayment(paymentId, auth));
  });

  router.post(`${BASE}/payments/:paymentId/receipt`, async ({ params, env, auth }) => {
    const paymentId = positiveIntIdSchema.parse(params.paymentId);
    return jsonOk(await new FeesService(env).generateReceipt(paymentId, auth));
  });

  // 8. Outstanding balances & overdue installments
  router.get(`${BASE}/installments/overdue`, async ({ query, env, auth }) => {
    const parsed = listOverdueInstallmentsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new FeesService(env).listOverdueInstallments(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/payments/:paymentId/refund`, async ({ params, request, env, auth }) => {
    const paymentId = positiveIntIdSchema.parse(params.paymentId);
    const body = createRefundSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).refundPayment(paymentId, body, auth), {}, 201);
  });

  router.post(`${BASE}/payments/:paymentId/correct`, async ({ params, request, env, auth }) => {
    const paymentId = positiveIntIdSchema.parse(params.paymentId);
    const body = correctPaymentSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).correctPayment(paymentId, body, auth));
  });

  router.get(`${BASE}/outstanding`, async ({ query, env, auth }) => {
    const parsed = listOutstandingQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new FeesService(env).listOutstanding(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  // 9. Fee recovery follow-ups
  router.get(`${BASE}/followups`, async ({ query, env, auth }) => {
    const parsed = listFollowupsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new FeesService(env).listFollowups(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/followups`, async ({ request, env, auth }) => {
    const body = createFollowupSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).createFollowup(body, auth), {}, 201);
  });

  router.patch(`${BASE}/followups/:followupId`, async ({ params, request, env, auth }) => {
    const followupId = positiveIntIdSchema.parse(params.followupId);
    const body = updateFollowupSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).updateFollowup(followupId, body, auth));
  });

  // 10. Payment reminder events are queued here; Communication owns actual delivery.
  router.get(`${BASE}/reminders`, async ({ query, env, auth }) => {
    const parsed = listRemindersQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new FeesService(env).listReminders(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/reminders`, async ({ request, env, auth }) => {
    const body = createReminderSchema.parse(await parseJsonBody(request));
    return jsonOk(await new FeesService(env).createReminder(body, auth), {}, 201);
  });
}
