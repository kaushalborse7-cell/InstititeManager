import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  academicReportFilterSchema,
  attendanceReportFilterSchema,
  createExportRequestSchema,
  dashboardQuerySchema,
  examReportFilterSchema,
  feeOutstandingFilterSchema,
  feeReportFilterSchema,
  listExportsQuerySchema,
  positiveIntIdSchema,
  savedReportCreateSchema,
  savedReportUpdateSchema,
  teacherReportFilterSchema,
} from './schemas';
import { ReportsService } from './service';

const BASE = '/api/v1/reports';

/**
 * Registers all Module 12 (Reports & Analytics) HTTP routes.
 * Static sub-paths are registered before dynamic `:id` routes to avoid shadowing.
 */
export function registerReportsRoutes(router: Router): void {
  // -------------------------------------------------------------------------
  // 12.1 Fee Collection Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/fees/collections/summary`, async ({ query, env, auth }) => {
    const parsed = feeReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getFeeCollectionsSummary(parsed, auth));
  });

  router.get(`${BASE}/fees/collections/trends`, async ({ query, env, auth }) => {
    const parsed = feeReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getFeeCollectionsTrends(parsed, auth));
  });

  router.get(`${BASE}/fees/collections`, async ({ query, env, auth }) => {
    const parsed = feeReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getFeeCollections(parsed, auth);
    return jsonOk(
      { items: result.items, summary: result.summary, dateRange: result.dateRange },
      { ...result.meta },
    );
  });

  // -------------------------------------------------------------------------
  // 12.2 Outstanding Fee Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/fees/outstanding/summary`, async ({ query, env, auth }) => {
    const parsed = feeOutstandingFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getFeeOutstandingSummary(parsed, auth));
  });

  router.get(`${BASE}/fees/outstanding/aging`, async ({ query, env, auth }) => {
    const parsed = feeOutstandingFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getFeeOutstandingAging(parsed, auth));
  });

  router.get(`${BASE}/fees/outstanding`, async ({ query, env, auth }) => {
    const parsed = feeOutstandingFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getFeeOutstanding(parsed, auth);
    return jsonOk({ items: result.items, summary: result.summary }, { ...result.meta });
  });

  // -------------------------------------------------------------------------
  // 12.3 Attendance Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/attendance/summary`, async ({ query, env, auth }) => {
    const parsed = attendanceReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getAttendanceSummary(parsed, auth));
  });

  router.get(`${BASE}/attendance/trends`, async ({ query, env, auth }) => {
    const parsed = attendanceReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getAttendanceTrends(parsed, auth));
  });

  router.get(`${BASE}/attendance/shortage`, async ({ query, env, auth }) => {
    const parsed = attendanceReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getAttendanceShortage(parsed, auth);
    return jsonOk(
      { items: result.items, thresholdPercent: result.thresholdPercent, dateRange: result.dateRange },
      { ...result.meta },
    );
  });

  router.get(`${BASE}/attendance/late-entries`, async ({ query, env, auth }) => {
    const parsed = attendanceReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getLateEntriesReport(parsed, auth);
    return jsonOk(
      { items: result.items, totalLateRecords: result.totalLateRecords, dateRange: result.dateRange },
      { ...result.meta },
    );
  });

  router.get(`${BASE}/attendance`, async ({ query, env, auth }) => {
    const parsed = attendanceReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getAttendanceReport(parsed, auth);
    return jsonOk(
      { items: result.items, summary: result.summary, dateRange: result.dateRange },
      { ...result.meta },
    );
  });

  // -------------------------------------------------------------------------
  // 12.4 Examination Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/examinations`, async ({ query, env, auth }) => {
    const parsed = examReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getExaminationsReport(parsed, auth);
    return jsonOk(
      { items: result.items, overallSummary: result.overallSummary, dateRange: result.dateRange },
      { ...result.meta },
    );
  });

  router.get(`${BASE}/examinations/:examId/subjects`, async ({ params, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    return jsonOk(await new ReportsService(env).getExaminationSubjects(examId, auth));
  });

  router.get(`${BASE}/examinations/:examId/distribution`, async ({ params, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    return jsonOk(await new ReportsService(env).getExaminationDistribution(examId, auth));
  });

  router.get(`${BASE}/examinations/:examId`, async ({ params, query, env, auth }) => {
    const examId = positiveIntIdSchema.parse(params.examId);
    const parsed = examReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getExaminationDetail(examId, parsed, auth);
    return jsonOk({ exam: result.exam, summary: result.summary, items: result.items }, { ...result.meta });
  });

  // -------------------------------------------------------------------------
  // 12.5 Academic Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/academic/homework`, async ({ query, env, auth }) => {
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).getHomeworkReport(parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/academic/syllabus`, async ({ query, env }) => {
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getSyllabusReport(parsed));
  });

  router.get(`${BASE}/academic`, async ({ query, env, auth }) => {
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getAcademicReport(parsed, auth));
  });

  // -------------------------------------------------------------------------
  // 12.6 Student Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/me`, async ({ query, env, auth }) => {
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getMyReport(parsed, auth));
  });

  router.get(`${BASE}/students`, async ({ query, env, auth }) => {
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).listStudentReports(parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/students/:studentId`, async ({ params, query, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getStudentReport(studentId, parsed, auth));
  });

  // -------------------------------------------------------------------------
  // 12.7 Batch Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/batches`, async ({ query, env, auth }) => {
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).listBatchReports(parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/batches/:batchId`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = academicReportFilterSchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getBatchReport(batchId, parsed, auth));
  });

  // -------------------------------------------------------------------------
  // 12.8 Teacher Reports
  // -------------------------------------------------------------------------
  router.get(`${BASE}/teachers`, async ({ query, env, auth }) => {
    const parsed = teacherReportFilterSchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).listTeacherReports(parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/teachers/:teacherId`, async ({ params, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    return jsonOk(await new ReportsService(env).getTeacherReport(teacherId, auth));
  });

  // -------------------------------------------------------------------------
  // 12.9 Dashboard Analytics
  // -------------------------------------------------------------------------
  router.get(`${BASE}/dashboard/admin`, async ({ query, env, auth }) => {
    const parsed = dashboardQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getAdminDashboard(parsed, auth));
  });

  router.get(`${BASE}/dashboard/teacher`, async ({ query, env, auth }) => {
    const parsed = dashboardQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getTeacherDashboard(parsed, auth));
  });

  router.get(`${BASE}/dashboard/student`, async ({ query, env, auth }) => {
    const parsed = dashboardQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new ReportsService(env).getStudentDashboard(parsed, auth));
  });

  // -------------------------------------------------------------------------
  // Saved Reports CRUD
  // -------------------------------------------------------------------------
  router.get(`${BASE}/saved`, async ({ env, auth }) => {
    return jsonOk(await new ReportsService(env).listSavedReports(auth));
  });

  router.post(`${BASE}/saved`, async ({ request, env, auth }) => {
    const body = savedReportCreateSchema.parse(await parseJsonBody(request));
    return jsonOk(await new ReportsService(env).createSavedReport(body, auth), {}, 201);
  });

  router.get(`${BASE}/saved/:reportId`, async ({ params, env, auth }) => {
    const reportId = positiveIntIdSchema.parse(params.reportId);
    return jsonOk(await new ReportsService(env).getSavedReport(reportId, auth));
  });

  router.put(`${BASE}/saved/:reportId`, async ({ params, request, env, auth }) => {
    const reportId = positiveIntIdSchema.parse(params.reportId);
    const body = savedReportUpdateSchema.parse(await parseJsonBody(request));
    return jsonOk(await new ReportsService(env).updateSavedReport(reportId, body, auth));
  });

  router.delete(`${BASE}/saved/:reportId`, async ({ params, env, auth }) => {
    const reportId = positiveIntIdSchema.parse(params.reportId);
    return jsonOk(await new ReportsService(env).deleteSavedReport(reportId, auth));
  });

  // -------------------------------------------------------------------------
  // 12.10 Exports (Binary PDF / XLSX Stream + Metadata History)
  // -------------------------------------------------------------------------
  router.post(`${BASE}/exports`, async ({ request, env, auth }) => {
    const body = createExportRequestSchema.parse(await parseJsonBody(request));
    const result = await new ReportsService(env).generateExport(body, auth);
    return new Response(result.buffer, {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'Content-Disposition': `attachment; filename="${result.filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Export-Id': String(result.exportId),
      },
    });
  });

  router.get(`${BASE}/exports`, async ({ query, env, auth }) => {
    const parsed = listExportsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new ReportsService(env).listExports(parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/exports/:exportId`, async ({ params, env, auth }) => {
    const exportId = positiveIntIdSchema.parse(params.exportId);
    return jsonOk(await new ReportsService(env).getExportMetadata(exportId, auth));
  });
}
