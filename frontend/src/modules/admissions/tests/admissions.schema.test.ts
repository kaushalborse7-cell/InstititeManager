import { describe, expect, it } from 'vitest';
import {
  admissionFormCreateSchema,
  allocateBatchFormSchema,
  cancelAdmissionFormSchema,
  confirmAdmissionFormSchema,
  demoFormSchema,
  documentFormSchema,
  enquiryFormSchema,
  followupFormSchema,
  guardianFormSchema,
  registrationFormSchema,
  transferBatchFormSchema,
  updateEnrollmentStatusFormSchema,
  verifyDocumentFormSchema,
} from '../schemas/admissions.schema';

describe('admissions.schema', () => {
  it('validates enquiry creation and rejects short name or non-positive courseId', () => {
    expect(
      enquiryFormSchema.safeParse({
        name: 'Aarav Sharma',
        courseId: '2',
        source: 'website',
        status: 'new',
      }).success,
    ).toBe(true);

    expect(
      enquiryFormSchema.safeParse({
        name: 'A',
        courseId: 0,
        source: 'website',
      }).success,
    ).toBe(false);
  });

  it('validates follow-up and demo ISO timestamps', () => {
    expect(
      followupFormSchema.safeParse({
        enquiryId: 10,
        dueAt: '2027-01-15T10:30:00.000Z',
        status: 'pending',
        remarks: 'Call parent',
      }).success,
    ).toBe(true);

    expect(
      followupFormSchema.safeParse({
        enquiryId: 10,
        dueAt: 'not-a-date',
      }).success,
    ).toBe(false);

    expect(
      demoFormSchema.safeParse({
        enquiryId: 10,
        batchId: 2,
        scheduledAt: '2027-01-16T09:00:00.000Z',
      }).success,
    ).toBe(true);
  });

  it('enforces whatsappOptIn requires both phone and verifiedAt for guardians', () => {
    const missingBoth = guardianFormSchema.safeParse({
      name: 'Parent One',
      relationship: 'father',
      whatsappOptIn: true,
    });
    expect(missingBoth.success).toBe(false);

    const missingVerifiedAt = guardianFormSchema.safeParse({
      name: 'Parent One',
      phone: '9876543210',
      relationship: 'father',
      whatsappOptIn: true,
    });
    expect(missingVerifiedAt.success).toBe(false);

    const valid = guardianFormSchema.safeParse({
      name: 'Parent One',
      phone: '9876543210',
      relationship: 'father',
      isPrimary: true,
      whatsappOptIn: true,
      verifiedAt: '2027-01-01T10:00:00.000Z',
    });
    expect(valid.success).toBe(true);
  });

  it('enforces registration inline guardian WhatsApp rule', () => {
    expect(
      registrationFormSchema.safeParse({
        fullName: 'Riya Verma',
        guardianWhatsappOptIn: true,
        guardianPhone: '9876543210',
      }).success,
    ).toBe(false);

    expect(
      registrationFormSchema.safeParse({
        fullName: 'Riya Verma',
        guardianName: 'Meera Verma',
        guardianPhone: '9876543210',
        guardianRelationship: 'mother',
        guardianWhatsappOptIn: true,
        guardianVerifiedAt: '2027-01-01T10:00:00.000Z',
      }).success,
    ).toBe(true);
  });

  it('validates mutually exclusive admission form creation modes', () => {
    expect(
      admissionFormCreateSchema.safeParse({
        mode: 'existing_batch',
        studentId: 5,
        batchId: 2,
      }).success,
    ).toBe(true);

    expect(
      admissionFormCreateSchema.safeParse({
        mode: 'existing_batch',
        studentId: 5,
      }).success,
    ).toBe(false);

    expect(
      admissionFormCreateSchema.safeParse({
        mode: 'existing_enrollment',
        studentId: 5,
        enrollmentId: 12,
      }).success,
    ).toBe(true);

    expect(
      admissionFormCreateSchema.safeParse({
        mode: 'existing_enrollment',
        studentId: 5,
      }).success,
    ).toBe(false);

    expect(
      admissionFormCreateSchema.safeParse({
        mode: 'inline_registration',
        fullName: 'New Student',
        batchId: 1,
      }).success,
    ).toBe(true);

    expect(
      admissionFormCreateSchema.safeParse({
        mode: 'inline_registration',
        fullName: 'A',
        batchId: 1,
      }).success,
    ).toBe(false);

    // Partial document pair must fail
    expect(
      admissionFormCreateSchema.safeParse({
        mode: 'existing_batch',
        studentId: 5,
        batchId: 1,
        documentType: 'aadhaar',
      }).success,
    ).toBe(false);
  });

  it('validates confirm, cancel, document, allocate, transfer, and status schemas', () => {
    expect(confirmAdmissionFormSchema.safeParse({ decision: 'approved', feePlanId: 1 }).success).toBe(
      true,
    );
    expect(cancelAdmissionFormSchema.safeParse({ reason: 'No' }).success).toBe(false);
    expect(cancelAdmissionFormSchema.safeParse({ reason: 'Applicant withdrew' }).success).toBe(true);

    expect(
      documentFormSchema.safeParse({
        studentId: 5,
        documentType: 'marksheet',
        objectKey: 'students/5/marksheet.pdf',
      }).success,
    ).toBe(true);
    expect(verifyDocumentFormSchema.safeParse({ status: 'verified' }).success).toBe(true);

    expect(allocateBatchFormSchema.safeParse({ studentId: 5, batchId: 3, startDate: '2027-01-10' }).success).toBe(
      true,
    );
    expect(transferBatchFormSchema.safeParse({ newBatchId: 4, reason: 'Schedule change' }).success).toBe(
      true,
    );
    expect(transferBatchFormSchema.safeParse({ newBatchId: 4, reason: 'x' }).success).toBe(false);
    expect(updateEnrollmentStatusFormSchema.safeParse({ status: 'withdrawn' }).success).toBe(true);
  });
});
