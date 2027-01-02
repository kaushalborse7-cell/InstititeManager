import * as React from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { UseFormRegister } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { notifyError, notifySuccess } from '../shared/notify';
import { getApiErrorMessage } from '../shared/studentsFormatters';
import {
  assignBatchSchema,
  guardianSchema,
  studentDocumentSchema,
  transferBatchSchema,
  updateStudentLoginSchema,
  updateStudentProfileSchema,
  updateStudentStatusSchema,
  withdrawStudentSchema,
} from '../../schemas/students.schema';
import {
  useAddStudentDocument,
  useAddStudentGuardian,
  useAssignStudentBatch,
  useDeleteStudentDocument,
  useStudentBatchOptions,
  useTransferStudentBatch,
  useUpdateStudentGuardian,
  useUpdateStudentLogin,
  useUpdateStudentProfile,
  useUpdateStudentStatus,
  useWithdrawStudent,
} from '../../hooks/useStudents';
import type {
  StudentBatchOption,
  StudentDocument,
  StudentGuardian,
  StudentStatus,
} from '../../types/students.types';

export type StudentAction =
  | 'profile'
  | 'login'
  | 'status'
  | 'guardian-add'
  | 'guardian-edit'
  | 'document-add'
  | 'document-delete'
  | 'assign'
  | 'transfer'
  | 'withdraw';

interface StudentActionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action: StudentAction;
  studentId: number;
  studentName: string;
  guardian?: StudentGuardian;
  document?: StudentDocument;
  enrollmentId?: number;
  initialProfile?: {
    fullName: string;
    email: string | null;
    phone: string | null;
    profileImageUrl: string | null;
    school: string | null;
    board: string | null;
  };
  initialStatus?: StudentStatus;
  initialLoginStatus?: 'active' | 'inactive' | 'pending';
  onCompleted: () => void;
}

const fieldsSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  profileImageUrl: z.string().optional(),
  school: z.string().optional(),
  board: z.string().optional(),
  status: z.string().optional(),
  reason: z.string().optional(),
  name: z.string().optional(),
  relationship: z.string().optional(),
  isPrimary: z.boolean(),
  whatsappOptIn: z.boolean(),
  verifiedAt: z.string().optional(),
  documentType: z.string().optional(),
  objectKey: z.string().optional(),
  batchId: z.string().optional(),
  startDate: z.string().optional(),
  effectiveDate: z.string().optional(),
  endDate: z.string().optional(),
  deactivateLogin: z.boolean(),
});

type ActionFields = z.infer<typeof fieldsSchema>;
type TextFieldName = Exclude<keyof ActionFields, 'isPrimary' | 'whatsappOptIn' | 'deactivateLogin'>;
const TEXT_FIELD_NAMES: readonly TextFieldName[] = [
  'fullName', 'email', 'phone', 'profileImageUrl', 'school', 'board', 'status', 'reason',
  'name', 'relationship', 'verifiedAt', 'documentType', 'objectKey', 'batchId', 'startDate',
  'effectiveDate', 'endDate',
];

function isTextFieldName(field: string): field is TextFieldName {
  return TEXT_FIELD_NAMES.includes(field as TextFieldName);
}

const emptyValues: ActionFields = {
  fullName: '',
  email: '',
  phone: '',
  profileImageUrl: '',
  school: '',
  board: '',
  status: '',
  reason: '',
  name: '',
  relationship: 'parent',
  isPrimary: false,
  whatsappOptIn: false,
  verifiedAt: '',
  documentType: '',
  objectKey: '',
  batchId: '',
  startDate: '',
  effectiveDate: '',
  endDate: '',
  deactivateLogin: true,
};

function getActionSchema(action: StudentAction) {
  return fieldsSchema.superRefine((values, ctx) => {
    let result: { success: true } | { success: false; error: z.ZodError };
    switch (action) {
      case 'profile':
        result = updateStudentProfileSchema.safeParse({
          fullName: values.fullName || undefined,
          email: values.email === '' ? undefined : values.email,
          phone: values.phone === '' ? undefined : values.phone,
          profileImageUrl: values.profileImageUrl === '' ? undefined : values.profileImageUrl,
          school: values.school === '' ? undefined : values.school,
          board: values.board === '' ? undefined : values.board,
          reason: values.reason || undefined,
        });
        break;
      case 'login':
        result = updateStudentLoginSchema.safeParse({
          status: values.status,
          reason: values.reason || undefined,
        });
        break;
      case 'status':
        result = updateStudentStatusSchema.safeParse({
          status: values.status,
          reason: values.reason || undefined,
        });
        break;
      case 'guardian-add':
      case 'guardian-edit':
        result = guardianSchema.safeParse({
          name: values.name,
          email: values.email || undefined,
          phone: values.phone || undefined,
          relationship: values.relationship,
          isPrimary: values.isPrimary,
          whatsappOptIn: values.whatsappOptIn,
          verifiedAt: values.verifiedAt || undefined,
        });
        break;
      case 'document-add':
        result = studentDocumentSchema.safeParse({
          documentType: values.documentType,
          objectKey: values.objectKey,
        });
        break;
      case 'assign':
        result = assignBatchSchema.safeParse({
          batchId: values.batchId,
          startDate: values.startDate || undefined,
          reason: values.reason || undefined,
        });
        break;
      case 'transfer':
        result = transferBatchSchema.safeParse({
          newBatchId: values.batchId,
          effectiveDate: values.effectiveDate || undefined,
          reason: values.reason,
        });
        break;
      case 'withdraw':
        result = withdrawStudentSchema.safeParse({
          endDate: values.endDate || undefined,
          reason: values.reason,
          deactivateLogin: values.deactivateLogin,
        });
        break;
      case 'document-delete':
        result = z.object({ reason: z.string().trim().max(500).optional() }).safeParse({
          reason: values.reason || undefined,
        });
        break;
    }

    if (!result.success) {
      result.error.issues.forEach((issue) => ctx.addIssue(issue));
    }
  });
}

const ACTION_TITLES: Record<StudentAction, string> = {
  profile: 'Edit student profile',
  login: 'Update login access',
  status: 'Update student status',
  'guardian-add': 'Add guardian',
  'guardian-edit': 'Edit guardian',
  'document-add': 'Add document metadata',
  'document-delete': 'Delete document metadata',
  assign: 'Assign to a batch',
  transfer: 'Transfer batch',
  withdraw: 'Withdraw student',
};

function Field({
  label,
  name,
  register,
  type = 'text',
  required = false,
  placeholder,
}: {
  label: string;
  name: TextFieldName;
  register: UseFormRegister<ActionFields>;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block space-y-1.5 text-[13px] font-medium text-text-secondary">
      <span>{label}{required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}</span>
      <Input type={type} required={required} placeholder={placeholder} {...register(name)} />
    </label>
  );
}

function BatchChoice({
  register,
  batches,
  loading,
  error,
  value,
  onChange,
}: {
  register: UseFormRegister<ActionFields>;
  batches: StudentBatchOption[];
  loading: boolean;
  error: boolean;
  value: string | undefined;
  onChange: (value: string) => void;
}) {
  if (loading || batches.length > 0) {
    return (
      <label className="block space-y-1.5 text-[13px] font-medium text-text-secondary">
        <span>Active batch <span className="text-danger" aria-hidden="true">*</span></span>
        {batches.length > 0 ? (
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger aria-label="Active batch">
              <SelectValue placeholder="Choose a batch" />
            </SelectTrigger>
            <SelectContent>
              {batches.map((batch) => (
                <SelectItem
                  key={batch.id}
                  value={String(batch.id)}
                  disabled={batch.available_seats <= 0}
                >
                  {batch.name} · {batch.course_name} · {batch.available_seats} seats available
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input disabled placeholder="Loading active batches..." />
        )}
        {error && <span className="block text-xs text-danger">Batch list could not be loaded.</span>}
      </label>
    );
  }
  return (
    <div className="space-y-1.5">
      <Field label="Batch ID" name="batchId" register={register} type="number" required />
      {error && <p className="text-xs text-text-muted">Lookup unavailable; enter a verified positive batch ID.</p>}
    </div>
  );
}

export function StudentActionDrawer({
  open,
  onOpenChange,
  action,
  studentId,
  studentName,
  guardian,
  document,
  enrollmentId,
  initialProfile,
  initialStatus,
  initialLoginStatus,
  onCompleted,
}: StudentActionDrawerProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [pendingValues, setPendingValues] = React.useState<ActionFields | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const batchQuery = useStudentBatchOptions(
    open && (action === 'assign' || action === 'transfer'),
  );
  const profileMutation = useUpdateStudentProfile();
  const loginMutation = useUpdateStudentLogin();
  const statusMutation = useUpdateStudentStatus();
  const addGuardianMutation = useAddStudentGuardian();
  const editGuardianMutation = useUpdateStudentGuardian();
  const addDocumentMutation = useAddStudentDocument();
  const deleteDocumentMutation = useDeleteStudentDocument();
  const assignMutation = useAssignStudentBatch();
  const transferMutation = useTransferStudentBatch();
  const withdrawMutation = useWithdrawStudent();

  const form = useForm<ActionFields>({
    resolver: zodResolver(getActionSchema(action)),
    defaultValues: {
      ...emptyValues,
      ...(initialProfile
        ? {
            fullName: initialProfile.fullName,
            email: initialProfile.email ?? '',
            phone: initialProfile.phone ?? '',
            profileImageUrl: initialProfile.profileImageUrl ?? '',
            school: initialProfile.school ?? '',
            board: initialProfile.board ?? '',
          }
        : {}),
      status:
        action === 'login'
          ? initialLoginStatus ?? 'active'
          : action === 'status'
            ? initialStatus ?? 'active'
            : action === 'guardian-edit'
              ? guardian?.relationship ?? 'parent'
              : '',
      name: guardian?.name ?? '',
      relationship: guardian?.relationship ?? 'parent',
      isPrimary: guardian?.isPrimary ?? false,
      whatsappOptIn: guardian?.whatsappOptIn ?? false,
      ...(guardian
        ? { phone: guardian.phone ?? '', email: guardian.email ?? '' }
        : {}),
      verifiedAt: guardian?.verifiedAt ?? '',
    },
  });

  const execute = async (values: ActionFields) => {
    setSubmitError(null);
    try {
      switch (action) {
        case 'profile':
          await profileMutation.mutateAsync({
            studentId,
            payload: updateStudentProfileSchema.parse({
              fullName: values.fullName || undefined,
              email: values.email === '' ? undefined : values.email,
              phone: values.phone === '' ? undefined : values.phone,
              profileImageUrl: values.profileImageUrl === '' ? undefined : values.profileImageUrl,
              school: values.school === '' ? undefined : values.school,
              board: values.board === '' ? undefined : values.board,
              reason: values.reason || undefined,
            }),
          });
          break;
        case 'login':
          await loginMutation.mutateAsync({
            studentId,
            payload: updateStudentLoginSchema.parse({
              status: values.status,
              reason: values.reason || undefined,
            }),
          });
          break;
        case 'status':
          await statusMutation.mutateAsync({
            studentId,
            payload: updateStudentStatusSchema.parse({
              status: values.status,
              reason: values.reason || undefined,
            }),
          });
          break;
        case 'guardian-add':
          await addGuardianMutation.mutateAsync({
            studentId,
            payload: guardianSchema.parse({
              name: values.name,
              email: values.email || undefined,
              phone: values.phone || undefined,
              relationship: values.relationship,
              isPrimary: values.isPrimary,
              whatsappOptIn: values.whatsappOptIn,
              verifiedAt: values.verifiedAt || undefined,
            }),
          });
          break;
        case 'guardian-edit':
          if (!guardian) throw new Error('Select a guardian before editing.');
          await editGuardianMutation.mutateAsync({
            studentId,
            guardianId: guardian.id,
            payload: guardianSchema.parse({
              name: values.name,
              email: values.email || undefined,
              phone: values.phone || undefined,
              relationship: values.relationship,
              isPrimary: values.isPrimary,
              whatsappOptIn: values.whatsappOptIn,
              verifiedAt: values.verifiedAt || undefined,
            }),
          });
          break;
        case 'document-add':
          await addDocumentMutation.mutateAsync({
            studentId,
            payload: studentDocumentSchema.parse({
              documentType: values.documentType,
              objectKey: values.objectKey,
            }),
          });
          break;
        case 'document-delete':
          if (!document) throw new Error('Select a document before deleting.');
          await deleteDocumentMutation.mutateAsync({
            documentId: document.id,
            reason: values.reason || undefined,
          });
          break;
        case 'assign':
          await assignMutation.mutateAsync({
            studentId,
            payload: assignBatchSchema.parse({
              batchId: values.batchId,
              startDate: values.startDate || undefined,
              reason: values.reason || undefined,
            }),
          });
          break;
        case 'transfer':
          if (!enrollmentId) throw new Error('No active enrollment is available to transfer.');
          await transferMutation.mutateAsync({
            studentId,
            enrollmentId,
            payload: transferBatchSchema.parse({
              newBatchId: values.batchId,
              effectiveDate: values.effectiveDate || undefined,
              reason: values.reason,
            }),
          });
          break;
        case 'withdraw':
          await withdrawMutation.mutateAsync({
            studentId,
            payload: withdrawStudentSchema.parse({
              endDate: values.endDate || undefined,
              reason: values.reason,
              deactivateLogin: values.deactivateLogin,
            }),
          });
          break;
      }
      notifySuccess('Student updated', `${ACTION_TITLES[action]} completed.`);
      onOpenChange(false);
      onCompleted();
    } catch (error) {
      const message = getApiErrorMessage(error, `Unable to ${ACTION_TITLES[action].toLowerCase()}.`);
      setSubmitError(message);
      form.clearErrors();
      if (error && typeof error === 'object' && 'fieldErrors' in error) {
        const fieldErrors = (error as { fieldErrors?: Record<string, string[]> }).fieldErrors;
        for (const [field, messages] of Object.entries(fieldErrors ?? {})) {
          const fieldName = field === 'newBatchId' ? 'batchId' : field;
          if (isTextFieldName(fieldName) && messages[0]) {
            form.setError(fieldName, { type: 'server', message: messages[0] });
          }
        }
      }
      if (error && typeof error === 'object' && 'code' in error &&
        (error as { code?: string }).code === 'EMAIL_ALREADY_EXISTS') {
        form.setError('email', { type: 'server', message });
      }
      notifyError('Student update failed', message);
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    if (action === 'withdraw' || action === 'document-delete' || action === 'transfer' ||
      action === 'status' || (action === 'login' && values.status === 'inactive')) {
      setPendingValues(values);
      setConfirmOpen(true);
      return;
    }
    await execute(values);
  });

  const isPending =
    profileMutation.isPending ||
    loginMutation.isPending ||
    statusMutation.isPending ||
    addGuardianMutation.isPending ||
    editGuardianMutation.isPending ||
    addDocumentMutation.isPending ||
    deleteDocumentMutation.isPending ||
    assignMutation.isPending ||
    transferMutation.isPending ||
    withdrawMutation.isPending;

  const isGuardian = action === 'guardian-add' || action === 'guardian-edit';
  const batches = batchQuery.data?.data ?? [];
  const batchRegister = form.register;
  const batchSelectChange = (value: string) => form.setValue('batchId', value, { shouldValidate: true });

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={onOpenChange}
        title={ACTION_TITLES[action]}
        description={`Student: ${studentName} · ID ${studentId}`}
        size="md"
      >
        <form onSubmit={onSubmit} className="space-y-4 pb-2">
          {action === 'profile' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" name="fullName" register={form.register} required />
              <Field label="Email" name="email" register={form.register} type="email" />
              <Field label="Phone" name="phone" register={form.register} type="tel" />
              <Field label="Profile image URL" name="profileImageUrl" register={form.register} type="url" />
              <Field label="School" name="school" register={form.register} />
              <Field label="Board" name="board" register={form.register} />
              <label className="block space-y-1.5 text-[13px] font-medium text-text-secondary sm:col-span-2">
                Reason (optional)
                <Textarea {...form.register('reason')} rows={2} />
              </label>
            </div>
          )}

          {(action === 'login' || action === 'status') && (
            <div className="space-y-4">
              <label className="block space-y-1.5 text-[13px] font-medium text-text-secondary">
                {action === 'login' ? 'Login status' : 'Student status'}
                <Select
                  value={form.watch('status')}
                  onValueChange={(value) => form.setValue('status', value, { shouldValidate: true })}
                >
                  <SelectTrigger aria-label={action === 'login' ? 'Login status' : 'Student status'}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(action === 'login'
                      ? ['active', 'inactive', 'pending']
                      : ['active', 'inactive', 'graduated']
                    ).map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
              <label className="block space-y-1.5 text-[13px] font-medium text-text-secondary">
                Reason (optional)
                <Textarea {...form.register('reason')} rows={3} />
              </label>
            </div>
          )}

          {isGuardian && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Guardian name" name="name" register={form.register} required />
                <Field label="Relationship" name="relationship" register={form.register} required />
                <Field label="Email" name="email" register={form.register} type="email" />
                <Field label="Phone" name="phone" register={form.register} type="tel" />
                <Field label="Verified at (ISO timestamp)" name="verifiedAt" register={form.register} placeholder="2027-01-02T10:00:00+05:30" />
              </div>
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <input type="checkbox" className="accent-primary" {...form.register('isPrimary')} />
                Primary guardian contact
              </label>
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <input type="checkbox" className="accent-primary" {...form.register('whatsappOptIn')} />
                WhatsApp opt-in (requires a phone and verification timestamp)
              </label>
              <p className="text-xs text-text-muted">This only updates consent data. No WhatsApp message is sent.</p>
            </div>
          )}

          {action === 'document-add' && (
            <div className="space-y-4">
              <Field label="Document type" name="documentType" register={form.register} required />
              <Field label="Object key / stored file reference" name="objectKey" register={form.register} required />
              <p className="text-xs text-text-muted">This endpoint stores metadata only; it does not upload a file.</p>
            </div>
          )}

          {action === 'document-delete' && (
            <div className="space-y-3">
              <p className="text-sm text-text-secondary">
                Delete metadata for <strong>{document?.document_type ?? 'the selected document'}</strong>?
                This does not claim to delete the referenced external file.
              </p>
              <Field label="Reason (optional)" name="reason" register={form.register} />
            </div>
          )}

          {(action === 'assign' || action === 'transfer') && (
            <div className="space-y-4">
              <BatchChoice
                register={batchRegister}
                batches={batches}
                loading={batchQuery.isLoading}
                error={batchQuery.isError}
                value={form.watch('batchId')}
                onChange={batchSelectChange}
              />
              {action === 'assign' ? (
                <Field label="Start date (optional)" name="startDate" register={form.register} type="date" />
              ) : (
                <Field label="Effective date (optional)" name="effectiveDate" register={form.register} type="date" />
              )}
              <label className="block space-y-1.5 text-[13px] font-medium text-text-secondary">
                Reason {action === 'transfer' && <span className="text-danger" aria-hidden="true">*</span>}
                <Textarea {...form.register('reason')} rows={3} />
              </label>
            </div>
          )}

          {action === 'withdraw' && (
            <div className="space-y-4">
              <Field label="End date (optional)" name="endDate" register={form.register} type="date" />
              <label className="block space-y-1.5 text-[13px] font-medium text-text-secondary">
                Reason <span className="text-danger" aria-hidden="true">*</span>
                <Textarea {...form.register('reason')} rows={3} required />
              </label>
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <input type="checkbox" className="accent-primary" {...form.register('deactivateLogin')} />
                Deactivate the student login
              </label>
              <p className="rounded-control border border-warning/30 bg-warning-soft/40 p-3 text-xs leading-5 text-text-secondary">
                Withdrawal closes active enrollments but preserves historical attendance, fee, and examination records.
              </p>
            </div>
          )}

          {Object.entries(form.formState.errors).map(([field, error]) => (
            <p key={field} className="text-xs text-danger" role="alert">{error?.message}</p>
          ))}
          {submitError && <p className="text-sm text-danger" role="alert">{submitError}</p>}
          <div className="flex justify-end gap-2 border-t border-divider pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" isLoading={isPending}>
              {action === 'document-delete' ? 'Delete metadata' : action === 'withdraw' ? 'Withdraw student' : 'Save changes'}
            </Button>
          </div>
        </form>
      </SideDrawer>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={action === 'withdraw' ? 'Withdraw this student?' : action === 'document-delete' ? 'Delete document metadata?' : action === 'transfer' ? 'Transfer this student?' : action === 'status' ? 'Change student status?' : 'Deactivate student login?'}
        description={action === 'withdraw'
          ? 'Active enrollments will be closed. Historical attendance, fee, and examination records will be preserved.'
          : action === 'document-delete'
            ? 'The document metadata record will be removed and the action audit-logged.'
            : action === 'transfer'
              ? 'The current enrollment will be retained as history and a new enrollment will be created.'
              : 'This account/status change may affect the student’s access to the application.'}
        confirmLabel="Confirm"
        destructive={action === 'withdraw' || action === 'document-delete' || action === 'login'}
        onConfirm={() => {
          setConfirmOpen(false);
          if (pendingValues) void execute(pendingValues);
        }}
      />
    </>
  );
}
