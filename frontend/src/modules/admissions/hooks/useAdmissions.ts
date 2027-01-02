import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addGuardian,
  addStudentDocument,
  cancelAdmission,
  closeEnquiry,
  confirmAdmission,
  createAdmissionForm,
  createDemo,
  createEnquiry,
  createEnrollment,
  createFollowup,
  createRegistration,
  deleteDocument,
  getAdmissionAuditLogs,
  getAdmissionForm,
  getAdmissionsOverview,
  getEnquiry,
  getRegistration,
  listAdmissionForms,
  listBatchAvailability,
  listDemos,
  listEnquiries,
  listEnrollments,
  listFollowups,
  listRegistrations,
  listStudentDocuments,
  transferEnrollment,
  updateAdmissionForm,
  updateDemo,
  updateEnquiry,
  updateEnrollmentStatus,
  updateFollowup,
  updateGuardian,
  updateRegistration,
  verifyDocument,
  listCourses,
} from '../services/admissions.service';
import type {
  AddDocumentPayload,
  CancelAdmissionPayload,
  ConfirmAdmissionPayload,
  CreateAdmissionFormPayload,
  CreateDemoPayload,
  CreateEnquiryPayload,
  CreateEnrollmentPayload,
  CreateFollowupPayload,
  CreateRegistrationPayload,
  GuardianPayload,
  ListAdmissionFormsQuery,
  ListBatchAvailabilityQuery,
  ListDemosQuery,
  ListEnquiriesQuery,
  ListEnrollmentsQuery,
  ListFollowupsQuery,
  ListRegistrationsQuery,
  TransferEnrollmentPayload,
  UpdateAdmissionFormPayload,
  UpdateDemoPayload,
  UpdateEnquiryPayload,
  UpdateEnrollmentStatusPayload,
  UpdateFollowupPayload,
  UpdateGuardianPayload,
  UpdateRegistrationPayload,
  VerifyDocumentPayload,
} from '../types/admissions.types';

export const admissionsKeys = {
  all: ['admissions'] as const,
  overview: () => [...admissionsKeys.all, 'overview'] as const,
  enquiries: (q?: ListEnquiriesQuery) => [...admissionsKeys.all, 'enquiries', q ?? {}] as const,
  enquiry: (id: number) => [...admissionsKeys.all, 'enquiry', id] as const,
  followups: (q?: ListFollowupsQuery) => [...admissionsKeys.all, 'followups', q ?? {}] as const,
  demos: (q?: ListDemosQuery) => [...admissionsKeys.all, 'demos', q ?? {}] as const,
  registrations: (q?: ListRegistrationsQuery) =>
    [...admissionsKeys.all, 'registrations', q ?? {}] as const,
  registration: (id: number) => [...admissionsKeys.all, 'registration', id] as const,
  forms: (q?: ListAdmissionFormsQuery) => [...admissionsKeys.all, 'forms', q ?? {}] as const,
  form: (id: number) => [...admissionsKeys.all, 'form', id] as const,
  auditLogs: (id: number) => [...admissionsKeys.all, 'audit-logs', id] as const,
  documents: (studentId: number) => [...admissionsKeys.all, 'documents', studentId] as const,
  batches: (q?: ListBatchAvailabilityQuery) => [...admissionsKeys.all, 'batches', q ?? {}] as const,
  enrollments: (q?: ListEnrollmentsQuery) =>
    [...admissionsKeys.all, 'enrollments', q ?? {}] as const,
};

// Queries
export function useAdmissionsOverview(enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.overview(),
    queryFn: getAdmissionsOverview,
    enabled,
  });
}

export function useEnquiries(query?: ListEnquiriesQuery, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.enquiries(query),
    queryFn: () => listEnquiries(query),
    enabled,
  });
}

export function useEnquiryDetail(enquiryId: number | null, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.enquiry(enquiryId ?? 0),
    queryFn: () => getEnquiry(enquiryId!),
    enabled: enabled && Boolean(enquiryId),
  });
}

export function useFollowups(query?: ListFollowupsQuery, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.followups(query),
    queryFn: () => listFollowups(query),
    enabled,
  });
}

export function useDemos(query?: ListDemosQuery, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.demos(query),
    queryFn: () => listDemos(query),
    enabled,
  });
}

export function useRegistrations(query?: ListRegistrationsQuery, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.registrations(query),
    queryFn: () => listRegistrations(query),
    enabled,
  });
}

export function useRegistrationDetail(studentId: number | null, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.registration(studentId ?? 0),
    queryFn: () => getRegistration(studentId!),
    enabled: enabled && Boolean(studentId),
  });
}

export function useAdmissionForms(query?: ListAdmissionFormsQuery, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.forms(query),
    queryFn: () => listAdmissionForms(query),
    enabled,
  });
}

export function useAdmissionFormDetail(admissionId: number | null, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.form(admissionId ?? 0),
    queryFn: () => getAdmissionForm(admissionId!),
    enabled: enabled && Boolean(admissionId),
  });
}

export function useAdmissionAuditLogs(admissionId: number | null, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.auditLogs(admissionId ?? 0),
    queryFn: () => getAdmissionAuditLogs(admissionId!),
    enabled: enabled && Boolean(admissionId),
  });
}

export function useStudentDocuments(studentId: number | null, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.documents(studentId ?? 0),
    queryFn: () => listStudentDocuments(studentId!),
    enabled: enabled && Boolean(studentId),
  });
}

export function useBatchAvailability(query?: ListBatchAvailabilityQuery, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.batches(query),
    queryFn: () => listBatchAvailability(query),
    enabled,
  });
}

export function useEnrollments(query?: ListEnrollmentsQuery, enabled = true) {
  return useQuery({
    queryKey: admissionsKeys.enrollments(query),
    queryFn: () => listEnrollments(query),
    enabled,
  });
}

// Mutations
export function useCreateEnquiry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEnquiryPayload) => createEnquiry(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useUpdateEnquiry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ enquiryId, payload }: { enquiryId: number; payload: UpdateEnquiryPayload }) =>
      updateEnquiry(enquiryId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
      void qc.invalidateQueries({ queryKey: admissionsKeys.enquiry(vars.enquiryId) });
    },
  });
}

export function useCloseEnquiry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ enquiryId, reason }: { enquiryId: number; reason?: string }) =>
      closeEnquiry(enquiryId, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useCreateFollowup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ enquiryId, payload }: { enquiryId: number; payload: CreateFollowupPayload }) =>
      createFollowup(enquiryId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useUpdateFollowup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ followupId, payload }: { followupId: number; payload: UpdateFollowupPayload }) =>
      updateFollowup(followupId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useCreateDemo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDemoPayload) => createDemo(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useUpdateDemo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ demoId, payload }: { demoId: number; payload: UpdateDemoPayload }) =>
      updateDemo(demoId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useCreateRegistration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateRegistrationPayload) => createRegistration(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useUpdateRegistration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      studentId,
      payload,
    }: {
      studentId: number;
      payload: UpdateRegistrationPayload;
    }) => updateRegistration(studentId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useAddGuardian() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ studentId, payload }: { studentId: number; payload: GuardianPayload }) =>
      addGuardian(studentId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useUpdateGuardian() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      studentId,
      guardianId,
      payload,
    }: {
      studentId: number;
      guardianId: number;
      payload: UpdateGuardianPayload;
    }) => updateGuardian(studentId, guardianId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useCreateAdmissionForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAdmissionFormPayload) => createAdmissionForm(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useUpdateAdmissionForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      admissionId,
      payload,
    }: {
      admissionId: number;
      payload: UpdateAdmissionFormPayload;
    }) => updateAdmissionForm(admissionId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useConfirmAdmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      admissionId,
      payload,
    }: {
      admissionId: number;
      payload: ConfirmAdmissionPayload;
    }) => confirmAdmission(admissionId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useCancelAdmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      admissionId,
      payload,
    }: {
      admissionId: number;
      payload: CancelAdmissionPayload;
    }) => cancelAdmission(admissionId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useAddStudentDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ studentId, payload }: { studentId: number; payload: AddDocumentPayload }) =>
      addStudentDocument(studentId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useVerifyDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId, payload }: { documentId: number; payload: VerifyDocumentPayload }) =>
      verifyDocument(documentId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useDeleteDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId, reason }: { documentId: number; reason?: string }) =>
      deleteDocument(documentId, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useCreateEnrollment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEnrollmentPayload) => createEnrollment(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useTransferEnrollment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      enrollmentId,
      payload,
    }: {
      enrollmentId: number;
      payload: TransferEnrollmentPayload;
    }) => transferEnrollment(enrollmentId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useUpdateEnrollmentStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      enrollmentId,
      payload,
    }: {
      enrollmentId: number;
      payload: UpdateEnrollmentStatusPayload;
    }) => updateEnrollmentStatus(enrollmentId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: admissionsKeys.all });
    },
  });
}

export function useCourses() {
  return useQuery({ queryKey: ['admissions', 'courses'], queryFn: listCourses });
}
