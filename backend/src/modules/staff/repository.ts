import type {
  PermissionRow,
  RoleRow,
  StaffProfileRow,
  TeacherAssignmentRow,
  TeacherAvailabilityRow,
  TeacherBatchAssignmentRow,
  TeacherLeaveRow,
  TeacherProfileRow,
} from './types';

type Pagination = { page: number; limit: number };

export class StaffRepository {
  constructor(private readonly db: D1Database) {}

  // 1. Teacher profiles
  async listTeachers(filters: Pagination & { search?: string; status?: string; userId?: number }) {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.userId !== undefined) {
      conditions.push('t.user_id = ?');
      params.push(filters.userId);
    }
    if (filters.status) {
      conditions.push('u.status = ?');
      params.push(filters.status);
    }
    if (filters.search) {
      conditions.push('(u.full_name LIKE ? OR t.employee_code LIKE ? OR u.email LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = 'FROM teachers t JOIN users u ON u.id = t.user_id';
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const rows = await this.db.prepare(
      `SELECT t.id, t.user_id, t.employee_code, u.full_name, u.email, u.phone,
              u.status AS user_status
       ${fromSql} ${whereSql} ORDER BY u.full_name, t.id
       LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<TeacherProfileRow>();
    return { rows: rows.results, total: count?.total ?? 0 };
  }

  async getTeacher(teacherId: number): Promise<TeacherProfileRow | null> {
    return this.db.prepare(
      `SELECT t.id, t.user_id, t.employee_code, u.full_name, u.email, u.phone,
              u.status AS user_status
       FROM teachers t JOIN users u ON u.id = t.user_id
       WHERE t.id = ? LIMIT 1`,
    ).bind(teacherId).first<TeacherProfileRow>();
  }

  async getUserRole(userId: number): Promise<{ id: number; role_name: string; status: string } | null> {
    return this.db.prepare(
      `SELECT u.id, r.name AS role_name, u.status
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
    ).bind(userId).first();
  }

  async teacherEmployeeCodeExists(employeeCode: string, excludeTeacherId?: number): Promise<boolean> {
    const query = excludeTeacherId === undefined
      ? this.db.prepare('SELECT 1 AS ok FROM teachers WHERE employee_code = ? LIMIT 1').bind(employeeCode)
      : this.db.prepare('SELECT 1 AS ok FROM teachers WHERE employee_code = ? AND id <> ? LIMIT 1')
        .bind(employeeCode, excludeTeacherId);
    return Boolean(await query.first<{ ok: number }>());
  }

  async teacherAlreadyExistsForUser(userId: number): Promise<boolean> {
    return Boolean(await this.db.prepare('SELECT 1 AS ok FROM teachers WHERE user_id = ? LIMIT 1')
      .bind(userId).first<{ ok: number }>());
  }

  async createTeacher(userId: number, employeeCode: string, actorId: number): Promise<number> {
    const results = await this.db.batch([
      this.db.prepare('INSERT INTO teachers (user_id, employee_code) VALUES (?, ?)').bind(userId, employeeCode),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'teacher', (SELECT MAX(id) FROM teachers), 'teacher_profile_created', ?)`,
      ).bind(actorId, new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')),
    ]);
    return Number(results[0].meta.last_row_id);
  }

  async updateTeacher(teacherId: number, employeeCode: string, actorId: number): Promise<void> {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    await this.db.batch([
      this.db.prepare('UPDATE teachers SET employee_code = ? WHERE id = ?').bind(employeeCode, teacherId),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'teacher', ?, 'teacher_profile_updated', ?)`,
      ).bind(actorId, teacherId, now),
    ]);
  }

  // 2. Staff information
  async listStaffProfiles(filters: Pagination & {
    status?: string;
    search?: string;
    userId?: number;
  }): Promise<{ rows: StaffProfileRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.userId !== undefined) {
      conditions.push('sp.user_id = ?');
      params.push(filters.userId);
    }
    if (filters.status) {
      conditions.push('sp.status = ?');
      params.push(filters.status);
    }
    if (filters.search) {
      conditions.push('(u.full_name LIKE ? OR sp.employee_code LIKE ? OR sp.designation LIKE ? OR u.email LIKE ?)');
      const like = `%${filters.search}%`;
      params.push(like, like, like, like);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = `FROM staff_profiles sp
      JOIN users u ON u.id = sp.user_id
      JOIN roles r ON r.id = u.role_id`;
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const rows = await this.db.prepare(
      `SELECT sp.id, sp.user_id, sp.employee_code, sp.designation, sp.joined_on, sp.status,
              u.full_name, u.email, u.phone, r.name AS role_name, u.status AS user_status
       ${fromSql} ${whereSql}
       ORDER BY sp.status, u.full_name
       LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<StaffProfileRow>();
    return { rows: rows.results, total: count?.total ?? 0 };
  }

  async getStaffProfile(profileId: number): Promise<StaffProfileRow | null> {
    return this.db.prepare(
      `SELECT sp.id, sp.user_id, sp.employee_code, sp.designation, sp.joined_on, sp.status,
              u.full_name, u.email, u.phone, r.name AS role_name, u.status AS user_status
       FROM staff_profiles sp
       JOIN users u ON u.id = sp.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE sp.id = ? LIMIT 1`,
    ).bind(profileId).first<StaffProfileRow>();
  }

  async staffProfileExistsForUser(userId: number): Promise<boolean> {
    return Boolean(await this.db.prepare('SELECT 1 AS ok FROM staff_profiles WHERE user_id = ? LIMIT 1')
      .bind(userId).first<{ ok: number }>());
  }

  async staffEmployeeCodeExists(employeeCode: string, excludeProfileId?: number): Promise<boolean> {
    const query = excludeProfileId === undefined
      ? this.db.prepare('SELECT 1 AS ok FROM staff_profiles WHERE employee_code = ? LIMIT 1').bind(employeeCode)
      : this.db.prepare('SELECT 1 AS ok FROM staff_profiles WHERE employee_code = ? AND id <> ? LIMIT 1')
        .bind(employeeCode, excludeProfileId);
    return Boolean(await query.first<{ ok: number }>());
  }

  async createStaffProfile(input: {
    userId: number;
    employeeCode: string;
    designation: string;
    joinedOn: string | null;
    actorId: number;
  }): Promise<number> {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const results = await this.db.batch([
      this.db.prepare(
        `INSERT INTO staff_profiles (user_id, employee_code, designation, joined_on, status)
         VALUES (?, ?, ?, ?, 'active')`,
      ).bind(input.userId, input.employeeCode, input.designation, input.joinedOn),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'staff_profile', (SELECT MAX(id) FROM staff_profiles), 'staff_profile_created', ?)`,
      ).bind(input.actorId, now),
    ]);
    return Number(results[0].meta.last_row_id);
  }

  async updateStaffProfile(profileId: number, fields: {
    employeeCode?: string;
    designation?: string;
    joinedOn?: string | null;
    status?: string;
  }, actorId: number): Promise<void> {
    const updates: string[] = [];
    const values: unknown[] = [];
    if (fields.employeeCode !== undefined) {
      updates.push('employee_code = ?');
      values.push(fields.employeeCode);
    }
    if (fields.designation !== undefined) {
      updates.push('designation = ?');
      values.push(fields.designation);
    }
    if (fields.joinedOn !== undefined) {
      updates.push('joined_on = ?');
      values.push(fields.joinedOn);
    }
    if (fields.status !== undefined) {
      updates.push('status = ?');
      values.push(fields.status);
    }
    await this.db.batch([
      this.db.prepare(`UPDATE staff_profiles SET ${updates.join(', ')} WHERE id = ?`).bind(...values, profileId),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'staff_profile', ?, 'staff_profile_updated', ?)`,
      ).bind(actorId, profileId, new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')),
    ]);
  }

  // 3. Subject assignments
  async getBatchSubject(batchSubjectId: number): Promise<{
    id: number;
    batch_id: number;
    subject_id: number;
    batch_status: string;
  } | null> {
    return this.db.prepare(
      `SELECT bs.id, bs.batch_id, bs.subject_id, b.status AS batch_status
       FROM batch_subjects bs JOIN batches b ON b.id = bs.batch_id
       WHERE bs.id = ? LIMIT 1`,
    ).bind(batchSubjectId).first();
  }

  async getBatchStatus(batchId: number): Promise<string | null> {
    const row = await this.db.prepare('SELECT status FROM batches WHERE id = ? LIMIT 1')
      .bind(batchId).first<{ status: string }>();
    return row?.status ?? null;
  }

  async listSubjectAssignments(teacherId: number): Promise<TeacherAssignmentRow[]> {
    const result = await this.db.prepare(
      `SELECT ta.id, ta.teacher_id, ta.batch_subject_id, bs.subject_id,
              s.name AS subject_name, b.id AS batch_id, b.name AS batch_name,
              c.name AS course_name, ay.name AS academic_year_name, br.name AS branch_name
       FROM teacher_assignments ta
       JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
       JOIN subjects s ON s.id = bs.subject_id
       JOIN batches b ON b.id = bs.batch_id
       JOIN courses c ON c.id = b.course_id
       JOIN academic_years ay ON ay.id = b.academic_year_id
       JOIN branches br ON br.id = b.branch_id
       WHERE ta.teacher_id = ?
       ORDER BY b.name, s.name, ta.id`,
    ).bind(teacherId).all<TeacherAssignmentRow>();
    return result.results;
  }

  async assignmentExists(teacherId: number, batchSubjectId: number): Promise<boolean> {
    return Boolean(await this.db.prepare(
      'SELECT 1 AS ok FROM teacher_assignments WHERE teacher_id = ? AND batch_subject_id = ? LIMIT 1',
    ).bind(teacherId, batchSubjectId).first<{ ok: number }>());
  }

  async createSubjectAssignment(teacherId: number, batchSubjectId: number, actorId: number): Promise<number> {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const results = await this.db.batch([
      this.db.prepare(
        'INSERT INTO teacher_assignments (teacher_id, batch_subject_id) VALUES (?, ?)',
      ).bind(teacherId, batchSubjectId),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'teacher', ?, 'subject_assigned', ?)`,
      ).bind(actorId, teacherId, now),
    ]);
    return Number(results[0].meta.last_row_id);
  }

  async createBatchAssignments(teacherId: number, batchSubjectIds: number[], actorId: number): Promise<void> {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const statements = batchSubjectIds.map((batchSubjectId) => this.db.prepare(
      'INSERT INTO teacher_assignments (teacher_id, batch_subject_id) VALUES (?, ?)',
    ).bind(teacherId, batchSubjectId));
    statements.push(this.db.prepare(
      `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
       VALUES (?, 'teacher', ?, 'batch_subjects_assigned', ?, ?)`,
    ).bind(actorId, teacherId, `Added ${batchSubjectIds.length} batch subject assignment(s)`, now));
    await this.db.batch(statements);
  }

  async listBatchAssignments(teacherId: number): Promise<TeacherBatchAssignmentRow[]> {
    const result = await this.db.prepare(
      `SELECT b.id AS batch_id, b.name AS batch_name, c.name AS course_name,
              ay.name AS academic_year_name, br.name AS branch_name,
              GROUP_CONCAT(DISTINCT s.id) AS subject_ids,
              GROUP_CONCAT(DISTINCT s.name) AS subject_names
       FROM teacher_assignments ta
       JOIN batch_subjects bs ON bs.id = ta.batch_subject_id
       JOIN subjects s ON s.id = bs.subject_id
       JOIN batches b ON b.id = bs.batch_id
       JOIN courses c ON c.id = b.course_id
       JOIN academic_years ay ON ay.id = b.academic_year_id
       JOIN branches br ON br.id = b.branch_id
       WHERE ta.teacher_id = ?
       GROUP BY b.id
       ORDER BY b.name`,
    ).bind(teacherId).all<TeacherBatchAssignmentRow>();
    return result.results;
  }

  async getAssignment(assignmentId: number): Promise<{ id: number; teacher_id: number } | null> {
    return this.db.prepare('SELECT id, teacher_id FROM teacher_assignments WHERE id = ? LIMIT 1')
      .bind(assignmentId).first();
  }

  async deleteAssignment(assignmentId: number, actorId: number, teacherId: number): Promise<void> {
    await this.db.batch([
      this.db.prepare('DELETE FROM teacher_assignments WHERE id = ? AND teacher_id = ?')
        .bind(assignmentId, teacherId),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'teacher', ?, 'subject_assignment_removed', ?)`,
      ).bind(actorId, teacherId, new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')),
    ]);
  }

  async getBatchSubjectIds(batchId: number, subjectIds: number[]): Promise<number[]> {
    if (!subjectIds.length) return [];
    const placeholders = subjectIds.map(() => '?').join(', ');
    const result = await this.db.prepare(
      `SELECT id FROM batch_subjects WHERE batch_id = ? AND subject_id IN (${placeholders})`,
    ).bind(batchId, ...subjectIds).all<{ id: number }>();
    return result.results.map((row) => row.id);
  }

  // 5. Leave management
  async listLeaves(filters: Pagination & {
    teacherId?: number;
    status?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<{ rows: TeacherLeaveRow[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.teacherId !== undefined) {
      conditions.push('tl.teacher_id = ?');
      params.push(filters.teacherId);
    }
    if (filters.status) {
      conditions.push('tl.status = ?');
      params.push(filters.status);
    }
    if (filters.fromDate) {
      conditions.push('tl.end_date >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      conditions.push('tl.start_date <= ?');
      params.push(filters.toDate);
    }
    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromSql = 'FROM teacher_leaves tl JOIN teachers t ON t.id = tl.teacher_id JOIN users u ON u.id = t.user_id';
    const count = await this.db.prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
      .bind(...params).first<{ total: number }>();
    const rows = await this.db.prepare(
      `SELECT tl.id, tl.teacher_id, u.full_name AS teacher_name,
              tl.start_date, tl.end_date, tl.status
       ${fromSql} ${whereSql}
       ORDER BY tl.start_date DESC, tl.id DESC LIMIT ? OFFSET ?`,
    ).bind(...params, filters.limit, (filters.page - 1) * filters.limit).all<TeacherLeaveRow>();
    return { rows: rows.results, total: count?.total ?? 0 };
  }

  async hasOverlappingLeave(
    teacherId: number,
    startDate: string,
    endDate: string,
    status: 'pending' | 'approved',
    excludeLeaveId?: number,
  ): Promise<boolean> {
    const exclusion = excludeLeaveId === undefined ? '' : 'AND id <> ?';
    const values: unknown[] = [teacherId, endDate, startDate, status];
    if (excludeLeaveId !== undefined) values.push(excludeLeaveId);
    const row = await this.db.prepare(
      `SELECT 1 AS ok FROM teacher_leaves
       WHERE teacher_id = ? AND start_date <= ? AND end_date >= ? AND status = ?
       ${exclusion} LIMIT 1`,
    ).bind(...values).first<{ ok: number }>();
    return Boolean(row);
  }

  async createLeave(teacherId: number, startDate: string, endDate: string, actorId: number): Promise<number> {
    const results = await this.db.batch([
      this.db.prepare(
        `INSERT INTO teacher_leaves (teacher_id, start_date, end_date, status)
         VALUES (?, ?, ?, 'pending')`,
      ).bind(teacherId, startDate, endDate),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'teacher', ?, 'leave_requested', ?)`,
      ).bind(actorId, teacherId, new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')),
    ]);
    return Number(results[0].meta.last_row_id);
  }

  async getLeave(leaveId: number): Promise<TeacherLeaveRow | null> {
    return this.db.prepare(
      `SELECT tl.id, tl.teacher_id, u.full_name AS teacher_name,
              tl.start_date, tl.end_date, tl.status
       FROM teacher_leaves tl
       JOIN teachers t ON t.id = tl.teacher_id
       JOIN users u ON u.id = t.user_id
       WHERE tl.id = ? LIMIT 1`,
    ).bind(leaveId).first<TeacherLeaveRow>();
  }

  async decideLeave(leaveId: number, decision: 'approved' | 'rejected', actorId: number, teacherId: number): Promise<boolean> {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const results = await this.db.batch([
      decision === 'approved'
        ? this.db
            .prepare(
              `UPDATE teacher_leaves SET status = 'approved'
               WHERE id = ? AND status = 'pending'
                 AND NOT EXISTS (
                   SELECT 1 FROM teacher_leaves other
                   WHERE other.teacher_id = teacher_leaves.teacher_id
                     AND other.id <> teacher_leaves.id
                     AND other.status = 'approved'
                     AND other.start_date <= teacher_leaves.end_date
                     AND other.end_date >= teacher_leaves.start_date
                 )`,
            )
            .bind(leaveId)
        : this.db
            .prepare("UPDATE teacher_leaves SET status = 'rejected' WHERE id = ? AND status = 'pending'")
            .bind(leaveId),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
           SELECT ?, 'teacher', ?, ?, ?
           WHERE changes() > 0`,
        )
        .bind(actorId, teacherId, `leave_${decision}`, now),
    ]);
    return Number(results[0].meta.changes ?? 0) > 0;
  }

  async checkTeacherScheduleAvailability(
    teacherId: number,
    date: string,
    startTime: string,
    endTime: string,
    weekday: number,
  ): Promise<{
    availableWindowMatched: boolean;
    hasAvailabilityWindows: boolean;
    onApprovedLeave: boolean;
    conflictingLectures: Array<{ id: number; starts_at: string; ends_at: string }>;
  }> {
    const [windowsRes, leaveRow, lecturesRes] = await Promise.all([
      this.db
        .prepare('SELECT start_time, end_time FROM teacher_availability WHERE teacher_id = ? AND weekday = ?')
        .bind(teacherId, weekday)
        .all<{ start_time: string; end_time: string }>(),
      this.db
        .prepare(
          `SELECT 1 AS on_leave FROM teacher_leaves
           WHERE teacher_id = ? AND status = 'approved' AND start_date <= ? AND end_date >= ? LIMIT 1`,
        )
        .bind(teacherId, date, date)
        .first<{ on_leave: number }>(),
      this.db
        .prepare(
          `SELECT id, starts_at, ends_at FROM lecture_schedules
           WHERE teacher_id = ? AND status = 'scheduled' AND substr(starts_at, 1, 10) = ?`,
        )
        .bind(teacherId, date)
        .all<{ id: number; starts_at: string; ends_at: string }>(),
    ]);
    const windows = windowsRes.results;
    const hasAvailabilityWindows = windows.length > 0;
    const availableWindowMatched =
      !hasAvailabilityWindows ||
      windows.some((w) => w.start_time <= startTime && w.end_time >= endTime);
    return {
      availableWindowMatched,
      hasAvailabilityWindows,
      onApprovedLeave: Boolean(leaveRow),
      conflictingLectures: lecturesRes.results,
    };
  }

  // 6. Teacher availability
  async listAvailability(teacherId: number): Promise<TeacherAvailabilityRow[]> {
    const result = await this.db.prepare(
      `SELECT id, teacher_id, weekday, start_time, end_time
       FROM teacher_availability WHERE teacher_id = ?
       ORDER BY weekday, start_time, id`,
    ).bind(teacherId).all<TeacherAvailabilityRow>();
    return result.results;
  }

  async hasOverlappingAvailability(
    teacherId: number,
    weekday: number,
    startTime: string,
    endTime: string,
    excludeId?: number,
  ): Promise<boolean> {
    const exclusion = excludeId === undefined ? '' : 'AND id <> ?';
    const values: unknown[] = [teacherId, weekday, endTime, startTime];
    if (excludeId !== undefined) values.push(excludeId);
    const row = await this.db.prepare(
      `SELECT 1 AS ok FROM teacher_availability
       WHERE teacher_id = ? AND weekday = ? AND start_time < ? AND end_time > ?
       ${exclusion} LIMIT 1`,
    ).bind(...values).first<{ ok: number }>();
    return Boolean(row);
  }

  async createAvailability(
    teacherId: number,
    weekday: number,
    startTime: string,
    endTime: string,
    actorId: number,
  ): Promise<number> {
    const results = await this.db.batch([
      this.db.prepare(
        'INSERT INTO teacher_availability (teacher_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)',
      ).bind(teacherId, weekday, startTime, endTime),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'teacher', ?, 'availability_added', ?)`,
      ).bind(actorId, teacherId, new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')),
    ]);
    return Number(results[0].meta.last_row_id);
  }

  async getAvailability(availabilityId: number): Promise<TeacherAvailabilityRow | null> {
    return this.db.prepare(
      'SELECT id, teacher_id, weekday, start_time, end_time FROM teacher_availability WHERE id = ? LIMIT 1',
    ).bind(availabilityId).first<TeacherAvailabilityRow>();
  }

  async deleteAvailability(availabilityId: number, teacherId: number, actorId: number): Promise<void> {
    await this.db.batch([
      this.db.prepare('DELETE FROM teacher_availability WHERE id = ? AND teacher_id = ?')
        .bind(availabilityId, teacherId),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, created_at)
         VALUES (?, 'teacher', ?, 'availability_removed', ?)`,
      ).bind(actorId, teacherId, new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')),
    ]);
  }

  // 7. Staff access permissions: permission grants are global to the teacher role.
  async listRoles(): Promise<RoleRow[]> {
    const result = await this.db.prepare('SELECT id, name, description FROM roles ORDER BY name')
      .all<RoleRow>();
    return result.results;
  }

  async listPermissions(): Promise<PermissionRow[]> {
    const result = await this.db.prepare(
      `SELECT p.id, p.code, p.module, p.description,
              CASE WHEN rp.id IS NULL THEN 0 ELSE 1 END AS assigned_to_teacher
       FROM permissions p
       LEFT JOIN roles r ON r.name = 'teacher'
       LEFT JOIN role_permissions rp ON rp.permission_id = p.id AND rp.role_id = r.id
       ORDER BY p.module, p.code`,
    ).all<PermissionRow>();
    return result.results;
  }

  async getTeacherRole(): Promise<{ id: number; name: string } | null> {
    return this.db.prepare("SELECT id, name FROM roles WHERE name = 'teacher' LIMIT 1")
      .first();
  }

  async getPermission(permissionCode: string): Promise<{ id: number; code: string } | null> {
    return this.db.prepare('SELECT id, code FROM permissions WHERE code = ? LIMIT 1')
      .bind(permissionCode).first();
  }

  async setTeacherPermission(
    permissionId: number,
    roleId: number,
    permissionCode: string,
    grant: boolean,
    actorId: number,
  ): Promise<void> {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const mutation = grant
      ? this.db.prepare(
        'INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?) ON CONFLICT(role_id, permission_id) DO NOTHING',
      ).bind(roleId, permissionId)
      : this.db.prepare('DELETE FROM role_permissions WHERE role_id = ? AND permission_id = ?')
        .bind(roleId, permissionId);
    await this.db.batch([
      mutation,
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, 'role', ?, ?, ?, ?)`,
      ).bind(actorId, roleId, grant ? 'teacher_permission_granted' : 'teacher_permission_revoked', permissionCode, now),
    ]);
  }

  async getStaffAccessUser(userId: number): Promise<{
    id: number;
    full_name: string;
    status: string;
    role_name: string;
    has_staff_profile: number;
    has_teacher_profile: number;
  } | null> {
    return this.db.prepare(
      `SELECT u.id, u.full_name, u.status, r.name AS role_name,
              EXISTS(SELECT 1 FROM staff_profiles sp WHERE sp.user_id = u.id) AS has_staff_profile,
              EXISTS(SELECT 1 FROM teachers t WHERE t.user_id = u.id) AS has_teacher_profile
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
    ).bind(userId).first();
  }

  async updateUserAccess(userId: number, status: string, actorId: number): Promise<void> {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    await this.db.batch([
      this.db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?')
        .bind(status, now, userId),
      this.db.prepare(
        `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
         VALUES (?, 'user', ?, 'staff_access_updated', ?, ?)`,
      ).bind(actorId, userId, `status=${status}`, now),
    ]);
  }
}
