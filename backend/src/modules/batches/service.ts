import { AppError, getKolkataDateString, nowUtcIso, requireRole, type AuthContext, type Env } from '../../core';
import type { z } from 'zod';
import {
  allocateRoomSchema,
  allocateStudentSchema,
  createAcademicYearSchema,
  createBatchSchema,
  createCourseSchema,
  createRoomSchema,
  createSubjectSchema,
  listAcademicYearsQuerySchema,
  listBatchStudentsQuerySchema,
  listBatchesQuerySchema,
  listCoursesQuerySchema,
  listRoomAllocationsQuerySchema,
  listRoomsQuerySchema,
  listSubjectsQuerySchema,
  transferStudentSchema,
  updateAcademicYearSchema,
  updateBatchSchema,
  updateCourseSchema,
  updateRoomSchema,
  updateSubjectSchema,
} from './schemas';
import { BatchesRepository } from './repository';

function paginationMeta(total: number, page: number, limit: number) {
  return { total, page, limit, totalPages: Math.ceil(total / limit) };
}

export class BatchesService {
  private readonly repo: BatchesRepository;

  constructor(env: Env) {
    this.repo = new BatchesRepository(env.DB);
  }

  // 1. Batch creation
  async listBatches(query: z.infer<typeof listBatchesQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const result = await this.repo.listBatches(query);
    return { items: result.items, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async getBatch(id: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const batch = await this.repo.getBatch(id);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${id} not found`);
    return batch;
  }

  async createBatch(input: z.infer<typeof createBatchSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.exists('branches', input.branchId))) {
      throw new AppError(404, 'BRANCH_NOT_FOUND', `Branch ${input.branchId} not found`);
    }
    if (!(await this.repo.exists('courses', input.courseId))) {
      throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${input.courseId} not found`);
    }
    if (!(await this.repo.exists('academic_years', input.academicYearId))) {
      throw new AppError(404, 'ACADEMIC_YEAR_NOT_FOUND', `Academic year ${input.academicYearId} not found`);
    }
    if (await this.repo.batchNameExists(input.branchId, input.academicYearId, input.name)) {
      throw new AppError(409, 'BATCH_NAME_EXISTS', 'A batch with this name already exists for the branch and academic year');
    }
    const id = await this.repo.createBatch(input);
    return this.getBatch(id, auth);
  }

  async updateBatch(id: number, input: z.infer<typeof updateBatchSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const batch = await this.repo.getBatch(id);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${id} not found`);
    if (input.name !== undefined && await this.repo.batchNameExists(batch.branch_id, batch.academic_year_id, input.name, id)) {
      throw new AppError(409, 'BATCH_NAME_EXISTS', 'A batch with this name already exists for the branch and academic year');
    }
    if (input.capacity !== undefined && input.capacity < batch.active_students) {
      throw new AppError(
        409,
        'CAPACITY_BELOW_ENROLLMENT',
        `Capacity cannot be lower than the ${batch.active_students} active students currently enrolled`,
      );
    }
    if (input.capacity !== undefined && await this.repo.hasScheduledRoomTooSmall(id, input.capacity)) {
      throw new AppError(409, 'ROOM_CAPACITY_TOO_SMALL', 'A scheduled classroom cannot seat the requested batch capacity');
    }
    if (input.status === 'archived' && batch.active_students > 0) {
      throw new AppError(409, 'BATCH_HAS_ACTIVE_STUDENTS', 'Withdraw or transfer active enrollments before archiving this batch');
    }
    await this.repo.updateBatch(id, input);
    return this.getBatch(id, auth);
  }

  // 2. Class management: courses are the canonical class/grade records.
  async listCourses(query: z.infer<typeof listCoursesQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const result = await this.repo.listCourses(query);
    return { items: result.items, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createCourse(input: z.infer<typeof createCourseSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (await this.repo.courseCodeExists(input.code)) {
      throw new AppError(409, 'COURSE_CODE_EXISTS', `Course code ${input.code} is already in use`);
    }
    const id = await this.repo.createCourse(input);
    return this.repo.getCourse(id);
  }

  async updateCourse(id: number, input: z.infer<typeof updateCourseSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.exists('courses', id))) throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${id} not found`);
    if (input.code !== undefined && await this.repo.courseCodeExists(input.code, id)) {
      throw new AppError(409, 'COURSE_CODE_EXISTS', `Course code ${input.code} is already in use`);
    }
    await this.repo.updateCourse(id, input);
    return this.repo.getCourse(id);
  }

  // 3. Subject master and course/batch subject assignment.
  async listSubjects(query: z.infer<typeof listSubjectsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (query.courseId !== undefined && !(await this.repo.exists('courses', query.courseId))) {
      throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${query.courseId} not found`);
    }
    const result = await this.repo.listSubjects(query);
    return { items: result.items, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createSubject(input: z.infer<typeof createSubjectSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (await this.repo.subjectCodeExists(input.code)) {
      throw new AppError(409, 'SUBJECT_CODE_EXISTS', `Subject code ${input.code} is already in use`);
    }
    const id = await this.repo.createSubject(input);
    return this.repo.getSubject(id);
  }

  async updateSubject(id: number, input: z.infer<typeof updateSubjectSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.exists('subjects', id))) throw new AppError(404, 'SUBJECT_NOT_FOUND', `Subject ${id} not found`);
    if (input.code !== undefined && await this.repo.subjectCodeExists(input.code, id)) {
      throw new AppError(409, 'SUBJECT_CODE_EXISTS', `Subject code ${input.code} is already in use`);
    }
    await this.repo.updateSubject(id, input);
    return this.repo.getSubject(id);
  }

  async listCourseSubjects(courseId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.exists('courses', courseId))) throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${courseId} not found`);
    return this.repo.listCourseSubjects(courseId);
  }

  async addCourseSubject(courseId: number, subjectId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.exists('courses', courseId))) throw new AppError(404, 'COURSE_NOT_FOUND', `Course ${courseId} not found`);
    if (!(await this.repo.exists('subjects', subjectId))) throw new AppError(404, 'SUBJECT_NOT_FOUND', `Subject ${subjectId} not found`);
    if (await this.repo.courseHasSubject(courseId, subjectId)) {
      throw new AppError(409, 'COURSE_SUBJECT_EXISTS', 'This subject is already assigned to the course');
    }
    await this.repo.addCourseSubject(courseId, subjectId);
    return this.repo.listCourseSubjects(courseId);
  }

  async removeCourseSubject(courseId: number, subjectId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.courseHasSubject(courseId, subjectId))) {
      throw new AppError(404, 'COURSE_SUBJECT_NOT_FOUND', 'This subject is not assigned to the course');
    }
    if (await this.repo.subjectUsedByCourseBatch(courseId, subjectId)) {
      throw new AppError(409, 'SUBJECT_USED_BY_BATCH', 'Remove the subject from its batches before removing it from the course');
    }
    await this.repo.removeCourseSubject(courseId, subjectId);
    return { courseId, subjectId, removed: true };
  }

  async listBatchSubjects(batchId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const batch = await this.repo.getBatch(batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${batchId} not found`);
    return this.repo.listBatchSubjects(batchId);
  }

  async addBatchSubject(batchId: number, subjectId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const batch = await this.repo.getBatch(batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${batchId} not found`);
    if (!(await this.repo.exists('subjects', subjectId))) throw new AppError(404, 'SUBJECT_NOT_FOUND', `Subject ${subjectId} not found`);
    if (!(await this.repo.courseHasSubject(batch.course_id, subjectId))) {
      throw new AppError(409, 'SUBJECT_NOT_IN_COURSE', 'Assign this subject to the batch course before adding it to the batch');
    }
    if (await this.repo.batchHasSubject(batchId, subjectId)) {
      throw new AppError(409, 'BATCH_SUBJECT_EXISTS', 'This subject is already assigned to the batch');
    }
    await this.repo.addBatchSubject(batchId, subjectId);
    return this.repo.listBatchSubjects(batchId);
  }

  async removeBatchSubject(batchId: number, subjectId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.batchHasSubject(batchId, subjectId))) {
      throw new AppError(404, 'BATCH_SUBJECT_NOT_FOUND', 'This subject is not assigned to the batch');
    }
    if (await this.repo.batchSubjectHasSchedules(batchId, subjectId)) {
      throw new AppError(409, 'BATCH_SUBJECT_HAS_SCHEDULES', 'A subject with scheduled lectures cannot be removed from a batch');
    }
    await this.repo.removeBatchSubject(batchId, subjectId);
    return { batchId, subjectId, removed: true };
  }

  // 4. Classroom management
  async listRooms(query: z.infer<typeof listRoomsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (query.branchId !== undefined && !(await this.repo.exists('branches', query.branchId))) {
      throw new AppError(404, 'BRANCH_NOT_FOUND', `Branch ${query.branchId} not found`);
    }
    const result = await this.repo.listRooms(query);
    return { items: result.items, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createRoom(input: z.infer<typeof createRoomSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.exists('branches', input.branchId))) {
      throw new AppError(404, 'BRANCH_NOT_FOUND', `Branch ${input.branchId} not found`);
    }
    if (await this.repo.roomNameExists(input.branchId, input.name)) {
      throw new AppError(409, 'ROOM_NAME_EXISTS', 'A room with this name already exists in the branch');
    }
    const id = await this.repo.createRoom(input);
    return this.repo.getRoom(id);
  }

  async updateRoom(id: number, input: z.infer<typeof updateRoomSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const room = await this.repo.getRoom(id);
    if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', `Room ${id} not found`);
    if (input.name !== undefined && await this.repo.roomNameExists(room.branch_id, input.name, id)) {
      throw new AppError(409, 'ROOM_NAME_EXISTS', 'A room with this name already exists in the branch');
    }
    if (input.capacity !== undefined && await this.repo.hasScheduledBatchAboveRoomCapacity(id, input.capacity)) {
      throw new AppError(409, 'ROOM_CAPACITY_BELOW_BATCH', 'Capacity cannot be lower than a scheduled batch assigned to this room');
    }
    await this.repo.updateRoom(id, input);
    return this.repo.getRoom(id);
  }

  // 5. A room is allocated to a scheduled lecture; the database has no permanent batch-room field.
  async listRoomAllocations(
    roomId: number,
    query: z.infer<typeof listRoomAllocationsQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    if (!(await this.repo.exists('rooms', roomId))) throw new AppError(404, 'ROOM_NOT_FOUND', `Room ${roomId} not found`);
    const result = await this.repo.listRoomAllocations(roomId, query);
    return { items: result.items, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async allocateRoom(roomId: number, input: z.infer<typeof allocateRoomSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const room = await this.repo.getRoomForAllocation(roomId);
    if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', `Room ${roomId} not found`);
    const lecture = await this.repo.getLectureForRoomAllocation(input.lectureId);
    if (!lecture) throw new AppError(404, 'LECTURE_NOT_FOUND', `Lecture ${input.lectureId} not found`);
    if (lecture.status !== 'scheduled') {
      throw new AppError(409, 'LECTURE_NOT_SCHEDULED', 'Only scheduled lectures can be assigned a room');
    }
    if (lecture.batch_status !== 'active') {
      throw new AppError(409, 'BATCH_ARCHIVED', 'A lecture in an archived batch cannot be assigned a room');
    }
    if (room.branch_id !== lecture.branch_id) {
      throw new AppError(409, 'ROOM_BRANCH_MISMATCH', 'The room and batch must belong to the same branch');
    }
    if (room.capacity < lecture.capacity) {
      throw new AppError(409, 'ROOM_CAPACITY_TOO_SMALL', 'The room cannot seat the batch capacity');
    }
    if (await this.repo.hasRoomConflict(roomId, input.lectureId, lecture.starts_at, lecture.ends_at)) {
      throw new AppError(409, 'ROOM_TIME_CONFLICT', 'The room is already allocated to another scheduled lecture during this time');
    }
    await this.repo.allocateRoom(roomId, input.lectureId);
    return { lectureId: input.lectureId, roomId, allocated: true };
  }

  // 6. Seating capacity is guarded against active enrollment and scheduled room limits.

  // 7. Student allocation: writes to enrollments and leaves the historical record in place.
  async listBatchStudents(
    batchId: number,
    query: z.infer<typeof listBatchStudentsQuerySchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const batch = await this.repo.getBatch(batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${batchId} not found`);
    const result = await this.repo.listBatchStudents(batchId, query);
    return { items: result.items, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async allocateStudent(batchId: number, input: z.infer<typeof allocateStudentSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const student = await this.repo.getStudentStatus(input.studentId);
    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', `Student ${input.studentId} not found`);
    if (student.status !== 'active') {
      throw new AppError(409, 'STUDENT_NOT_ACTIVE', `Only active students can be allocated (current status: ${student.status})`);
    }
    const batch = await this.repo.getBatch(batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${batchId} not found`);
    if (batch.status !== 'active') throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${batch.name} is archived`);
    if (batch.available_seats <= 0) {
      throw new AppError(409, 'BATCH_CAPACITY_FULL', `Batch ${batch.name} has no available seats`);
    }
    if (await this.repo.hasActiveEnrollment(input.studentId, batchId)) {
      throw new AppError(409, 'ALREADY_ENROLLED_IN_BATCH', `Student ${input.studentId} already has an active enrollment in this batch`);
    }
    const startDate = input.startDate ?? getKolkataDateString();
    if (await this.repo.enrollmentExistsOnDate(input.studentId, batchId, startDate)) {
      throw new AppError(409, 'ENROLLMENT_RECORD_EXISTS', 'An enrollment record already exists for this student, batch, and start date');
    }
    const created = await this.repo.createEnrollmentIfSeatAvailable({
      studentId: input.studentId,
      batchId,
      startDate,
      actorId: auth.userId,
      now: nowUtcIso(),
    });
    if (!created) {
      throw new AppError(409, 'ALLOCATION_CONFLICT', 'The student or seat availability changed; refresh the batch roster and try again');
    }
    return { studentId: input.studentId, batchId, startDate, status: 'active' as const };
  }

  async listBatchTeachers(batchId: number, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const batch = await this.repo.getBatch(batchId);
    if (!batch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${batchId} not found`);
    return this.repo.listBatchTeachers(batchId);
  }

  async transferStudent(
    batchId: number,
    enrollmentId: number,
    input: z.infer<typeof transferStudentSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const enrollment = await this.repo.getEnrollmentInBatch(batchId, enrollmentId);
    if (!enrollment) {
      throw new AppError(404, 'ENROLLMENT_NOT_FOUND', `Enrollment ${enrollmentId} not found in batch ${batchId}`);
    }
    if (enrollment.status !== 'active') {
      throw new AppError(409, 'ENROLLMENT_NOT_ACTIVE', `Only active enrollments can be transferred (current: ${enrollment.status})`);
    }
    if (batchId === input.newBatchId) {
      throw new AppError(400, 'SAME_BATCH_TRANSFER', 'Destination batch must differ from current batch');
    }
    const targetBatch = await this.repo.getBatch(input.newBatchId);
    if (!targetBatch) throw new AppError(404, 'BATCH_NOT_FOUND', `Batch ${input.newBatchId} not found`);
    if (targetBatch.status !== 'active') throw new AppError(409, 'BATCH_ARCHIVED', `Batch ${targetBatch.name} is archived`);
    if (targetBatch.available_seats <= 0) {
      throw new AppError(409, 'BATCH_CAPACITY_FULL', `Batch ${targetBatch.name} has no available seats`);
    }
    const effectiveDate = input.effectiveDate ?? getKolkataDateString();
    if (effectiveDate < enrollment.start_date) {
      throw new AppError(400, 'INVALID_TRANSFER_DATE', `effectiveDate cannot precede start_date (${enrollment.start_date})`);
    }
    const newEnrollmentId = await this.repo.transferEnrollmentAtomic({
      oldEnrollmentId: enrollmentId,
      studentId: enrollment.student_id,
      oldBatchId: batchId,
      newBatchId: input.newBatchId,
      effectiveDate,
      reason: input.reason,
      actorId: auth.userId,
      now: nowUtcIso(),
    });
    if (newEnrollmentId === null) {
      throw new AppError(409, 'TRANSFER_CONFLICT', 'Destination batch capacity or enrollment state changed; please retry');
    }
    return {
      previousEnrollmentId: enrollmentId,
      newEnrollmentId,
      studentId: enrollment.student_id,
      fromBatchId: batchId,
      toBatchId: input.newBatchId,
      effectiveDate,
    };
  }

  // 8. Academic year management
  async listAcademicYears(query: z.infer<typeof listAcademicYearsQuerySchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    const result = await this.repo.listAcademicYears(query);
    return { items: result.items, meta: paginationMeta(result.total, query.page, query.limit) };
  }

  async createAcademicYear(input: z.infer<typeof createAcademicYearSchema>, auth: AuthContext) {
    requireRole(auth, 'ADMIN');
    if (await this.repo.academicYearNameExists(input.name)) {
      throw new AppError(409, 'ACADEMIC_YEAR_NAME_EXISTS', `Academic year ${input.name} already exists`);
    }
    const id = await this.repo.createAcademicYear({ ...input, now: nowUtcIso() });
    const year = await this.repo.getAcademicYear(id);
    if (!year) throw new AppError(500, 'ACADEMIC_YEAR_CREATE_FAILED', 'The academic year was created but could not be loaded');
    return year;
  }

  async updateAcademicYear(
    id: number,
    input: z.infer<typeof updateAcademicYearSchema>,
    auth: AuthContext,
  ) {
    requireRole(auth, 'ADMIN');
    const current = await this.repo.getAcademicYear(id);
    if (!current) throw new AppError(404, 'ACADEMIC_YEAR_NOT_FOUND', `Academic year ${id} not found`);
    if (input.name !== undefined && await this.repo.academicYearNameExists(input.name, id)) {
      throw new AppError(409, 'ACADEMIC_YEAR_NAME_EXISTS', `Academic year ${input.name} already exists`);
    }
    const startDate = input.startDate ?? current.start_date;
    const endDate = input.endDate ?? current.end_date;
    if (endDate <= startDate) {
      throw new AppError(400, 'INVALID_ACADEMIC_YEAR_DATES', 'endDate must be later than startDate');
    }
    await this.repo.updateAcademicYear(id, input, nowUtcIso());
    const year = await this.repo.getAcademicYear(id);
    if (!year) throw new AppError(500, 'ACADEMIC_YEAR_UPDATE_FAILED', 'The academic year was updated but could not be loaded');
    return year;
  }
}
