export type EnquiryStatus = 'new' | 'contacted' | 'demo' | 'converted' | 'closed';
export type FollowupStatus = 'pending' | 'completed' | 'cancelled';
export type DemoClassStatus = 'scheduled' | 'attended' | 'missed' | 'cancelled';
export type StudentStatus = 'active' | 'inactive' | 'graduated';
export type UserAccountStatus = 'active' | 'inactive' | 'pending';
export type EnrollmentStatus = 'active' | 'completed' | 'transferred' | 'withdrawn';
export type AdmissionStatus = 'pending' | 'approved' | 'rejected';
export type DocumentVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface PaginationMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface AdmissionsEnvelope<T> {
  data: T;
  meta: PaginationMeta;
}

// 1. Overview
export interface EnquiryStatusCounts {
  new: number;
  contacted: number;
  demo: number;
  converted: number;
  closed: number;
  total: number;
}

export interface AdmissionsOverview {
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

// 2. Enquiries
export interface Enquiry {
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
  pending_followups: number;
  demo_count: number;
  admission_id: number | null;
}

export interface EnquiryListResponse {
  items: Enquiry[];
  statusCounts: EnquiryStatusCounts;
}

export interface AuditLog {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  entity_type: string;
  entity_id: number;
  action: string;
  reason: string | null;
  created_at: string;
}

export interface EnquiryFollowup {
  id: number;
  enquiry_id: number;
  enquiry_name: string;
  enquiry_status: EnquiryStatus;
  owner_id: number;
  owner_name: string;
  due_at: string;
  status: FollowupStatus;
  remarks: string | null;
  is_overdue?: boolean;
}

export interface DemoClass {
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

export interface EnquiryDetail extends Enquiry {
  followups: EnquiryFollowup[];
  demos: DemoClass[];
  auditLogs: AuditLog[];
}

export interface ListEnquiriesQuery {
  courseId?: number;
  branchId?: number;
  status?: EnquiryStatus;
  source?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface CreateEnquiryPayload {
  name: string;
  courseId: number;
  branchId?: number;
  source?: string;
  status?: 'new' | 'contacted' | 'demo';
}

export interface UpdateEnquiryPayload {
  name?: string;
  courseId?: number;
  branchId?: number;
  source?: string;
  status?: EnquiryStatus;
  reason?: string;
}

// 3. Follow-ups
export interface ListFollowupsQuery {
  enquiryId?: number;
  ownerId?: number;
  status?: FollowupStatus;
  overdueOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateFollowupPayload {
  ownerId?: number;
  dueAt: string;
  status?: FollowupStatus;
  remarks?: string;
}

export interface UpdateFollowupPayload {
  ownerId?: number;
  dueAt?: string;
  status?: FollowupStatus;
  remarks?: string | null;
}

// 4. Demo Bookings
export interface ListDemosQuery {
  enquiryId?: number;
  batchId?: number;
  status?: DemoClassStatus;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface CreateDemoPayload {
  enquiryId: number;
  batchId: number;
  scheduledAt: string;
  status?: 'scheduled' | 'attended';
  promoteEnquiryToDemo?: boolean;
}

export interface UpdateDemoPayload {
  batchId?: number;
  scheduledAt?: string;
  status?: DemoClassStatus;
}

// 5. Registrations & Guardians
export interface Guardian {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  verified_at: string | null;
  whatsapp_opt_in: boolean;
  relationship: string;
  is_primary: boolean;
}

export interface GuardianPayload {
  name: string;
  email?: string | null;
  phone?: string | null;
  relationship: string;
  isPrimary?: boolean;
  whatsappOptIn?: boolean;
  verifiedAt?: string | null;
}

export interface UpdateGuardianPayload {
  name?: string;
  email?: string | null;
  phone?: string | null;
  relationship?: string;
  isPrimary?: boolean;
  whatsappOptIn?: boolean;
  verifiedAt?: string | null;
}

export interface StudentDocument {
  id: number;
  student_id: number;
  document_type: string;
  object_key: string;
  uploaded_at: string;
  verification_status?: DocumentVerificationStatus;
}

export interface StudentRegistration {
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

export interface Enrollment {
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

export interface StudentTransfer {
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

export interface AdmissionForm {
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

export interface FormChecklist {
  studentProfileComplete: boolean;
  primaryGuardianAdded: boolean;
  batchAllocated: boolean;
  documentsCollected: boolean;
  documentsCount: number;
  enquiryLinked: boolean;
  readyForConfirmation: boolean;
}

export interface AdmissionFormDetail extends AdmissionForm {
  guardians: Guardian[];
  documents: StudentDocument[];
  enquiry: Enquiry | null;
  formChecklist: FormChecklist;
  auditLogs: AuditLog[];
}

export interface StudentRegistrationDetail extends StudentRegistration {
  guardians: Guardian[];
  enrollments: Enrollment[];
  documents: StudentDocument[];
  admissions: AdmissionForm[];
  transfers: StudentTransfer[];
}

export interface ListRegistrationsQuery {
  search?: string;
  studentStatus?: StudentStatus;
  userStatus?: UserAccountStatus;
  batchId?: number;
  page?: number;
  limit?: number;
}

export interface CreateRegistrationPayload {
  fullName: string;
  email?: string;
  phone?: string;
  profileImageUrl?: string;
  firebaseUid?: string;
  admissionNumber?: string;
  school?: string;
  board?: string;
  guardians?: GuardianPayload[];
}

export interface UpdateRegistrationPayload {
  fullName?: string;
  email?: string | null;
  phone?: string | null;
  profileImageUrl?: string | null;
  school?: string | null;
  board?: string | null;
  studentStatus?: StudentStatus;
}

// 6. Admission Forms & Confirmation
export interface ListAdmissionFormsQuery {
  status?: AdmissionStatus;
  batchId?: number;
  courseId?: number;
  branchId?: number;
  studentId?: number;
  enquiryId?: number;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateAdmissionFormPayload {
  studentId?: number;
  registration?: CreateRegistrationPayload;
  enrollmentId?: number;
  batchId?: number;
  startDate?: string;
  enquiryId?: number;
  documents?: Array<{ documentType: string; objectKey: string }>;
  note?: string;
}

export interface UpdateAdmissionFormPayload {
  enquiryId?: number | null;
  studentName?: string;
  school?: string | null;
  board?: string | null;
  note?: string;
}

export interface ConfirmAdmissionPayload {
  decision?: 'approved' | 'rejected';
  reason?: string;
  activateLogin?: boolean;
  requireDocuments?: boolean;
  feePlanId?: number;
}

export interface CancelAdmissionPayload {
  reason: string;
}

// 7. Documents
export interface AddDocumentPayload {
  documentType: string;
  objectKey: string;
}

export interface VerifyDocumentPayload {
  status: 'verified' | 'rejected';
  reason?: string;
}

// 8. Batch Availability & Enrollments
export interface BatchAvailability {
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

export interface ListBatchAvailabilityQuery {
  courseId?: number;
  branchId?: number;
  academicYearId?: number;
  onlyWithSeats?: boolean;
  includeArchived?: boolean;
}

export interface ListEnrollmentsQuery {
  studentId?: number;
  batchId?: number;
  status?: EnrollmentStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateEnrollmentPayload {
  studentId: number;
  batchId: number;
  startDate?: string;
  note?: string;
}

export interface TransferEnrollmentPayload {
  newBatchId: number;
  effectiveDate?: string;
  reason: string;
}

export interface TransferEnrollmentResponse {
  transferId: number;
  previousEnrollment: Enrollment;
  newEnrollment: Enrollment;
}

export interface UpdateEnrollmentStatusPayload {
  status: 'active' | 'completed' | 'withdrawn';
  endDate?: string;
  reason?: string;
}
