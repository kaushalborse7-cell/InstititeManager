import ports from '../../config/ports.json';
import { jsonOk, Router, type Env } from './core';
import { registerAttendanceRoutes } from './modules/attendance/routes';
import { registerExaminationRoutes } from './modules/examinations/routes';
import { registerLearningRoutes } from './modules/learning/routes';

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

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return router.handle(request, env, ctx);
  },
};
