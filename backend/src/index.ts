import ports from '../../config/ports.json';
import { jsonOk, Router, type Env } from './core';
import { registerAttendanceRoutes } from './modules/attendance/routes';
import { registerExaminationRoutes } from './modules/examinations/routes';
import { registerLearningRoutes } from './modules/learning/routes';
import { registerPerformanceRoutes } from './modules/performance/routes';
import { registerReportsRoutes } from './modules/reports/routes';

const router = new Router();

router.get(
  '/',
  async () =>
    jsonOk({
      service: 'institute-management-system-api',
      status: 'ok',
      apiBaseUrl: `http://${ports.BACKEND_HOST}:${ports.BACKEND_PORT}${ports.API_PREFIX}`,
      authMode: 'local-dev-default (set AUTH_REQUIRED=true for Firebase)',
      endpoints: [
        'GET /api/v1/health',
        'GET /api/v1/attendance/sessions',
        'GET /api/v1/attendance/sessions/:sessionId/roster',
        'POST /api/v1/attendance/sessions',
        'PUT /api/v1/attendance/sessions/:sessionId/draft',
        'POST /api/v1/attendance/sessions/:sessionId/finalize',
        'GET /api/v1/attendance/register',
        'PATCH /api/v1/attendance/records/:recordId/correct',
        'GET /api/v1/attendance/leaves',
        'POST /api/v1/attendance/leaves',
        'PATCH /api/v1/attendance/leaves/:leaveId/decision',
        'PATCH /api/v1/attendance/records/:recordId/late-entry',
        'GET /api/v1/attendance/late-summary',
        'GET /api/v1/attendance/alerts',
        'POST /api/v1/attendance/alerts/:eventId/retry',
        'GET /api/v1/attendance/rules',
        'PUT /api/v1/attendance/rules',
        'GET /api/v1/lms/materials',
        'POST /api/v1/lms/materials',
        'GET /api/v1/lms/assignments',
        'POST /api/v1/lms/assignments',
        'POST /api/v1/lms/assignments/:assignmentId/submissions',
        'POST /api/v1/lms/submissions/:submissionId/grade',
        'GET /api/v1/lms/doubts',
        'POST /api/v1/lms/doubts',
        'GET /api/v1/lms/syllabus',
        'GET /api/v1/lms/syllabus/summary',
        'GET /api/v1/lms/student/dashboard',
        'GET /api/v1/exams',
        'POST /api/v1/exams',
        'GET /api/v1/exams/:examId/candidates',
        'PUT /api/v1/exams/subjects/:examSubjectId/marks',
        'GET /api/v1/exams/:examId/results/preview',
        'POST /api/v1/exams/:examId/workflow',
        'GET /api/v1/exams/:examId/report-cards',
        'GET /api/v1/performance/me',
        'GET /api/v1/performance/students',
        'GET /api/v1/performance/students/:studentId/overview',
        'GET /api/v1/performance/students/:studentId/subjects',
        'GET /api/v1/performance/students/:studentId/subjects/:subjectId',
        'GET /api/v1/performance/students/:studentId/comparisons',
        'GET /api/v1/performance/students/:studentId/attendance-trends',
        'GET /api/v1/performance/students/:studentId/score-analysis',
        'GET /api/v1/performance/students/:studentId/history',
        'GET /api/v1/performance/students/:studentId/progress-report',
        'GET /api/v1/performance/batches',
        'GET /api/v1/performance/batches/:batchId/overview',
        'GET /api/v1/performance/batches/:batchId/students',
        'GET /api/v1/performance/batches/:batchId/subjects',
        'GET /api/v1/performance/batches/:batchId/comparisons',
        'GET /api/v1/performance/batches/:batchId/attendance-trends',
        'GET /api/v1/performance/batches/:batchId/score-analysis',
        'GET /api/v1/performance/batches/:batchId/progress-report',
        'GET /api/v1/reports/fees/collections',
        'GET /api/v1/reports/fees/collections/summary',
        'GET /api/v1/reports/fees/collections/trends',
        'GET /api/v1/reports/fees/outstanding',
        'GET /api/v1/reports/fees/outstanding/summary',
        'GET /api/v1/reports/fees/outstanding/aging',
        'GET /api/v1/reports/attendance',
        'GET /api/v1/reports/attendance/summary',
        'GET /api/v1/reports/attendance/trends',
        'GET /api/v1/reports/attendance/shortage',
        'GET /api/v1/reports/attendance/late-entries',
        'GET /api/v1/reports/examinations',
        'GET /api/v1/reports/examinations/:examId',
        'GET /api/v1/reports/examinations/:examId/subjects',
        'GET /api/v1/reports/examinations/:examId/distribution',
        'GET /api/v1/reports/academic',
        'GET /api/v1/reports/academic/homework',
        'GET /api/v1/reports/academic/syllabus',
        'GET /api/v1/reports/students',
        'GET /api/v1/reports/students/:studentId',
        'GET /api/v1/reports/me',
        'GET /api/v1/reports/batches',
        'GET /api/v1/reports/batches/:batchId',
        'GET /api/v1/reports/teachers',
        'GET /api/v1/reports/teachers/:teacherId',
        'GET /api/v1/reports/dashboard/admin',
        'GET /api/v1/reports/dashboard/teacher',
        'GET /api/v1/reports/dashboard/student',
        'GET /api/v1/reports/saved',
        'POST /api/v1/reports/saved',
        'GET /api/v1/reports/saved/:reportId',
        'PUT /api/v1/reports/saved/:reportId',
        'DELETE /api/v1/reports/saved/:reportId',
        'POST /api/v1/reports/exports',
        'GET /api/v1/reports/exports',
        'GET /api/v1/reports/exports/:exportId',
      ],
    }),
  true,
);

router.get(
  '/api/v1/health',
  async ({ env }) =>
    jsonOk({
      status: 'ok',
      service: 'institute-management-system-api',
      environment: env.ENVIRONMENT ?? 'development',
      authRequired: env.AUTH_REQUIRED === 'true',
    }),
  true,
);

registerAttendanceRoutes(router);
registerLearningRoutes(router);
registerExaminationRoutes(router);
registerPerformanceRoutes(router);
registerReportsRoutes(router);

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return router.handle(request, env, ctx);
  },
};
