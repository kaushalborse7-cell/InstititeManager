export type StudentStatus = 'active' | 'inactive' | 'graduated';
export type StudentLoginStatus = 'active' | 'inactive' | 'pending';
export type EnrollmentStatus = 'active' | 'completed' | 'transferred' | 'withdrawn';

export interface StudentsEnvelope<T> {
  data: T;
  meta: {
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  };
}

export interface StudentListQuery {
  search?: string;
  status?: StudentStatus;
  loginStatus?: StudentLoginStatus;
  batchId?: number;
  academicYearId?: number;
  sortBy?: 'id' | 'name' | 'admissionNumber' | 'status';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface StudentPersonalInformation {
  fullName: string;
  email: string | null;
  phone: string | null;
  profileImageUrl: string | null;
  school: string | null;
  board: string | null;
}

export interface StudentLogin {
  status: StudentLoginStatus;
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface StudentAcademicSummary {
  enrollmentId: number | null;
  batchId: number | null;
  batchName: string | null;
  courseName: string | null;
  academicYearName: string | null;
}

export interface StudentProfile {
  id: number;
  userId: number;
  admissionNumber: string;
  name: string;
  personalInformation: StudentPersonalInformation;
  status: StudentStatus;
  login: StudentLogin;
  primaryWhatsappNumber: string | null;
  whatsappNotificationsEnabled: boolean;
  academicSummary: StudentAcademicSummary;
  documentCount: number;
}

export interface StudentGuardian {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  relationship: string;
  isPrimary: boolean;
  verifiedAt: string | null;
  whatsappOptIn: boolean;
}

export interface StudentDocument {
  id: number;
  student_id: number;
  document_type: string;
  object_key: string;
  uploaded_at: string;
}

export interface StudentAcademicRecord {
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

export interface StudentHistoryEvent {
  event_type: string;
  event_id: number;
  description: string;
  reason: string | null;
  occurred_at: string;
  actor_name: string | null;
}

export interface StudentDossier extends StudentProfile {
  guardians: StudentGuardian[];
  academicRecords: StudentAcademicRecord[];
  documents: StudentDocument[];
}

export interface StudentHistoryQuery {
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface UpdateStudentProfilePayload {
  fullName?: string;
  email?: string | null;
  phone?: string | null;
  profileImageUrl?: string | null;
  school?: string | null;
  board?: string | null;
  reason?: string;
}

export interface UpdateStudentLoginPayload {
  status: StudentLoginStatus;
  reason?: string;
}

export interface UpdateStudentStatusPayload {
  status: StudentStatus;
  reason?: string;
}

export interface GuardianPayload {
  name: string;
  email?: string | null;
  phone?: string | null;
  relationship?: string;
  isPrimary?: boolean;
  whatsappOptIn?: boolean;
  verifiedAt?: string | null;
}

export interface StudentDocumentPayload {
  documentType: string;
  objectKey: string;
}

export interface AssignStudentBatchPayload {
  batchId: number;
  startDate?: string;
  reason?: string;
}

export interface TransferStudentBatchPayload {
  newBatchId: number;
  effectiveDate?: string;
  reason: string;
}

export interface WithdrawStudentPayload {
  endDate?: string;
  reason: string;
  deactivateLogin?: boolean;
}

export interface StudentBatchOption {
  id: number;
  name: string;
  status: 'active' | 'archived';
  capacity: number;
  available_seats: number;
  active_students: number;
  academic_year_name: string;
  course_name: string;
}

export interface StudentAcademicYearOption {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'closed' | 'upcoming';
  batch_count: number;
}
