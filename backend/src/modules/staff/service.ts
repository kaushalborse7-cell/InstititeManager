import { AppError, requireRole, type AuthContext, type Env } from '../../core';
import type { z } from 'zod';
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
  scheduleCheckQuerySchema,
  updateStaffProfileSchema,
  updateTeacherPermissionSchema,
  updateTeacherSchema,
  updateUserAccessSchema,
} from './schemas';
import { StaffRepository } from './repository';
import type { StaffProfileRow, TeacherProfileRow } from './types';

const teacherAssignablePermissions = new Set([
  'dashboard.view',
  'batches.view_assigned',
  'timetable.view_own',
  'timetable.view',
  'attendance.mark',
  'attendance.view',
  'materials.manage',
  'materials.view',
  'homework.manage',
  'homework.view',
  'exams.manage',
  'marks.enter',
  'results.view',
  'performance.view_assigned',
  'performance.view',
  'notices.view',
  'communication.teacher',
  'settings.personal',
  'profile.view',
]);

function paginationMeta(total: number, page: number, limit: number) {
  return { total, page, limit, totalPages: Math.ceil(total / limit) };
}

export class StaffService {
  private readonly repo: StaffRepository;

  constructor(env: Env) {
    this.repo = new StaffRepository(env.DB);
  }

  // 1. Teacher profiles
  async listTeachers(query: z.infer<typeof listTeachersQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (auth.role === 'TEACHER') this.resolveOwnTeacherId(auth);
    const userId = auth.role === 'TEACHER' ? auth.userId : undefined;
    const result = await this.repo.listTeachers({ ...query, userId });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async getTeacher(teacherId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacher = await this.requireTeacher(teacherId);
    this.assertOwnTeacher(auth, teacher);
    return teacher;
  }

  async createTeacher(input: z.infer<typeof createTeacherSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const user = await this.repo.getUserRole(input.userId);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', `User ${input.userId} not found`);
    if (user.role_name !== 'teacher') {
      throw new AppError(400, 'USER_NOT_TEACHER', 'Teacher profiles can only be linked to teacher-role users');
    }
    if (await this.repo.teacherAlreadyExistsForUser(input.userId)) {
      throw new AppError(409, 'TEACHER_PROFILE_EXISTS', 'This user already has a teacher profile');
    }
    if (await this.repo.teacherEmployeeCodeExists(input.employeeCode)) {
      throw new AppError(409, 'EMPLOYEE_CODE_EXISTS', 'Teacher employee code is already in use');
    }
    const id = await this.repo.createTeacher(input.userId, input.employeeCode, auth.userId);
    return this.requireTeacher(id);
  }

  async updateTeacher(
    teacherId: number,
    input: z.infer<typeof updateTeacherSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    await this.requireTeacher(teacherId);
    if (await this.repo.teacherEmployeeCodeExists(input.employeeCode, teacherId)) {
      throw new AppError(409, 'EMPLOYEE_CODE_EXISTS', 'Teacher employee code is already in use');
    }
    await this.repo.updateTeacher(teacherId, input.employeeCode, auth.userId);
    return this.requireTeacher(teacherId);
  }

  // 2. Staff information
  async listStaffProfiles(query: z.infer<typeof listStaffProfilesQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    if (auth.role === 'TEACHER') this.resolveOwnTeacherId(auth);
    const userId = auth.role === 'TEACHER' ? auth.userId : undefined;
    const result = await this.repo.listStaffProfiles({ ...query, userId });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async getStaffProfile(profileId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const profile = await this.requireStaffProfile(profileId);
    if (auth.role === 'TEACHER' && profile.user_id !== auth.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own staff information');
    }
    return profile;
  }

  async createStaffProfile(input: z.infer<typeof createStaffProfileSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const user = await this.repo.getUserRole(input.userId);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', `User ${input.userId} not found`);
    if (!['admin', 'teacher'].includes(user.role_name)) {
      throw new AppError(400, 'USER_NOT_STAFF', 'Staff profiles can only be linked to administrator or teacher accounts');
    }
    if (await this.repo.staffProfileExistsForUser(input.userId)) {
      throw new AppError(409, 'STAFF_PROFILE_EXISTS', 'This user already has a staff profile');
    }
    if (await this.repo.staffEmployeeCodeExists(input.employeeCode)) {
      throw new AppError(409, 'EMPLOYEE_CODE_EXISTS', 'Staff employee code is already in use');
    }
    const id = await this.repo.createStaffProfile({
      ...input,
      joinedOn: input.joinedOn ?? null,
      actorId: auth.userId,
    });
    return this.requireStaffProfile(id);
  }

  async updateStaffProfile(
    profileId: number,
    input: z.infer<typeof updateStaffProfileSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    await this.requireStaffProfile(profileId);
    if (input.employeeCode && await this.repo.staffEmployeeCodeExists(input.employeeCode, profileId)) {
      throw new AppError(409, 'EMPLOYEE_CODE_EXISTS', 'Staff employee code is already in use');
    }
    await this.repo.updateStaffProfile(profileId, input, auth.userId);
    return this.requireStaffProfile(profileId);
  }

  // 3. Subject assignments
  async listSubjectAssignments(teacherId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacher = await this.requireTeacher(teacherId);
    this.assertOwnTeacher(auth, teacher);
    return this.repo.listSubjectAssignments(teacherId);
  }

  async assignSubject(
    teacherId: number,
    input: z.infer<typeof assignSubjectSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    await this.requireTeacher(teacherId);
    const batchSubject = await this.repo.getBatchSubject(input.batchSubjectId);
    if (!batchSubject) {
      throw new AppError(404, 'BATCH_SUBJECT_NOT_FOUND', `Batch subject ${input.batchSubjectId} not found`);
    }
    if (batchSubject.batch_status !== 'active') {
      throw new AppError(409, 'BATCH_INACTIVE', 'New teacher assignments require an active batch');
    }
    if (await this.repo.assignmentExists(teacherId, input.batchSubjectId)) {
      throw new AppError(409, 'ASSIGNMENT_EXISTS', 'Teacher is already assigned to this subject and batch');
    }
    await this.repo.createSubjectAssignment(teacherId, input.batchSubjectId, auth.userId);
    return this.repo.listSubjectAssignments(teacherId);
  }

  async removeSubjectAssignment(teacherId: number, assignmentId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const assignment = await this.repo.getAssignment(assignmentId);
    if (!assignment || assignment.teacher_id !== teacherId) {
      throw new AppError(404, 'TEACHER_ASSIGNMENT_NOT_FOUND', `Assignment ${assignmentId} not found for teacher ${teacherId}`);
    }
    await this.repo.deleteAssignment(assignmentId, auth.userId, teacherId);
    return { deleted: true, assignmentId, teacherId };
  }

  // 4. Batch assignments
  async listBatchAssignments(teacherId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacher = await this.requireTeacher(teacherId);
    this.assertOwnTeacher(auth, teacher);
    return this.repo.listBatchAssignments(teacherId);
  }

  async assignBatch(
    teacherId: number,
    input: z.infer<typeof assignBatchSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    await this.requireTeacher(teacherId);
    const batchStatus = await this.repo.getBatchStatus(input.batchId);
    if (batchStatus === null) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.batchId} not found`);
    if (batchStatus !== 'active') throw new AppError(409, 'BATCH_INACTIVE', 'New teacher assignments require an active batch');
    const batchSubjects = await this.repo.getBatchSubjectIds(input.batchId, input.subjectIds);
    if (batchSubjects.length !== input.subjectIds.length) {
      throw new AppError(400, 'SUBJECT_NOT_IN_BATCH', 'Every requested subject must be configured for this batch');
    }
    const requestedIds = new Set(batchSubjects);
    for (const batchSubjectId of requestedIds) {
      if (await this.repo.assignmentExists(teacherId, batchSubjectId)) {
        throw new AppError(409, 'ASSIGNMENT_EXISTS', `Teacher is already assigned to batch subject ${batchSubjectId}`);
      }
    }
    await this.repo.createBatchAssignments(teacherId, Array.from(requestedIds), auth.userId);
    return this.repo.listBatchAssignments(teacherId);
  }

  // 5. Leave management
  async listLeaves(query: z.infer<typeof listLeavesQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacherId = auth.role === 'TEACHER'
      ? this.resolveOwnTeacherId(auth, query.teacherId)
      : query.teacherId;
    const result = await this.repo.listLeaves({ ...query, teacherId });
    return { items: result.rows, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createLeave(input: z.infer<typeof createLeaveSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacherId = auth.role === 'TEACHER'
      ? this.resolveOwnTeacherId(auth, input.teacherId)
      : input.teacherId;
    if (teacherId === undefined) {
      throw new AppError(400, 'TEACHER_ID_REQUIRED', 'teacherId is required for administrator leave requests');
    }
    await this.requireTeacher(teacherId);
    const [pendingOverlap, approvedOverlap] = await Promise.all([
      this.repo.hasOverlappingLeave(teacherId, input.startDate, input.endDate, 'pending'),
      this.repo.hasOverlappingLeave(teacherId, input.startDate, input.endDate, 'approved'),
    ]);
    if (pendingOverlap || approvedOverlap) {
      throw new AppError(409, 'OVERLAPPING_LEAVE', 'This leave period overlaps a pending or approved leave');
    }
    const leaveId = await this.repo.createLeave(teacherId, input.startDate, input.endDate, auth.userId);
    return this.requireLeave(leaveId);
  }

  async decideLeave(leaveId: number, input: z.infer<typeof decideLeaveSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const leave = await this.requireLeave(leaveId);
    if (leave.status !== 'pending') {
      throw new AppError(409, 'LEAVE_ALREADY_DECIDED', `Leave ${leaveId} is already ${leave.status}`);
    }
    if (
      input.decision === 'approved' &&
      await this.repo.hasOverlappingLeave(leave.teacher_id, leave.start_date, leave.end_date, 'approved', leaveId)
    ) {
      throw new AppError(409, 'OVERLAPPING_APPROVED_LEAVE', 'Another approved leave overlaps this date range');
    }
    const updated = await this.repo.decideLeave(leaveId, input.decision, auth.userId, leave.teacher_id);
    if (!updated) {
      throw new AppError(409, 'LEAVE_DECISION_CONFLICT', 'Leave was already decided or overlaps an approved leave');
    }
    return this.requireLeave(leaveId);
  }

  async checkScheduleAvailability(
    teacherId: number,
    query: z.infer<typeof scheduleCheckQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacher = await this.requireTeacher(teacherId);
    this.assertOwnTeacher(auth, teacher);
    const d = new Date(`${query.date}T00:00:00Z`);
    const jsDay = d.getUTCDay();
    const isoWeekday = jsDay === 0 ? 7 : jsDay;
    const status = await this.repo.checkTeacherScheduleAvailability(
      teacherId,
      query.date,
      query.startTime,
      query.endTime,
      isoWeekday,
    );
    return {
      teacherId,
      date: query.date,
      weekday: isoWeekday,
      startTime: query.startTime,
      endTime: query.endTime,
      ...status,
      isSchedulable: status.availableWindowMatched && !status.onApprovedLeave,
    };
  }

  // 6. Teacher availability
  async listAvailability(teacherId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacher = await this.requireTeacher(teacherId);
    this.assertOwnTeacher(auth, teacher);
    return this.repo.listAvailability(teacherId);
  }

  async addAvailability(
    teacherId: number,
    input: z.infer<typeof createAvailabilitySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacher = await this.requireTeacher(teacherId);
    this.assertOwnTeacher(auth, teacher);
    if (await this.repo.hasOverlappingAvailability(teacherId, input.weekday, input.startTime, input.endTime)) {
      throw new AppError(409, 'AVAILABILITY_OVERLAP', 'Availability windows for the same weekday cannot overlap');
    }
    const id = await this.repo.createAvailability(
      teacherId,
      input.weekday,
      input.startTime,
      input.endTime,
      auth.userId,
    );
    const availability = await this.repo.getAvailability(id);
    if (!availability) throw new AppError(500, 'AVAILABILITY_CREATE_FAILED', 'Availability window was not created');
    return availability;
  }

  async removeAvailability(teacherId: number, availabilityId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN', 'TEACHER');
    const teacher = await this.requireTeacher(teacherId);
    this.assertOwnTeacher(auth, teacher);
    const availability = await this.repo.getAvailability(availabilityId);
    if (!availability || availability.teacher_id !== teacherId) {
      throw new AppError(404, 'AVAILABILITY_NOT_FOUND', `Availability ${availabilityId} not found for teacher ${teacherId}`);
    }
    await this.repo.deleteAvailability(availabilityId, teacherId, auth.userId);
    return { deleted: true, availabilityId, teacherId };
  }

  // 7. Staff access permissions
  async listRoles(auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    return this.repo.listRoles();
  }

  async listPermissions(auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    return this.repo.listPermissions().then((items) => items.map((item) => ({
      ...item,
      assigned_to_teacher: item.assigned_to_teacher === 1,
      assignable_to_teacher: teacherAssignablePermissions.has(item.code),
    })));
  }

  async grantTeacherPermission(input: z.infer<typeof updateTeacherPermissionSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!teacherAssignablePermissions.has(input.code)) {
      throw new AppError(400, 'PERMISSION_NOT_ASSIGNABLE', `Permission ${input.code} is not available to the teacher role`);
    }
    const [role, permission] = await Promise.all([
      this.repo.getTeacherRole(),
      this.repo.getPermission(input.code),
    ]);
    if (!role) throw new AppError(404, 'TEACHER_ROLE_NOT_FOUND', 'Teacher role is not configured');
    if (!permission) throw new AppError(404, 'PERMISSION_NOT_FOUND', `Permission ${input.code} is not configured`);
    await this.repo.setTeacherPermission(permission.id, role.id, permission.code, true, auth.userId);
    return this.listPermissions(auth);
  }

  async revokeTeacherPermission(permissionCode: string, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (permissionCode === 'dashboard.view') {
      throw new AppError(400, 'REQUIRED_PERMISSION', 'dashboard.view cannot be removed from the teacher role');
    }
    if (!teacherAssignablePermissions.has(permissionCode)) {
      throw new AppError(400, 'PERMISSION_NOT_ASSIGNABLE', `Permission ${permissionCode} is not available to the teacher role`);
    }
    const [role, permission] = await Promise.all([
      this.repo.getTeacherRole(),
      this.repo.getPermission(permissionCode),
    ]);
    if (!role) throw new AppError(404, 'TEACHER_ROLE_NOT_FOUND', 'Teacher role is not configured');
    if (!permission) throw new AppError(404, 'PERMISSION_NOT_FOUND', `Permission ${permissionCode} is not configured`);
    await this.repo.setTeacherPermission(permission.id, role.id, permission.code, false, auth.userId);
    return this.listPermissions(auth);
  }

  async updateStaffUserAccess(
    userId: number,
    input: z.infer<typeof updateUserAccessSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    if (userId === auth.userId) {
      throw new AppError(400, 'CANNOT_CHANGE_OWN_ACCESS', 'Administrators cannot change their own account access here');
    }
    const user = await this.repo.getStaffAccessUser(userId);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', `User ${userId} not found`);
    if (!['admin', 'teacher'].includes(user.role_name) || (!user.has_staff_profile && !user.has_teacher_profile)) {
      throw new AppError(400, 'USER_NOT_STAFF', 'Access can only be changed for an existing staff or teacher profile');
    }
    await this.repo.updateUserAccess(userId, input.status, auth.userId);
    return this.repo.getStaffAccessUser(userId);
  }

  private async requireTeacher(teacherId: number): Promise<TeacherProfileRow> {
    const teacher = await this.repo.getTeacher(teacherId);
    if (!teacher) throw new AppError(404, 'TEACHER_NOT_FOUND', `Teacher ${teacherId} not found`);
    return teacher;
  }

  private async requireStaffProfile(profileId: number): Promise<StaffProfileRow> {
    const profile = await this.repo.getStaffProfile(profileId);
    if (!profile) throw new AppError(404, 'STAFF_PROFILE_NOT_FOUND', `Staff profile ${profileId} not found`);
    return profile;
  }

  private async requireLeave(leaveId: number) {
    const leave = await this.repo.getLeave(leaveId);
    if (!leave) throw new AppError(404, 'TEACHER_LEAVE_NOT_FOUND', `Teacher leave ${leaveId} not found`);
    return leave;
  }

  private assertOwnTeacher(auth: AuthContext, teacher: TeacherProfileRow): void {
    if (auth.role === 'TEACHER' && teacher.user_id !== auth.userId) {
      throw new AppError(403, 'FORBIDDEN_TEACHER_SCOPE', 'Teachers can only access their own staff records');
    }
  }

  private resolveOwnTeacherId(auth: AuthContext, requestedTeacherId?: number): number {
    if (auth.teacherId === null) {
      throw new AppError(403, 'TEACHER_PROFILE_REQUIRED', 'No teacher profile is linked to this account');
    }
    if (requestedTeacherId !== undefined && requestedTeacherId !== auth.teacherId) {
      throw new AppError(403, 'FORBIDDEN_TEACHER_SCOPE', 'Teachers can only access their own staff records');
    }
    return auth.teacherId;
  }
}
