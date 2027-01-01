// 1. Batch creation and 2. class management.
export interface BatchRow {
  id: number;
  branch_id: number;
  branch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  academic_year_status: 'active' | 'closed' | 'upcoming';
  course_id: number;
  course_name: string;
  name: string;
  capacity: number;
  status: 'active' | 'archived';
  active_students: number;
  available_seats: number;
}

export interface CourseRow {
  id: number;
  name: string;
  code: string;
  subject_count: number;
}

// 3. Subject management.
export interface SubjectRow {
  id: number;
  name: string;
  code: string;
}

export interface CourseSubjectRow {
  course_id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
}

export interface BatchSubjectRow {
  id: number;
  batch_id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
}

// 4. Classroom management, 5. room allocation, and 6. seating capacity.
export interface RoomRow {
  id: number;
  branch_id: number;
  branch_name: string;
  name: string;
  capacity: number;
}

export interface RoomAllocationRow {
  lecture_id: number;
  batch_subject_id: number;
  batch_id: number;
  batch_name: string;
  subject_name: string;
  teacher_id: number;
  teacher_name: string;
  room_id: number;
  room_name: string;
  starts_at: string;
  ends_at: string;
  status: 'scheduled' | 'completed' | 'cancelled';
}

// 7. Student allocation: roster rows are canonical enrollments.
export interface BatchStudentRow {
  enrollment_id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  email: string | null;
  phone: string | null;
  enrollment_start_date: string;
  enrollment_end_date: string | null;
  enrollment_status: 'active' | 'completed' | 'transferred' | 'withdrawn';
}

// 8. Academic year management.
export interface AcademicYearRow {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'closed' | 'upcoming';
  batch_count: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
