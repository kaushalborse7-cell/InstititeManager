import { jsonOk, parseJsonBody, type Router } from "../../core";
import {
  addDocumentSchema,
  cancelAdmissionSchema,
  confirmAdmissionSchema,
  createAdmissionFormSchema,
  createDemoSchema,
  createEnquirySchema,
  createEnrollmentSchema,
  createFollowupSchema,
  createRegistrationSchema,
  deleteDocumentSchema,
  guardianInputSchema,
  listAdmissionFormsQuerySchema,
  listBatchAvailabilityQuerySchema,
  listDemosQuerySchema,
  listEnquiriesQuerySchema,
  listEnrollmentsQuerySchema,
  listFollowupsQuerySchema,
  listRegistrationsQuerySchema,
  positiveIntIdSchema,
  transferEnrollmentSchema,
  updateAdmissionFormSchema,
  updateDemoSchema,
  updateEnquirySchema,
  updateEnrollmentStatusSchema,
  updateFollowupSchema,
  updateGuardianSchema,
  updateRegistrationSchema,
  verifyDocumentSchema,
} from "./schemas";
import { AdmissionsService } from "./service";

const BASE = "/api/v1/admissions";

function parseOptionalJsonBody(request: Request): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > 0) {
    return parseJsonBody(request);
  }
  return Promise.resolve(undefined);
}

export function registerAdmissionsRoutes(router: Router): void {
  // -------------------------------------------------------------------------
  // Pipeline Overview (static path registered before /:admissionId)
  // -------------------------------------------------------------------------
  router.get(`${BASE}/overview`, async ({ env, auth }) => {
    const data = await new AdmissionsService(env).getOverview(auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 1. Admission Enquiries
  // -------------------------------------------------------------------------
  router.get(`${BASE}/enquiries`, async ({ query, env, auth }) => {
    const parsed = listEnquiriesQuerySchema.parse(
      Object.fromEntries(query.entries()),
    );
    const result = await new AdmissionsService(env).listEnquiries(parsed, auth);
    return jsonOk(
      { items: result.items, statusCounts: result.statusCounts },
      result.meta,
    );
  });

  router.post(`${BASE}/enquiries`, async ({ request, env, auth }) => {
    const body = createEnquirySchema.parse(await parseJsonBody(request));
    const data = await new AdmissionsService(env).createEnquiry(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.get(`${BASE}/enquiries/:enquiryId`, async ({ params, env, auth }) => {
    const enquiryId = positiveIntIdSchema.parse(params.enquiryId);
    const data = await new AdmissionsService(env).getEnquiry(enquiryId, auth);
    return jsonOk(data);
  });

  router.patch(
    `${BASE}/enquiries/:enquiryId`,
    async ({ params, request, env, auth }) => {
      const enquiryId = positiveIntIdSchema.parse(params.enquiryId);
      const body = updateEnquirySchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).updateEnquiry(
        enquiryId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.delete(
    `${BASE}/enquiries/:enquiryId`,
    async ({ params, query, env, auth }) => {
      const enquiryId = positiveIntIdSchema.parse(params.enquiryId);
      const reason = query.get("reason")?.trim() || null;
      const data = await new AdmissionsService(env).closeEnquiry(
        enquiryId,
        reason,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 2. Enquiry Follow-ups
  // -------------------------------------------------------------------------
  router.get(`${BASE}/followups`, async ({ query, env, auth }) => {
    const parsed = listFollowupsQuerySchema.parse(
      Object.fromEntries(query.entries()),
    );
    const result = await new AdmissionsService(env).listFollowups(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(
    `${BASE}/enquiries/:enquiryId/followups`,
    async ({ params, request, env, auth }) => {
      const enquiryId = positiveIntIdSchema.parse(params.enquiryId);
      const body = createFollowupSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).createFollowup(
        enquiryId,
        body,
        auth,
      );
      return jsonOk(data, {}, 201);
    },
  );

  router.patch(
    `${BASE}/followups/:followupId`,
    async ({ params, request, env, auth }) => {
      const followupId = positiveIntIdSchema.parse(params.followupId);
      const body = updateFollowupSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).updateFollowup(
        followupId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 3. Demo Lecture Booking
  // -------------------------------------------------------------------------
  router.get(`${BASE}/demos`, async ({ query, env, auth }) => {
    const parsed = listDemosQuerySchema.parse(
      Object.fromEntries(query.entries()),
    );
    const result = await new AdmissionsService(env).listDemos(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/demos`, async ({ request, env, auth }) => {
    const body = createDemoSchema.parse(await parseJsonBody(request));
    const data = await new AdmissionsService(env).createDemo(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.patch(
    `${BASE}/demos/:demoId`,
    async ({ params, request, env, auth }) => {
      const demoId = positiveIntIdSchema.parse(params.demoId);
      const body = updateDemoSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).updateDemo(
        demoId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 4. Student Registration & Guardians
  // -------------------------------------------------------------------------
  router.get(`${BASE}/registrations`, async ({ query, env, auth }) => {
    const parsed = listRegistrationsQuerySchema.parse(
      Object.fromEntries(query.entries()),
    );
    const result = await new AdmissionsService(env).listRegistrations(
      parsed,
      auth,
    );
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/registrations`, async ({ request, env, auth }) => {
    const body = createRegistrationSchema.parse(await parseJsonBody(request));
    const data = await new AdmissionsService(env).createRegistration(
      body,
      auth,
    );
    return jsonOk(data, {}, 201);
  });

  router.get(
    `${BASE}/registrations/:studentId`,
    async ({ params, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const data = await new AdmissionsService(env).getRegistration(
        studentId,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.patch(
    `${BASE}/registrations/:studentId`,
    async ({ params, request, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const body = updateRegistrationSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).updateRegistration(
        studentId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.post(
    `${BASE}/registrations/:studentId/guardians`,
    async ({ params, request, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const body = guardianInputSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).addGuardian(
        studentId,
        body,
        auth,
      );
      return jsonOk(data, {}, 201);
    },
  );

  router.patch(
    `${BASE}/registrations/:studentId/guardians/:guardianId`,
    async ({ params, request, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const guardianId = positiveIntIdSchema.parse(params.guardianId);
      const body = updateGuardianSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).updateGuardian(
        studentId,
        guardianId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 5. Admission Forms
  // -------------------------------------------------------------------------
  router.get(`${BASE}/forms`, async ({ query, env, auth }) => {
    const parsed = listAdmissionFormsQuerySchema.parse(
      Object.fromEntries(query.entries()),
    );
    const result = await new AdmissionsService(env).listAdmissionForms(
      parsed,
      auth,
    );
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/forms`, async ({ request, env, auth }) => {
    const body = createAdmissionFormSchema.parse(await parseJsonBody(request));
    const data = await new AdmissionsService(env).createAdmissionForm(
      body,
      auth,
    );
    return jsonOk(data, {}, 201);
  });

  router.get(`${BASE}/forms/:admissionId`, async ({ params, env, auth }) => {
    const admissionId = positiveIntIdSchema.parse(params.admissionId);
    const data = await new AdmissionsService(env).getAdmissionForm(
      admissionId,
      auth,
    );
    return jsonOk(data);
  });

  router.patch(
    `${BASE}/forms/:admissionId`,
    async ({ params, request, env, auth }) => {
      const admissionId = positiveIntIdSchema.parse(params.admissionId);
      const body = updateAdmissionFormSchema.parse(
        await parseJsonBody(request),
      );
      const data = await new AdmissionsService(env).updateAdmissionForm(
        admissionId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 6. Document Collection
  // -------------------------------------------------------------------------
  router.get(
    `${BASE}/students/:studentId/documents`,
    async ({ params, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const data = await new AdmissionsService(env).listDocuments(
        studentId,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.post(
    `${BASE}/students/:studentId/documents`,
    async ({ params, request, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const body = addDocumentSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).addDocument(
        studentId,
        body,
        auth,
      );
      return jsonOk(data, {}, 201);
    },
  );

  router.delete(
    `${BASE}/documents/:documentId`,
    async ({ params, request, env, auth }) => {
      const documentId = positiveIntIdSchema.parse(params.documentId);
      const rawBody = await parseOptionalJsonBody(request);
      const body = deleteDocumentSchema.parse(rawBody);
      const data = await new AdmissionsService(env).deleteDocument(
        documentId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.patch(
    `${BASE}/documents/:documentId/verify`,
    async ({ params, request, env, auth }) => {
      const documentId = positiveIntIdSchema.parse(params.documentId);
      const body = verifyDocumentSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).verifyDocument(
        documentId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 7. Batch Allocation & Transfers
  // -------------------------------------------------------------------------
  router.get(`${BASE}/batches/availability`, async ({ query, env, auth }) => {
    const parsed = listBatchAvailabilityQuerySchema.parse(
      Object.fromEntries(query.entries()),
    );
    const data = await new AdmissionsService(env).listBatchAvailability(
      parsed,
      auth,
    );
    return jsonOk(data);
  });

  router.get(`${BASE}/enrollments`, async ({ query, env, auth }) => {
    const parsed = listEnrollmentsQuerySchema.parse(
      Object.fromEntries(query.entries()),
    );
    const result = await new AdmissionsService(env).listEnrollments(
      parsed,
      auth,
    );
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/enrollments`, async ({ request, env, auth }) => {
    const body = createEnrollmentSchema.parse(await parseJsonBody(request));
    const data = await new AdmissionsService(env).createEnrollment(body, auth);
    return jsonOk(data, {}, 201);
  });

  router.post(
    `${BASE}/enrollments/:enrollmentId/transfer`,
    async ({ params, request, env, auth }) => {
      const enrollmentId = positiveIntIdSchema.parse(params.enrollmentId);
      const body = transferEnrollmentSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).transferEnrollment(
        enrollmentId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.patch(
    `${BASE}/enrollments/:enrollmentId/status`,
    async ({ params, request, env, auth }) => {
      const enrollmentId = positiveIntIdSchema.parse(params.enrollmentId);
      const body = updateEnrollmentStatusSchema.parse(
        await parseJsonBody(request),
      );
      const data = await new AdmissionsService(env).updateEnrollmentStatus(
        enrollmentId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 8. Admission Confirmation & Audit Logs
  // -------------------------------------------------------------------------
  router.post(
    `${BASE}/:admissionId/confirm`,
    async ({ params, request, env, auth }) => {
      const admissionId = positiveIntIdSchema.parse(params.admissionId);
      const rawBody = await parseOptionalJsonBody(request);
      const body = confirmAdmissionSchema.parse(rawBody ?? {});
      const data = await new AdmissionsService(env).confirmAdmission(
        admissionId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.post(
    `${BASE}/:admissionId/cancel`,
    async ({ params, request, env, auth }) => {
      const admissionId = positiveIntIdSchema.parse(params.admissionId);
      const body = cancelAdmissionSchema.parse(await parseJsonBody(request));
      const data = await new AdmissionsService(env).cancelAdmission(
        admissionId,
        body,
        auth,
      );
      return jsonOk(data);
    },
  );

  router.get(
    `${BASE}/:admissionId/confirmation-pdf`,
    async ({ params, env, auth }) => {
      const admissionId = positiveIntIdSchema.parse(params.admissionId);
      const { bytes, filename } = await new AdmissionsService(env).getConfirmationPdf(
        admissionId,
        auth,
      );
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    },
  );

  router.get(
    `${BASE}/:admissionId/audit-logs`,
    async ({ params, env, auth }) => {
      const admissionId = positiveIntIdSchema.parse(params.admissionId);
      const data = await new AdmissionsService(env).getAdmissionAuditLogs(
        admissionId,
        auth,
      );
      return jsonOk(data);
    },
  );
}
