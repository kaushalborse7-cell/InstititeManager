import { describe, expect, it } from 'vitest';
import {
  assignBatchSchema,
  guardianSchema,
  transferBatchSchema,
  updateStudentProfileSchema,
  withdrawStudentSchema,
} from '../schemas/students.schema';

describe('students schemas', () => {
  it('requires at least one profile field', () => {
    expect(updateStudentProfileSchema.safeParse({}).success).toBe(false);
    expect(updateStudentProfileSchema.safeParse({ fullName: 'Sample Student' }).success).toBe(true);
  });

  it('requires phone and verification timestamp when WhatsApp opt-in is enabled', () => {
    const invalid = guardianSchema.safeParse({
      name: 'Guardian',
      relationship: 'parent',
      isPrimary: true,
      whatsappOptIn: true,
    });
    expect(invalid.success).toBe(false);

    const valid = guardianSchema.safeParse({
      name: 'Guardian',
      relationship: 'parent',
      isPrimary: true,
      whatsappOptIn: true,
      phone: '9876543210',
      verifiedAt: '2027-01-02T10:00:00+05:30',
    });
    expect(valid.success).toBe(true);
  });

  it('validates positive batch IDs, transfer reasons, and withdrawal reasons', () => {
    expect(assignBatchSchema.safeParse({ batchId: 0 }).success).toBe(false);
    expect(transferBatchSchema.safeParse({ newBatchId: 2, reason: 'ok' }).success).toBe(false);
    expect(transferBatchSchema.safeParse({ newBatchId: 2, reason: 'Change batch' }).success).toBe(true);
    expect(withdrawStudentSchema.safeParse({ reason: 'no', deactivateLogin: true }).success).toBe(false);
    expect(withdrawStudentSchema.safeParse({ reason: 'Family request', deactivateLogin: true }).success).toBe(true);
  });
});
