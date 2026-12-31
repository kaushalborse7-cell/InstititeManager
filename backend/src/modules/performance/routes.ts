import { jsonOk, type Router } from '../../core';
import {
  attendanceTrendsQuerySchema,
  batchStudentsQuerySchema,
  comparisonQuerySchema,
  historyQuerySchema,
  listBatchesPerformanceQuerySchema,
  listStudentsPerformanceQuerySchema,
  performanceFilterQuerySchema,
  positiveIntIdSchema,
} from './schemas';
import { PerformanceService } from './service';

const BASE = '/api/v1/performance';

/**
 * Registers all 18 read-only Module 10 (Performance Analysis) HTTP routes.
 * Static routes (`/me`, `/students`, `/batches`) are registered before
 * parameterized routes to prevent accidental route shadowing.
 */
export function registerPerformanceRoutes(router: Router): void {
  // -------------------------------------------------------------------------
  // 10.1 Student Progress
  // -------------------------------------------------------------------------
  router.get(`${BASE}/me`, async ({ query, env, auth }) => {
    const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getMyPerformance(parsed, auth);
    return jsonOk(data);
  });

  router.get(`${BASE}/students`, async ({ query, env, auth }) => {
    const parsed = listStudentsPerformanceQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new PerformanceService(env).listStudents(parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/students/:studentId/overview`, async ({ params, query, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getStudentOverview(studentId, parsed, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 10.2 Subject-wise Performance
  // -------------------------------------------------------------------------
  router.get(`${BASE}/students/:studentId/subjects`, async ({ params, query, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getStudentSubjects(studentId, parsed, auth);
    return jsonOk(data);
  });

  router.get(
    `${BASE}/students/:studentId/subjects/:subjectId`,
    async ({ params, query, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const subjectId = positiveIntIdSchema.parse(params.subjectId);
      const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
      const data = await new PerformanceService(env).getStudentSubjectDetail(
        studentId,
        subjectId,
        parsed,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 10.3 Examination Comparisons (Student)
  // -------------------------------------------------------------------------
  router.get(`${BASE}/students/:studentId/comparisons`, async ({ params, query, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const parsed = comparisonQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getStudentComparisons(studentId, parsed, auth);
    return jsonOk(data);
  });

  // -------------------------------------------------------------------------
  // 10.4 Attendance Trends (Student)
  // -------------------------------------------------------------------------
  router.get(
    `${BASE}/students/:studentId/attendance-trends`,
    async ({ params, query, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const parsed = attendanceTrendsQuerySchema.parse(Object.fromEntries(query.entries()));
      const data = await new PerformanceService(env).getStudentAttendanceTrends(
        studentId,
        parsed,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 10.5 Score Analysis (Student)
  // -------------------------------------------------------------------------
  router.get(
    `${BASE}/students/:studentId/score-analysis`,
    async ({ params, query, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
      const data = await new PerformanceService(env).getStudentScoreAnalysis(
        studentId,
        parsed,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 10.6 Performance History (Student)
  // -------------------------------------------------------------------------
  router.get(`${BASE}/students/:studentId/history`, async ({ params, query, env, auth }) => {
    const studentId = positiveIntIdSchema.parse(params.studentId);
    const parsed = historyQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new PerformanceService(env).getStudentHistory(studentId, parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  // -------------------------------------------------------------------------
  // 10.8 Progress Report (Student)
  // -------------------------------------------------------------------------
  router.get(
    `${BASE}/students/:studentId/progress-report`,
    async ({ params, query, env, auth }) => {
      const studentId = positiveIntIdSchema.parse(params.studentId);
      const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
      const data = await new PerformanceService(env).getStudentProgressReport(
        studentId,
        parsed,
        auth,
      );
      return jsonOk(data);
    },
  );

  // -------------------------------------------------------------------------
  // 10.7 Batch-wise Performance & Batch Analytics
  // -------------------------------------------------------------------------
  router.get(`${BASE}/batches`, async ({ query, env, auth }) => {
    const parsed = listBatchesPerformanceQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new PerformanceService(env).listBatches(parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/batches/:batchId/overview`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getBatchOverview(batchId, parsed, auth);
    return jsonOk(data);
  });

  router.get(`${BASE}/batches/:batchId/students`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = batchStudentsQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new PerformanceService(env).getBatchStudents(batchId, parsed, auth);
    return jsonOk(result.items, { ...result.meta });
  });

  router.get(`${BASE}/batches/:batchId/subjects`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getBatchSubjects(batchId, parsed, auth);
    return jsonOk(data);
  });

  router.get(`${BASE}/batches/:batchId/comparisons`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = comparisonQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getBatchComparisons(batchId, parsed, auth);
    return jsonOk(data);
  });

  router.get(
    `${BASE}/batches/:batchId/attendance-trends`,
    async ({ params, query, env, auth }) => {
      const batchId = positiveIntIdSchema.parse(params.batchId);
      const parsed = attendanceTrendsQuerySchema.parse(Object.fromEntries(query.entries()));
      const data = await new PerformanceService(env).getBatchAttendanceTrends(batchId, parsed, auth);
      return jsonOk(data);
    },
  );

  router.get(`${BASE}/batches/:batchId/score-analysis`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getBatchScoreAnalysis(batchId, parsed, auth);
    return jsonOk(data);
  });

  router.get(`${BASE}/batches/:batchId/progress-report`, async ({ params, query, env, auth }) => {
    const batchId = positiveIntIdSchema.parse(params.batchId);
    const parsed = performanceFilterQuerySchema.parse(Object.fromEntries(query.entries()));
    const data = await new PerformanceService(env).getBatchProgressReport(batchId, parsed, auth);
    return jsonOk(data);
  });
}
