export type StudentStatus = 'active' | 'inactive' | 'graduated';
export type StudentLoginStatus = 'active' | 'inactive' | 'pending';
export type EnrollmentStatus = 'active' | 'completed' | 'transferred' | 'withdrawn';
export type AdmissionStatus = 'pending' | 'approved' | 'rejected';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StudentProfileRow {
  id: number;
  user_id: number;
  admission_number: string;
  name: string;
  school: string | null;
  board: string | null;
  status: StudentStatus;
  user_full_name: string;
  user_email: string | null;
  user_phone: string | null;
  user_profile_image_url: string | null;
  user_status: StudentLoginStatus;
  user_last_login_at: string | null;
  user_created_at: string | null;
  primary_guardian_name: string | null;
  primary_guardian_phone: string | null;
  primary_guardian_whatsapp_opt_in: number | null;
  active_enrollment_id: number | null;
  active_batch_id: number | null;
  active_batch_name: string | null;
  active_course_name: string | null;
  active_academic_year_name: string | null;
  document_count: number;
}

export interface GuardianRow {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  verified_at: string | null;
  whatsapp_opt_in: number;
  relationship: string;
  is_primary: number;
}

export interface StudentDocumentRow {
  id: number;
  student_id: number;
  document_type: string;
  object_key: string;
  uploaded_at: string;
}

export interface AcademicRecordRow {
  enrollment_id: number;
  batch_id: number;
  batch_name: string;
  course_id: number;
  course_name: string;
  branch_id: number;
  branch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  start_date: string;
  end_date: string | null;
  status: EnrollmentStatus;
}

export interface StudentHistoryRow {
  event_type: string;
  event_id: number;
  description: string;
  reason: string | null;
  occurred_at: string;
  actor_name: string | null;
}
