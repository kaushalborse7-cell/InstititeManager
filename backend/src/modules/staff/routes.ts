import { jsonOk, parseJsonBody, type Router } from '../../core';
import {
  assignBatchSchema,
  assignSubjectSchema,
  createAvailabilitySchema,
  createLeaveSchema,
  createStaffProfileSchema,
  createTeacherSchema,
  decideLeaveSchema,
  listLeavesQuerySchema,
  listStaffProfilesQuerySchema,
  listTeachersQuerySchema,
  positiveIntIdSchema,
  scheduleCheckQuerySchema,
  updateStaffProfileSchema,
  updateTeacherPermissionSchema,
  updateTeacherSchema,
  updateUserAccessSchema,
} from './schemas';
import { StaffService } from './service';

const BASE = '/api/v1/staff';

export function registerStaffRoutes(router: Router): void {
  // 1. Teacher profiles
  router.get(`${BASE}/teachers`, async ({ query, env, auth }) => {
    const parsed = listTeachersQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new StaffService(env).listTeachers(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/teachers`, async ({ request, env, auth }) => {
    const body = createTeacherSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).createTeacher(body, auth), {}, 201);
  });

  router.get(`${BASE}/teachers/:teacherId`, async ({ params, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    return jsonOk(await new StaffService(env).getTeacher(teacherId, auth));
  });

  router.patch(`${BASE}/teachers/:teacherId`, async ({ params, request, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    const body = updateTeacherSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).updateTeacher(teacherId, body, auth));
  });

  // 2. Staff information
  router.get(`${BASE}/profiles`, async ({ query, env, auth }) => {
    const parsed = listStaffProfilesQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new StaffService(env).listStaffProfiles(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/profiles`, async ({ request, env, auth }) => {
    const body = createStaffProfileSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).createStaffProfile(body, auth), {}, 201);
  });

  router.get(`${BASE}/profiles/:profileId`, async ({ params, env, auth }) => {
    const profileId = positiveIntIdSchema.parse(params.profileId);
    return jsonOk(await new StaffService(env).getStaffProfile(profileId, auth));
  });

  router.patch(`${BASE}/profiles/:profileId`, async ({ params, request, env, auth }) => {
    const profileId = positiveIntIdSchema.parse(params.profileId);
    const body = updateStaffProfileSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).updateStaffProfile(profileId, body, auth));
  });

  // 3. Subject assignments
  router.get(`${BASE}/teachers/:teacherId/subject-assignments`, async ({ params, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    return jsonOk(await new StaffService(env).listSubjectAssignments(teacherId, auth));
  });

  router.post(`${BASE}/teachers/:teacherId/subject-assignments`, async ({ params, request, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    const body = assignSubjectSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).assignSubject(teacherId, body, auth), {}, 201);
  });

  router.delete(
    `${BASE}/teachers/:teacherId/subject-assignments/:assignmentId`,
    async ({ params, env, auth }) => {
      const teacherId = positiveIntIdSchema.parse(params.teacherId);
      const assignmentId = positiveIntIdSchema.parse(params.assignmentId);
      return jsonOk(await new StaffService(env).removeSubjectAssignment(teacherId, assignmentId, auth));
    },
  );

  // 4. Batch assignments
  router.get(`${BASE}/teachers/:teacherId/batch-assignments`, async ({ params, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    return jsonOk(await new StaffService(env).listBatchAssignments(teacherId, auth));
  });

  router.post(`${BASE}/teachers/:teacherId/batch-assignments`, async ({ params, request, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    const body = assignBatchSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).assignBatch(teacherId, body, auth), {}, 201);
  });

  // 5. Leave management
  router.get(`${BASE}/leaves`, async ({ query, env, auth }) => {
    const parsed = listLeavesQuerySchema.parse(Object.fromEntries(query.entries()));
    const result = await new StaffService(env).listLeaves(parsed, auth);
    return jsonOk(result.items, result.meta);
  });

  router.post(`${BASE}/leaves`, async ({ request, env, auth }) => {
    const body = createLeaveSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).createLeave(body, auth), {}, 201);
  });

  router.patch(`${BASE}/leaves/:leaveId/decision`, async ({ params, request, env, auth }) => {
    const leaveId = positiveIntIdSchema.parse(params.leaveId);
    const body = decideLeaveSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).decideLeave(leaveId, body, auth));
  });

  // 6. Teacher availability
  router.get(`${BASE}/teachers/:teacherId/availability`, async ({ params, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    return jsonOk(await new StaffService(env).listAvailability(teacherId, auth));
  });

  router.get(`${BASE}/teachers/:teacherId/schedule-check`, async ({ params, query, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    const parsed = scheduleCheckQuerySchema.parse(Object.fromEntries(query.entries()));
    return jsonOk(await new StaffService(env).checkScheduleAvailability(teacherId, parsed, auth));
  });

  router.post(`${BASE}/teachers/:teacherId/availability`, async ({ params, request, env, auth }) => {
    const teacherId = positiveIntIdSchema.parse(params.teacherId);
    const body = createAvailabilitySchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).addAvailability(teacherId, body, auth), {}, 201);
  });

  router.delete(
    `${BASE}/teachers/:teacherId/availability/:availabilityId`,
    async ({ params, env, auth }) => {
      const teacherId = positiveIntIdSchema.parse(params.teacherId);
      const availabilityId = positiveIntIdSchema.parse(params.availabilityId);
      return jsonOk(await new StaffService(env).removeAvailability(teacherId, availabilityId, auth));
    },
  );

  // 7. Staff access permissions
  router.get(`${BASE}/access/roles`, async ({ env, auth }) => {
    return jsonOk(await new StaffService(env).listRoles(auth));
  });

  router.get(`${BASE}/access/permissions`, async ({ env, auth }) => {
    return jsonOk(await new StaffService(env).listPermissions(auth));
  });

  router.post(`${BASE}/access/teacher-permissions`, async ({ request, env, auth }) => {
    const body = updateTeacherPermissionSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).grantTeacherPermission(body, auth));
  });

  router.delete(`${BASE}/access/teacher-permissions/:permissionCode`, async ({ params, env, auth }) => {
    return jsonOk(await new StaffService(env).revokeTeacherPermission(params.permissionCode, auth));
  });

  router.patch(`${BASE}/access/users/:userId`, async ({ params, request, env, auth }) => {
    const userId = positiveIntIdSchema.parse(params.userId);
    const body = updateUserAccessSchema.parse(await parseJsonBody(request));
    return jsonOk(await new StaffService(env).updateStaffUserAccess(userId, body, auth));
  });
}
