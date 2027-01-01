// 1. Teacher profiles: teaching identity linked to an institute user account.
export interface TeacherProfileRow {
  id: number;
  user_id: number;
  employee_code: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  user_status: 'active' | 'inactive' | 'pending';
}

// 2. Staff information: employment details linked to an existing user.
export interface StaffProfileRow {
  id: number;
  user_id: number;
  employee_code: string;
  designation: string;
  joined_on: string | null;
  status: 'active' | 'inactive';
  full_name: string;
  email: string | null;
  phone: string | null;
  role_name: string;
  user_status: 'active' | 'inactive' | 'pending';
}

// 3. Subject assignments: teacher allocation to a batch-subject record.
export interface TeacherAssignmentRow {
  id: number;
  teacher_id: number;
  batch_subject_id: number;
  subject_id: number;
  subject_name: string;
  batch_id: number;
  batch_name: string;
  course_name: string;
  academic_year_name: string;
  branch_name: string;
}

// 4. Batch assignments: the assigned batch and its set of assigned subjects.
export interface TeacherBatchAssignmentRow {
  batch_id: number;
  batch_name: string;
  course_name: string;
  academic_year_name: string;
  branch_name: string;
  subject_ids: string;
  subject_names: string;
}

// 5. Leave management: request period and approval state.
export interface TeacherLeaveRow {
  id: number;
  teacher_id: number;
  teacher_name: string;
  start_date: string;
  end_date: string;
  status: 'pending' | 'approved' | 'rejected';
}

// 6. Teacher availability: recurring weekday time windows.
export interface TeacherAvailabilityRow {
  id: number;
  teacher_id: number;
  weekday: number;
  start_time: string;
  end_time: string;
}

// 7. Staff access permissions: D1 stores grants by role, not by employee.
export interface PermissionRow {
  id: number;
  code: string;
  module: string;
  description: string | null;
  assigned_to_teacher: number;
}

export interface RoleRow {
  id: number;
  name: string;
  description: string | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
