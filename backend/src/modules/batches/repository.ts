import type {
  AcademicYearRow,
  BatchRow,
  BatchStudentRow,
  BatchSubjectRow,
  CourseRow,
  CourseSubjectRow,
  RoomAllocationRow,
  RoomRow,
  SubjectRow,
} from './types';

type Page<T> = { items: T[]; total: number };

export class BatchesRepository {
  constructor(private readonly db: D1Database) {}

  // 1. Batch creation and seat availability.
  async listBatches(filters: {
    branchId?: number;
    academicYearId?: number;
    courseId?: number;
    status?: string;
    onlyWithSeats?: boolean;
    page: number;
    limit: number;
  }): Promise<Page<BatchRow>> {
    const { where, params } = this.batchFilters(filters);
    const [rows, count] = await Promise.all([
      this.db
        .prepare(
          `SELECT b.id, b.branch_id, br.name AS branch_name, b.academic_year_id,
                  ay.name AS academic_year_name, ay.status AS academic_year_status,
                  b.course_id, c.name AS course_name, b.name, b.capacity, b.status,
                  es.active_students, es.available_seats
           FROM batches b
           JOIN branches br ON br.id = b.branch_id
           JOIN academic_years ay ON ay.id = b.academic_year_id
           JOIN courses c ON c.id = b.course_id
           JOIN v_enrollment_summary es ON es.batch_id = b.id
           ${where}
           ORDER BY ay.start_date DESC, br.name, b.name
           LIMIT ? OFFSET ?`,
        )
        .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
        .all<BatchRow>(),
      this.db
        .prepare(
          `SELECT COUNT(*) AS total
           FROM batches b
           JOIN v_enrollment_summary es ON es.batch_id = b.id
           ${where}`,
        )
        .bind(...params)
        .first<{ total: number }>(),
    ]);
    return { items: rows.results, total: count?.total ?? 0 };
  }

  async getBatch(id: number): Promise<BatchRow | null> {
    return this.db
      .prepare(
        `SELECT b.id, b.branch_id, br.name AS branch_name, b.academic_year_id,
                ay.name AS academic_year_name, ay.status AS academic_year_status,
                b.course_id, c.name AS course_name, b.name, b.capacity, b.status,
                es.active_students, es.available_seats
         FROM batches b
         JOIN branches br ON br.id = b.branch_id
         JOIN academic_years ay ON ay.id = b.academic_year_id
         JOIN courses c ON c.id = b.course_id
         JOIN v_enrollment_summary es ON es.batch_id = b.id
         WHERE b.id = ?`,
      )
      .bind(id)
      .first<BatchRow>();
  }

  async createBatch(input: {
    branchId: number;
    academicYearId: number;
    courseId: number;
    name: string;
    capacity: number;
  }): Promise<number> {
    const result = await this.db
      .prepare(
        `INSERT INTO batches (branch_id, academic_year_id, course_id, name, capacity, status)
         VALUES (?, ?, ?, ?, ?, 'active')`,
      )
      .bind(input.branchId, input.academicYearId, input.courseId, input.name, input.capacity)
      .run();
    return Number(result.meta.last_row_id);
  }

  async batchNameExists(branchId: number, academicYearId: number, name: string, exceptId?: number) {
    const sql = exceptId === undefined
      ? 'SELECT 1 AS found FROM batches WHERE branch_id = ? AND academic_year_id = ? AND name = ?'
      : 'SELECT 1 AS found FROM batches WHERE branch_id = ? AND academic_year_id = ? AND name = ? AND id <> ?';
    const statement = this.db.prepare(sql);
    const row = exceptId === undefined
      ? await statement.bind(branchId, academicYearId, name).first<{ found: number }>()
      : await statement.bind(branchId, academicYearId, name, exceptId).first<{ found: number }>();
    return Boolean(row);
  }

  async updateBatch(id: number, patch: { name?: string; capacity?: number; status?: string }) {
    const assignments: string[] = [];
    const values: (string | number)[] = [];
    if (patch.name !== undefined) {
      assignments.push('name = ?');
      values.push(patch.name);
    }
    if (patch.capacity !== undefined) {
      assignments.push('capacity = ?');
      values.push(patch.capacity);
    }
    if (patch.status !== undefined) {
      assignments.push('status = ?');
      values.push(patch.status);
    }
    await this.db.prepare(`UPDATE batches SET ${assignments.join(', ')} WHERE id = ?`).bind(...values, id).run();
  }

  async hasScheduledRoomTooSmall(batchId: number, capacity: number) {
    const row = await this.db
      .prepare(
        `SELECT 1 AS found
         FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         JOIN rooms r ON r.id = l.room_id
         WHERE bs.batch_id = ? AND l.status = 'scheduled' AND r.capacity < ?
         LIMIT 1`,
      )
      .bind(batchId, capacity)
      .first<{ found: number }>();
    return Boolean(row);
  }

  private batchFilters(filters: {
    branchId?: number;
    academicYearId?: number;
    courseId?: number;
    status?: string;
    onlyWithSeats?: boolean;
  }) {
    const conditions: string[] = [];
    const params: (number | string)[] = [];
    if (filters.branchId !== undefined) {
      conditions.push('b.branch_id = ?');
      params.push(filters.branchId);
    }
    if (filters.academicYearId !== undefined) {
      conditions.push('b.academic_year_id = ?');
      params.push(filters.academicYearId);
    }
    if (filters.courseId !== undefined) {
      conditions.push('b.course_id = ?');
      params.push(filters.courseId);
    }
    if (filters.status !== undefined) {
      conditions.push('b.status = ?');
      params.push(filters.status);
    }
    if (filters.onlyWithSeats) conditions.push('es.available_seats > 0');
    return {
      where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
      params,
    };
  }

  // 2. Class management: course master records.
  async listCourses(filters: { search?: string; page: number; limit: number }): Promise<Page<CourseRow>> {
    const search = filters.search ? `%${filters.search}%` : null;
    const where = search ? 'WHERE c.name LIKE ? OR c.code LIKE ?' : '';
    const params = search ? [search, search] : [];
    const [rows, count] = await Promise.all([
      this.db
        .prepare(
          `SELECT c.id, c.name, c.code, COUNT(DISTINCT cs.subject_id) AS subject_count
           FROM courses c LEFT JOIN course_subjects cs ON cs.course_id = c.id
           ${where}
           GROUP BY c.id ORDER BY c.name LIMIT ? OFFSET ?`,
        )
        .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
        .all<CourseRow>(),
      this.db.prepare(`SELECT COUNT(*) AS total FROM courses c ${where}`).bind(...params).first<{ total: number }>(),
    ]);
    return { items: rows.results, total: count?.total ?? 0 };
  }

  async getCourse(id: number) {
    return this.db
      .prepare(
        `SELECT c.id, c.name, c.code, COUNT(DISTINCT cs.subject_id) AS subject_count
         FROM courses c LEFT JOIN course_subjects cs ON cs.course_id = c.id
         WHERE c.id = ? GROUP BY c.id`,
      )
      .bind(id)
      .first<CourseRow>();
  }

  async courseCodeExists(code: string, exceptId?: number) {
    const sql = exceptId === undefined
      ? 'SELECT 1 AS found FROM courses WHERE code = ?'
      : 'SELECT 1 AS found FROM courses WHERE code = ? AND id <> ?';
    const statement = this.db.prepare(sql);
    const row = exceptId === undefined
      ? await statement.bind(code).first<{ found: number }>()
      : await statement.bind(code, exceptId).first<{ found: number }>();
    return Boolean(row);
  }

  async createCourse(input: { name: string; code: string }) {
    const result = await this.db
      .prepare('INSERT INTO courses (name, code) VALUES (?, ?)')
      .bind(input.name, input.code)
      .run();
    return Number(result.meta.last_row_id);
  }

  async updateCourse(id: number, patch: { name?: string; code?: string }) {
    const assignments: string[] = [];
    const values: string[] = [];
    if (patch.name !== undefined) {
      assignments.push('name = ?');
      values.push(patch.name);
    }
    if (patch.code !== undefined) {
      assignments.push('code = ?');
      values.push(patch.code);
    }
    await this.db.prepare(`UPDATE courses SET ${assignments.join(', ')} WHERE id = ?`).bind(...values, id).run();
  }

  async exists(table: 'branches' | 'courses' | 'subjects' | 'academic_years' | 'rooms' | 'batches' | 'students', id: number) {
    const row = await this.db.prepare(`SELECT 1 AS found FROM ${table} WHERE id = ?`).bind(id).first<{ found: number }>();
    return Boolean(row);
  }

  // 3. Subject master records and their course/batch mappings.
  async listSubjects(filters: {
    courseId?: number;
    search?: string;
    page: number;
    limit: number;
  }): Promise<Page<SubjectRow>> {
    const conditions: string[] = [];
    const params: (number | string)[] = [];
    if (filters.courseId !== undefined) {
      conditions.push('EXISTS (SELECT 1 FROM course_subjects cs WHERE cs.subject_id = s.id AND cs.course_id = ?)');
      params.push(filters.courseId);
    }
    if (filters.search) {
      conditions.push('(s.name LIKE ? OR s.code LIKE ?)');
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows, count] = await Promise.all([
      this.db
        .prepare(`SELECT s.id, s.name, s.code FROM subjects s ${where} ORDER BY s.name LIMIT ? OFFSET ?`)
        .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
        .all<SubjectRow>(),
      this.db.prepare(`SELECT COUNT(*) AS total FROM subjects s ${where}`).bind(...params).first<{ total: number }>(),
    ]);
    return { items: rows.results, total: count?.total ?? 0 };
  }

  async getSubject(id: number) {
    return this.db.prepare('SELECT id, name, code FROM subjects WHERE id = ?').bind(id).first<SubjectRow>();
  }

  async subjectCodeExists(code: string, exceptId?: number) {
    const sql = exceptId === undefined
      ? 'SELECT 1 AS found FROM subjects WHERE code = ?'
      : 'SELECT 1 AS found FROM subjects WHERE code = ? AND id <> ?';
    const statement = this.db.prepare(sql);
    const row = exceptId === undefined
      ? await statement.bind(code).first<{ found: number }>()
      : await statement.bind(code, exceptId).first<{ found: number }>();
    return Boolean(row);
  }

  async createSubject(input: { name: string; code: string }) {
    const result = await this.db
      .prepare('INSERT INTO subjects (name, code) VALUES (?, ?)')
      .bind(input.name, input.code)
      .run();
    return Number(result.meta.last_row_id);
  }

  async updateSubject(id: number, patch: { name?: string; code?: string }) {
    const assignments: string[] = [];
    const values: string[] = [];
    if (patch.name !== undefined) {
      assignments.push('name = ?');
      values.push(patch.name);
    }
    if (patch.code !== undefined) {
      assignments.push('code = ?');
      values.push(patch.code);
    }
    await this.db.prepare(`UPDATE subjects SET ${assignments.join(', ')} WHERE id = ?`).bind(...values, id).run();
  }

  async listCourseSubjects(courseId: number): Promise<CourseSubjectRow[]> {
    const result = await this.db
      .prepare(
        `SELECT cs.course_id, s.id AS subject_id, s.name AS subject_name, s.code AS subject_code
         FROM course_subjects cs JOIN subjects s ON s.id = cs.subject_id
         WHERE cs.course_id = ? ORDER BY s.name`,
      )
      .bind(courseId)
      .all<CourseSubjectRow>();
    return result.results;
  }

  async courseHasSubject(courseId: number, subjectId: number) {
    const row = await this.db
      .prepare('SELECT 1 AS found FROM course_subjects WHERE course_id = ? AND subject_id = ?')
      .bind(courseId, subjectId)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async addCourseSubject(courseId: number, subjectId: number) {
    await this.db.prepare('INSERT INTO course_subjects (course_id, subject_id) VALUES (?, ?)').bind(courseId, subjectId).run();
  }

  async removeCourseSubject(courseId: number, subjectId: number) {
    await this.db.prepare('DELETE FROM course_subjects WHERE course_id = ? AND subject_id = ?').bind(courseId, subjectId).run();
  }

  async subjectUsedByCourseBatch(courseId: number, subjectId: number) {
    const row = await this.db
      .prepare(
        `SELECT 1 AS found FROM batches b
         JOIN batch_subjects bs ON bs.batch_id = b.id
         WHERE b.course_id = ? AND bs.subject_id = ? LIMIT 1`,
      )
      .bind(courseId, subjectId)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async listBatchSubjects(batchId: number): Promise<BatchSubjectRow[]> {
    const result = await this.db
      .prepare(
        `SELECT bs.id, bs.batch_id, s.id AS subject_id, s.name AS subject_name, s.code AS subject_code
         FROM batch_subjects bs JOIN subjects s ON s.id = bs.subject_id
         WHERE bs.batch_id = ? ORDER BY s.name`,
      )
      .bind(batchId)
      .all<BatchSubjectRow>();
    return result.results;
  }

  async batchHasSubject(batchId: number, subjectId: number) {
    const row = await this.db
      .prepare('SELECT 1 AS found FROM batch_subjects WHERE batch_id = ? AND subject_id = ?')
      .bind(batchId, subjectId)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async addBatchSubject(batchId: number, subjectId: number) {
    const result = await this.db
      .prepare('INSERT INTO batch_subjects (batch_id, subject_id) VALUES (?, ?)')
      .bind(batchId, subjectId)
      .run();
    return Number(result.meta.last_row_id);
  }

  async batchSubjectHasSchedules(batchId: number, subjectId: number) {
    const row = await this.db
      .prepare(
        `SELECT 1 AS found FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         WHERE bs.batch_id = ? AND bs.subject_id = ? LIMIT 1`,
      )
      .bind(batchId, subjectId)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async removeBatchSubject(batchId: number, subjectId: number) {
    await this.db.prepare('DELETE FROM batch_subjects WHERE batch_id = ? AND subject_id = ?').bind(batchId, subjectId).run();
  }

  // 4. Classrooms, 5. room reservations, and 6. seating capacity.
  async listRooms(filters: { branchId?: number; page: number; limit: number }): Promise<Page<RoomRow>> {
    const where = filters.branchId === undefined ? '' : 'WHERE r.branch_id = ?';
    const params = filters.branchId === undefined ? [] : [filters.branchId];
    const [rows, count] = await Promise.all([
      this.db
        .prepare(
          `SELECT r.id, r.branch_id, b.name AS branch_name, r.name, r.capacity
           FROM rooms r JOIN branches b ON b.id = r.branch_id ${where}
           ORDER BY b.name, r.name LIMIT ? OFFSET ?`,
        )
        .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
        .all<RoomRow>(),
      this.db.prepare(`SELECT COUNT(*) AS total FROM rooms r ${where}`).bind(...params).first<{ total: number }>(),
    ]);
    return { items: rows.results, total: count?.total ?? 0 };
  }

  async getRoom(id: number) {
    return this.db
      .prepare(
        `SELECT r.id, r.branch_id, b.name AS branch_name, r.name, r.capacity
         FROM rooms r JOIN branches b ON b.id = r.branch_id WHERE r.id = ?`,
      )
      .bind(id)
      .first<RoomRow>();
  }

  async roomNameExists(branchId: number, name: string, exceptId?: number) {
    const sql = exceptId === undefined
      ? 'SELECT 1 AS found FROM rooms WHERE branch_id = ? AND name = ?'
      : 'SELECT 1 AS found FROM rooms WHERE branch_id = ? AND name = ? AND id <> ?';
    const statement = this.db.prepare(sql);
    const row = exceptId === undefined
      ? await statement.bind(branchId, name).first<{ found: number }>()
      : await statement.bind(branchId, name, exceptId).first<{ found: number }>();
    return Boolean(row);
  }

  async createRoom(input: { branchId: number; name: string; capacity: number }) {
    const result = await this.db
      .prepare('INSERT INTO rooms (branch_id, name, capacity) VALUES (?, ?, ?)')
      .bind(input.branchId, input.name, input.capacity)
      .run();
    return Number(result.meta.last_row_id);
  }

  async updateRoom(id: number, patch: { name?: string; capacity?: number }) {
    const assignments: string[] = [];
    const values: (string | number)[] = [];
    if (patch.name !== undefined) {
      assignments.push('name = ?');
      values.push(patch.name);
    }
    if (patch.capacity !== undefined) {
      assignments.push('capacity = ?');
      values.push(patch.capacity);
    }
    await this.db.prepare(`UPDATE rooms SET ${assignments.join(', ')} WHERE id = ?`).bind(...values, id).run();
  }

  async hasScheduledBatchAboveRoomCapacity(roomId: number, capacity: number) {
    const row = await this.db
      .prepare(
        `SELECT 1 AS found FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         JOIN batches b ON b.id = bs.batch_id
         WHERE l.room_id = ? AND l.status = 'scheduled' AND b.capacity > ? LIMIT 1`,
      )
      .bind(roomId, capacity)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async listRoomAllocations(roomId: number, filters: {
    from?: string;
    to?: string;
    page: number;
    limit: number;
  }): Promise<Page<RoomAllocationRow>> {
    const conditions = ['l.room_id = ?'];
    const params: (string | number)[] = [roomId];
    if (filters.from !== undefined) {
      conditions.push('l.ends_at > ?');
      params.push(filters.from);
    }
    if (filters.to !== undefined) {
      conditions.push('l.starts_at < ?');
      params.push(filters.to);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;
    const [rows, count] = await Promise.all([
      this.db
        .prepare(
          `SELECT l.id AS lecture_id, l.batch_subject_id, b.id AS batch_id, b.name AS batch_name,
                  s.name AS subject_name, l.teacher_id, u.full_name AS teacher_name,
                  r.id AS room_id, r.name AS room_name, l.starts_at, l.ends_at, l.status
           FROM lecture_schedules l
           JOIN batch_subjects bs ON bs.id = l.batch_subject_id
           JOIN batches b ON b.id = bs.batch_id
           JOIN subjects s ON s.id = bs.subject_id
           JOIN teachers t ON t.id = l.teacher_id
           JOIN users u ON u.id = t.user_id
           JOIN rooms r ON r.id = l.room_id
           ${where}
           ORDER BY l.starts_at LIMIT ? OFFSET ?`,
        )
        .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
        .all<RoomAllocationRow>(),
      this.db.prepare(`SELECT COUNT(*) AS total FROM lecture_schedules l ${where}`).bind(...params).first<{ total: number }>(),
    ]);
    return { items: rows.results, total: count?.total ?? 0 };
  }

  async getLectureForRoomAllocation(lectureId: number) {
    return this.db
      .prepare(
        `SELECT l.id, l.batch_subject_id, l.room_id, l.starts_at, l.ends_at, l.status,
                b.id AS batch_id, b.branch_id, b.capacity, b.status AS batch_status,
                r.branch_id AS room_branch_id, r.capacity AS room_capacity
         FROM lecture_schedules l
         JOIN batch_subjects bs ON bs.id = l.batch_subject_id
         JOIN batches b ON b.id = bs.batch_id
         JOIN rooms r ON r.id = l.room_id
         WHERE l.id = ?`,
      )
      .bind(lectureId)
      .first<{
        id: number;
        batch_subject_id: number;
        room_id: number;
        starts_at: string;
        ends_at: string;
        status: string;
        batch_id: number;
        branch_id: number;
        capacity: number;
        batch_status: string;
        room_branch_id: number;
        room_capacity: number;
      }>();
  }

  async getRoomForAllocation(roomId: number) {
    return this.db
      .prepare('SELECT id, branch_id, capacity FROM rooms WHERE id = ?')
      .bind(roomId)
      .first<{ id: number; branch_id: number; capacity: number }>();
  }

  async hasRoomConflict(roomId: number, lectureId: number, startsAt: string, endsAt: string) {
    const row = await this.db
      .prepare(
        `SELECT 1 AS found FROM lecture_schedules
         WHERE room_id = ? AND id <> ? AND status = 'scheduled'
           AND starts_at < ? AND ends_at > ? LIMIT 1`,
      )
      .bind(roomId, lectureId, endsAt, startsAt)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async allocateRoom(roomId: number, lectureId: number) {
    await this.db
      .prepare("UPDATE lecture_schedules SET room_id = ? WHERE id = ? AND status = 'scheduled'")
      .bind(roomId, lectureId)
      .run();
  }

  // 7. Student allocation uses enrollments as the canonical historical record.
  async listBatchStudents(batchId: number, filters: {
    status?: string;
    search?: string;
    page: number;
    limit: number;
  }): Promise<Page<BatchStudentRow>> {
    const conditions = ['e.batch_id = ?'];
    const params: (string | number)[] = [batchId];
    if (filters.status !== undefined) {
      conditions.push('e.status = ?');
      params.push(filters.status);
    }
    if (filters.search) {
      conditions.push('(s.name LIKE ? OR s.admission_number LIKE ?)');
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;
    const [rows, count] = await Promise.all([
      this.db
        .prepare(
          `SELECT e.id AS enrollment_id, s.id AS student_id, s.name AS student_name,
                  s.admission_number, u.email, u.phone, e.start_date AS enrollment_start_date,
                  e.end_date AS enrollment_end_date, e.status AS enrollment_status
           FROM enrollments e
           JOIN students s ON s.id = e.student_id
           JOIN users u ON u.id = s.user_id
           ${where}
           ORDER BY s.name LIMIT ? OFFSET ?`,
        )
        .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
        .all<BatchStudentRow>(),
      this.db
        .prepare(`SELECT COUNT(*) AS total FROM enrollments e JOIN students s ON s.id = e.student_id ${where}`)
        .bind(...params)
        .first<{ total: number }>(),
    ]);
    return { items: rows.results, total: count?.total ?? 0 };
  }

  async getStudentStatus(studentId: number) {
    return this.db.prepare('SELECT id, status FROM students WHERE id = ?').bind(studentId).first<{ id: number; status: string }>();
  }

  async hasActiveEnrollment(studentId: number, batchId: number) {
    const row = await this.db
      .prepare("SELECT 1 AS found FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active' LIMIT 1")
      .bind(studentId, batchId)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async enrollmentExistsOnDate(studentId: number, batchId: number, startDate: string) {
    const row = await this.db
      .prepare('SELECT 1 AS found FROM enrollments WHERE student_id = ? AND batch_id = ? AND start_date = ? LIMIT 1')
      .bind(studentId, batchId, startDate)
      .first<{ found: number }>();
    return Boolean(row);
  }

  async createEnrollmentIfSeatAvailable(input: {
    studentId: number;
    batchId: number;
    startDate: string;
    actorId: number;
    now: string;
  }) {
    const results = await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO enrollments (student_id, batch_id, start_date, end_date, status)
           SELECT ?, ?, ?, NULL, 'active'
           WHERE EXISTS (SELECT 1 FROM batches WHERE id = ? AND status = 'active')
             AND EXISTS (SELECT 1 FROM students WHERE id = ? AND status = 'active')
             AND (SELECT COUNT(*) FROM enrollments WHERE batch_id = ? AND status = 'active')
                 < (SELECT capacity FROM batches WHERE id = ?)
             AND NOT EXISTS (
               SELECT 1 FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active'
             )
             AND NOT EXISTS (
               SELECT 1 FROM enrollments WHERE student_id = ? AND batch_id = ? AND start_date = ?
             )`,
        )
        .bind(
          input.studentId,
          input.batchId,
          input.startDate,
          input.batchId,
          input.studentId,
          input.batchId,
          input.batchId,
          input.studentId,
          input.batchId,
          input.studentId,
          input.batchId,
          input.startDate,
        ),
      this.db
        .prepare(
          `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
           SELECT ?, 'enrollment', id, 'allocated', ?, ?
           FROM enrollments
           WHERE student_id = ? AND batch_id = ? AND start_date = ? AND status = 'active'
             AND changes() = 1
           ORDER BY id DESC LIMIT 1`,
        )
        .bind(
          input.actorId,
          `Allocated to batch ${input.batchId}`,
          input.now,
          input.studentId,
          input.batchId,
          input.startDate,
        ),
    ]);
    return Number(results[0].meta.changes ?? 0) > 0;
  }

  async listBatchTeachers(batchId: number) {
    const rows = await this.db
      .prepare(
        `SELECT ta.id AS assignment_id, t.id AS teacher_id, t.employee_code,
                u.full_name AS teacher_name, u.email, u.status AS user_status,
                bs.id AS batch_subject_id, s.id AS subject_id, s.name AS subject_name, s.code AS subject_code
         FROM batch_subjects bs
         JOIN teacher_assignments ta ON ta.batch_subject_id = bs.id
         JOIN teachers t ON t.id = ta.teacher_id
         JOIN users u ON u.id = t.user_id
         JOIN subjects s ON s.id = bs.subject_id
         WHERE bs.batch_id = ?
         ORDER BY s.name, u.full_name`,
      )
      .bind(batchId)
      .all();
    return rows.results;
  }

  async getEnrollmentInBatch(batchId: number, enrollmentId: number) {
    return this.db
      .prepare(
        'SELECT id, student_id, batch_id, start_date, end_date, status FROM enrollments WHERE id = ? AND batch_id = ? LIMIT 1',
      )
      .bind(enrollmentId, batchId)
      .first<{ id: number; student_id: number; batch_id: number; start_date: string; end_date: string | null; status: string }>();
  }

  async transferEnrollmentAtomic(input: {
    oldEnrollmentId: number;
    studentId: number;
    oldBatchId: number;
    newBatchId: number;
    effectiveDate: string;
    reason: string;
    actorId: number;
    now: string;
  }): Promise<number | null> {
    const newRes = await this.db
      .prepare(
        `INSERT INTO enrollments (student_id, batch_id, start_date, end_date, status)
         SELECT ?, ?, ?, NULL, 'active'
         WHERE EXISTS (SELECT 1 FROM batches WHERE id = ? AND status = 'active')
           AND (SELECT COUNT(*) FROM enrollments WHERE batch_id = ? AND status = 'active')
               < (SELECT capacity FROM batches WHERE id = ?)
           AND NOT EXISTS (
             SELECT 1 FROM enrollments WHERE student_id = ? AND batch_id = ? AND status = 'active'
           )
           AND NOT EXISTS (
             SELECT 1 FROM enrollments WHERE student_id = ? AND batch_id = ? AND start_date = ?
           )`,
      )
      .bind(
        input.studentId,
        input.newBatchId,
        input.effectiveDate,
        input.newBatchId,
        input.newBatchId,
        input.newBatchId,
        input.studentId,
        input.newBatchId,
        input.studentId,
        input.newBatchId,
        input.effectiveDate,
      )
      .run();
    if (Number(newRes.meta.changes ?? 0) === 0) return null;
    const newEnrollmentId = Number(newRes.meta.last_row_id);
    try {
      await this.db.batch([
        this.db
          .prepare("UPDATE enrollments SET status = 'transferred', end_date = ? WHERE id = ? AND status = 'active'")
          .bind(input.effectiveDate, input.oldEnrollmentId),
        this.db
          .prepare(
            'INSERT INTO student_transfers (enrollment_id, new_enrollment_id, reason, transferred_at) VALUES (?, ?, ?, ?)',
          )
          .bind(input.oldEnrollmentId, newEnrollmentId, input.reason, input.now),
        this.db
          .prepare(
            `INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, reason, created_at)
             VALUES (?, 'enrollment', ?, 'transferred', ?, ?)`,
          )
          .bind(input.actorId, input.oldEnrollmentId, `Batch ${input.oldBatchId} -> ${input.newBatchId}: ${input.reason}`, input.now),
      ]);
      return newEnrollmentId;
    } catch (error) {
      await this.db.prepare('DELETE FROM enrollments WHERE id = ?').bind(newEnrollmentId).run();
      throw error;
    }
  }

  // 8. Academic year management.
  async listAcademicYears(filters: { status?: string; page: number; limit: number }): Promise<Page<AcademicYearRow>> {
    const where = filters.status === undefined ? '' : 'WHERE ay.status = ?';
    const params = filters.status === undefined ? [] : [filters.status];
    const [rows, count] = await Promise.all([
      this.db
        .prepare(
          `SELECT ay.id, ay.name, ay.start_date, ay.end_date, ay.status,
                  COUNT(DISTINCT b.id) AS batch_count
           FROM academic_years ay LEFT JOIN batches b ON b.academic_year_id = ay.id
           ${where}
           GROUP BY ay.id ORDER BY ay.start_date DESC LIMIT ? OFFSET ?`,
        )
        .bind(...params, filters.limit, (filters.page - 1) * filters.limit)
        .all<AcademicYearRow>(),
      this.db.prepare(`SELECT COUNT(*) AS total FROM academic_years ay ${where}`).bind(...params).first<{ total: number }>(),
    ]);
    return { items: rows.results, total: count?.total ?? 0 };
  }

  async getAcademicYear(id: number) {
    return this.db
      .prepare(
        `SELECT ay.id, ay.name, ay.start_date, ay.end_date, ay.status,
                COUNT(DISTINCT b.id) AS batch_count
         FROM academic_years ay LEFT JOIN batches b ON b.academic_year_id = ay.id
         WHERE ay.id = ? GROUP BY ay.id`,
      )
      .bind(id)
      .first<AcademicYearRow>();
  }

  async academicYearNameExists(name: string, exceptId?: number) {
    const sql = exceptId === undefined
      ? 'SELECT 1 AS found FROM academic_years WHERE name = ?'
      : 'SELECT 1 AS found FROM academic_years WHERE name = ? AND id <> ?';
    const statement = this.db.prepare(sql);
    const row = exceptId === undefined
      ? await statement.bind(name).first<{ found: number }>()
      : await statement.bind(name, exceptId).first<{ found: number }>();
    return Boolean(row);
  }

  async createAcademicYear(input: {
    name: string;
    startDate: string;
    endDate: string;
    status: string;
    now: string;
  }) {
    const statements: D1PreparedStatement[] = [];
    if (input.status === 'active') {
      statements.push(
        this.db
          .prepare("UPDATE academic_years SET status = 'closed', updated_at = ? WHERE status = 'active'")
          .bind(input.now),
      );
    }
    statements.push(
      this.db.prepare(
        `INSERT INTO academic_years (name, start_date, end_date, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(input.name, input.startDate, input.endDate, input.status, input.now, input.now),
    );
    const results = await this.db.batch(statements);
    return Number(results[results.length - 1].meta.last_row_id);
  }

  async updateAcademicYear(
    id: number,
    patch: { name?: string; startDate?: string; endDate?: string; status?: string },
    now: string,
  ) {
    const statements: D1PreparedStatement[] = [];
    if (patch.status === 'active') {
      statements.push(
        this.db
          .prepare("UPDATE academic_years SET status = 'closed', updated_at = ? WHERE status = 'active' AND id <> ?")
          .bind(now, id),
      );
    }

    const assignments: string[] = [];
    const values: string[] = [];
    if (patch.name !== undefined) {
      assignments.push('name = ?');
      values.push(patch.name);
    }
    if (patch.startDate !== undefined) {
      assignments.push('start_date = ?');
      values.push(patch.startDate);
    }
    if (patch.endDate !== undefined) {
      assignments.push('end_date = ?');
      values.push(patch.endDate);
    }
    if (patch.status !== undefined) {
      assignments.push('status = ?');
      values.push(patch.status);
    }
    assignments.push('updated_at = ?');
    values.push(now);
    statements.push(this.db.prepare(`UPDATE academic_years SET ${assignments.join(', ')} WHERE id = ?`).bind(...values, id));
    await this.db.batch(statements);
  }
}
