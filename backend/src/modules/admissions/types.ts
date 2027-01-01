// ---------------------------------------------------------------------------
// Module 01: Admission Management — Row & Domain Types
// Aligned strictly to D1 schema (migrations 000-018)
// ---------------------------------------------------------------------------

export type EnquiryStatus = 'new' | 'contacted' | 'demo' | 'converted' | 'closed';
export type FollowupStatus = 'pending' | 'completed' | 'cancelled';
export type DemoClassStatus = 'scheduled' | 'attended' | 'missed' | 'cancelled';
export type StudentStatus = 'active' | 'inactive' | 'graduated';
export type UserAccountStatus = 'active' | 'inactive' | 'pending';
export type EnrollmentStatus = 'active' | 'completed' | 'transferred' | 'withdrawn';
export type AdmissionStatus = 'pending' | 'approved' | 'rejected';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ---------------------------------------------------------------------------
// 1. Admission Enquiries
// ---------------------------------------------------------------------------

export interface EnquiryRow {
  id: number;
  name: string;
  course_id: number;
  course_name: string;
  course_code: string;
  branch_id: number;
  branch_name: string;
  source: string;
  status: EnquiryStatus;
  created_at: string;
  followup_count: number;
  demo_count: number;
  pending_followups: number;
  admission_id: number | null;
}

export interface EnquiryStatusCounts {
  new: number;
  contacted: number;
  demo: number;
  converted: number;
  closed: number;
  total: number;
}

// ---------------------------------------------------------------------------
// 2. Enquiry Follow-ups
// ---------------------------------------------------------------------------

export interface EnquiryFollowupRow {
  id: number;
  enquiry_id: number;
  enquiry_name: string;
  enquiry_status: EnquiryStatus;
  owner_id: number;
  owner_name: string;
  due_at: string;
  status: FollowupStatus;
  remarks: string | null;
}

// ---------------------------------------------------------------------------
// 3. Demo Lecture Booking
// ---------------------------------------------------------------------------

export interface DemoClassRow {
  id: number;
  enquiry_id: number;
  enquiry_name: string;
  enquiry_status: EnquiryStatus;
  batch_id: number;
  batch_name: string;
  course_id: number;
  course_name: string;
  branch_id: number;
  branch_name: string;
  scheduled_at: string;
  status: DemoClassStatus;
}

// ---------------------------------------------------------------------------
// 4. Student Registration & Guardians
// ---------------------------------------------------------------------------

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

export interface StudentRegistrationRow {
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
  user_status: UserAccountStatus;
  user_created_at: string | null;
  primary_guardian_name: string | null;
  primary_guardian_phone: string | null;
  active_enrollment_id: number | null;
  active_batch_id: number | null;
  active_batch_name: string | null;
  document_count: number;
  latest_admission_id: number | null;
  latest_admission_status: AdmissionStatus | null;
}

// ---------------------------------------------------------------------------
// 5. Admission Forms
// ---------------------------------------------------------------------------

export interface AdmissionFormRow {
  id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  student_school: string | null;
  student_board: string | null;
  student_status: StudentStatus;
  user_id: number;
  user_email: string | null;
  user_phone: string | null;
  user_status: UserAccountStatus;
  enrollment_id: number;
  enrollment_status: EnrollmentStatus;
  enrollment_start_date: string;
  enrollment_end_date: string | null;
  batch_id: number;
  batch_name: string;
  course_id: number;
  course_name: string;
  branch_id: number;
  branch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  enquiry_id: number | null;
  enquiry_source: string | null;
  enquiry_status: EnquiryStatus | null;
  approved_by: number | null;
  approved_by_name: string | null;
  status: AdmissionStatus;
  admitted_at: string;
  primary_guardian_name: string | null;
  primary_guardian_phone: string | null;
  document_count: number;
}

// ---------------------------------------------------------------------------
// 6. Document Collection
// ---------------------------------------------------------------------------

export interface StudentDocumentRow {
  id: number;
  student_id: number;
  document_type: string;
  object_key: string;
  uploaded_at: string;
  verification_status?: 'pending' | 'verified' | 'rejected';
}

// ---------------------------------------------------------------------------
// 7. Batch Allocation & Transfers
// ---------------------------------------------------------------------------

export interface BatchAvailabilityRow {
  batch_id: number;
  batch_name: string;
  academic_year_id: number;
  academic_year_name: string;
  course_id: number;
  course_name: string;
  branch_id: number;
  branch_name: string;
  batch_status: 'active' | 'archived';
  capacity: number;
  active_students: number;
  available_seats: number;
}

export interface EnrollmentRow {
  id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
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
  admission_id: number | null;
  admission_status: AdmissionStatus | null;
}

export interface StudentTransferRow {
  id: number;
  enrollment_id: number;
  from_batch_id: number;
  from_batch_name: string;
  new_enrollment_id: number;
  to_batch_id: number;
  to_batch_name: string;
  reason: string;
  transferred_at: string;
}

// ---------------------------------------------------------------------------
// 8. Audit Logs & Pipeline Overview
// ---------------------------------------------------------------------------

export interface AuditLogRow {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  entity_type: string;
  entity_id: number;
  action: string;
  reason: string | null;
  created_at: string;
}

export interface AdmissionsOverviewData {
  enquiries: EnquiryStatusCounts;
  followups: {
    pending: number;
    overdue: number;
    completed: number;
    cancelled: number;
  };
  demos: {
    scheduled: number;
    attended: number;
    missed: number;
    cancelled: number;
  };
  registrations: {
    totalStudents: number;
    pendingUserLogins: number;
    activeUserLogins: number;
  };
  admissions: {
    pending: number;
    approved: number;
    rejected: number;
    total: number;
  };
  batches: {
    activeBatches: number;
    totalCapacity: number;
    activeEnrollments: number;
    availableSeats: number;
  };
}
