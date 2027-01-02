import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import type { ApiErrorResponse } from '@/types/common';
import {
  useBatchAvailability,
  useCreateAdmissionForm,
  useUpdateAdmissionForm,
} from '../../hooks/useAdmissions';
import { admissionFormCreateSchema } from '../../schemas/admissions.schema';
import type { AdmissionForm } from '../../types/admissions.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface AdmissionFormValues {
  mode: 'existing_batch' | 'existing_enrollment' | 'inline_registration';
  studentId?: number;
  enrollmentId?: number;
  batchId?: number;
  startDate?: string;
  enquiryId?: number;
  fullName?: string;
  email?: string;
  phone?: string;
  school?: string;
  board?: string;
  documentType?: string;
  objectKey?: string;
  note?: string;
}

interface AdmissionFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: AdmissionForm | null;
}

export function AdmissionFormDrawer({ open, onOpenChange, editing }: AdmissionFormDrawerProps) {
  const isEditing = Boolean(editing);
  const createMut = useCreateAdmissionForm();
  const updateMut = useUpdateAdmissionForm();
  const { data: batchesData } = useBatchAvailability({ onlyWithSeats: true }, open && !isEditing);
  const batches = React.useMemo(() => batchesData?.data ?? [], [batchesData?.data]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<AdmissionFormValues>({
    resolver: zodResolver(admissionFormCreateSchema),
    defaultValues: {
      mode: 'existing_batch',
      studentId: undefined,
      enrollmentId: undefined,
      batchId: undefined,
      startDate: '',
      enquiryId: undefined,
      fullName: '',
      email: '',
      phone: '',
      school: '',
      board: '',
      documentType: '',
      objectKey: '',
      note: '',
    },
  });

  const mode = watch('mode');

  // Edit mode uses controlled lightweight state for the 4 editable fields on pending forms
  const [editStudentName, setEditStudentName] = React.useState('');
  const [editSchool, setEditSchool] = React.useState('');
  const [editBoard, setEditBoard] = React.useState('');
  const [editEnquiryId, setEditEnquiryId] = React.useState('');
  const [editNote, setEditNote] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      setEditStudentName(editing.student_name ?? '');
      setEditSchool(editing.student_school ?? '');
      setEditBoard(editing.student_board ?? '');
      setEditEnquiryId(editing.enquiry_id ? String(editing.enquiry_id) : '');
      setEditNote('');
    } else {
      reset({
        mode: 'existing_batch',
        studentId: undefined,
        enrollmentId: undefined,
        batchId: batches[0]?.batch_id,
        startDate: '',
        enquiryId: undefined,
        fullName: '',
        email: '',
        phone: '',
        school: '',
        board: '',
        documentType: '',
        objectKey: '',
        note: '',
      });
    }
  }, [open, editing, batches, reset]);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const trimmedName = editStudentName.trim();
    if (trimmedName.length < 2) {
      notifyError('Validation error', 'Student name must be at least 2 characters.');
      return;
    }
    const parsedEnq = editEnquiryId.trim() ? Number(editEnquiryId) : null;
    if (parsedEnq !== null && (!Number.isInteger(parsedEnq) || parsedEnq <= 0)) {
      notifyError('Validation error', 'Enquiry ID must be a positive integer.');
      return;
    }
    try {
      await updateMut.mutateAsync({
        admissionId: editing.id,
        payload: {
          studentName: trimmedName,
          school: editSchool.trim() || null,
          board: editBoard.trim() || null,
          enquiryId: parsedEnq,
          note: editNote.trim() || undefined,
        },
      });
      notifySuccess('Admission form updated', `Saved changes to form #${editing.id}`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to update admission form', err);
    }
  };

  const onCreateSubmit = async (v: AdmissionFormValues) => {
    try {
      const documents =
        v.documentType && v.objectKey
          ? [{ documentType: v.documentType.trim(), objectKey: v.objectKey.trim() }]
          : undefined;

      const basePayload = {
        enquiryId: v.enquiryId || undefined,
        startDate: v.startDate || undefined,
        documents,
        note: v.note || undefined,
      };

      const payload =
        v.mode === 'existing_enrollment'
          ? {
              ...basePayload,
              studentId: v.studentId,
              enrollmentId: v.enrollmentId,
            }
          : v.mode === 'inline_registration'
            ? {
                ...basePayload,
                registration: {
                  fullName: v.fullName!.trim(),
                  email: v.email || undefined,
                  phone: v.phone || undefined,
                  school: v.school || undefined,
                  board: v.board || undefined,
                },
                batchId: v.batchId,
              }
            : {
                ...basePayload,
                studentId: v.studentId,
                batchId: v.batchId,
              };

      const res = await createMut.mutateAsync(payload);
      notifySuccess('Admission form submitted', `Created admission form #${res.data.id}`);
      onOpenChange(false);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      if (apiErr?.fieldErrors) {
        for (const [k, msgs] of Object.entries(apiErr.fieldErrors)) {
          setError(k as keyof AdmissionFormValues, { message: msgs[0] });
        }
      }
      notifyError('Failed to submit admission form', err);
    }
  };

  const busy = createMut.isPending || updateMut.isPending;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEditing ? `Edit Admission Form #${editing?.id}` : 'Submit Admission Form'}
      description={
        isEditing
          ? 'Only pending admission forms can be updated.'
          : 'Create a pending admission form for an existing student or inline registration.'
      }
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={isEditing ? 'admission-edit-form' : 'admission-create-form'}
            isLoading={busy}
          >
            {isEditing ? 'Save Changes' : 'Submit Form'}
          </Button>
        </div>
      }
    >
      {isEditing ? (
        <form id="admission-edit-form" onSubmit={handleEditSubmit} className={styles.formStack}>
          <FormField id="ae-name" label="Student Name" required>
            <Input
              id="ae-name"
              value={editStudentName}
              onChange={(e) => setEditStudentName(e.target.value)}
            />
          </FormField>
          <div className={styles.formRow}>
            <FormField id="ae-school" label="Previous School">
              <Input
                id="ae-school"
                value={editSchool}
                onChange={(e) => setEditSchool(e.target.value)}
              />
            </FormField>
            <FormField id="ae-board" label="Board">
              <Input
                id="ae-board"
                value={editBoard}
                onChange={(e) => setEditBoard(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="ae-enq" label="Linked Enquiry ID" helperText="Leave blank to unlink">
            <Input
              id="ae-enq"
              type="number"
              min={1}
              value={editEnquiryId}
              onChange={(e) => setEditEnquiryId(e.target.value)}
            />
          </FormField>
          <FormField id="ae-note" label="Audit Note">
            <Textarea
              id="ae-note"
              rows={2}
              value={editNote}
              placeholder="Optional reason for update..."
              onChange={(e) => setEditNote(e.target.value)}
            />
          </FormField>
        </form>
      ) : (
        <form
          id="admission-create-form"
          onSubmit={handleSubmit(onCreateSubmit)}
          className={styles.formStack}
        >
          <FormField id="af-mode" label="Submission Mode" required error={errors.mode?.message}>
            <select id="af-mode" className={styles.nativeSelect} {...register('mode')}>
              <option value="existing_batch">Existing Student + Allocate New Batch</option>
              <option value="existing_enrollment">Existing Student + Existing Enrollment</option>
              <option value="inline_registration">Inline Student Registration + Batch</option>
            </select>
          </FormField>

          {mode !== 'inline_registration' ? (
            <FormField id="af-student" label="Student ID" required error={errors.studentId?.message}>
              <Input id="af-student" type="number" min={1} {...register('studentId')} />
            </FormField>
          ) : (
            <>
              <FormField
                id="af-fullname"
                label="Student Full Name"
                required
                error={errors.fullName?.message}
              >
                <Input id="af-fullname" placeholder="Full name" {...register('fullName')} />
              </FormField>
              <div className={styles.formRow}>
                <FormField id="af-email" label="Email" error={errors.email?.message}>
                  <Input id="af-email" type="email" {...register('email')} />
                </FormField>
                <FormField id="af-phone" label="Phone" error={errors.phone?.message}>
                  <Input id="af-phone" {...register('phone')} />
                </FormField>
              </div>
              <div className={styles.formRow}>
                <FormField id="af-school" label="Previous School" error={errors.school?.message}>
                  <Input id="af-school" {...register('school')} />
                </FormField>
                <FormField id="af-board" label="Board" error={errors.board?.message}>
                  <Input id="af-board" placeholder="CBSE, ICSE, State" {...register('board')} />
                </FormField>
              </div>
            </>
          )}

          {mode === 'existing_enrollment' ? (
            <FormField
              id="af-enrollment"
              label="Enrollment ID"
              required
              error={errors.enrollmentId?.message}
            >
              <Input id="af-enrollment" type="number" min={1} {...register('enrollmentId')} />
            </FormField>
          ) : (
            <div className={styles.formRow}>
              <FormField id="af-batch" label="Batch" required error={errors.batchId?.message}>
                {batches.length > 0 ? (
                  <select id="af-batch" className={styles.nativeSelect} {...register('batchId')}>
                    {batches.map((b) => (
                      <option key={b.batch_id} value={b.batch_id}>
                        #{b.batch_id} — {b.batch_name} ({b.available_seats} seats free)
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input id="af-batch" type="number" min={1} {...register('batchId')} />
                )}
              </FormField>
              <FormField id="af-start" label="Start Date" error={errors.startDate?.message}>
                <Input id="af-start" type="date" {...register('startDate')} />
              </FormField>
            </div>
          )}

          <FormField id="af-enq" label="Linked Enquiry ID" error={errors.enquiryId?.message}>
            <Input id="af-enq" type="number" min={1} placeholder="Optional" {...register('enquiryId')} />
          </FormField>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Initial Document Reference (Optional)</h4>
            <div className={styles.formRow}>
              <FormField id="af-doctype" label="Document Type" error={errors.documentType?.message}>
                <Input
                  id="af-doctype"
                  placeholder="aadhaar, marksheet..."
                  {...register('documentType')}
                />
              </FormField>
              <FormField id="af-objkey" label="Object Key" error={errors.objectKey?.message}>
                <Input
                  id="af-objkey"
                  placeholder="students/id/file.pdf"
                  {...register('objectKey')}
                />
              </FormField>
            </div>
          </div>

          <FormField id="af-note" label="Submission Note" error={errors.note?.message}>
            <Textarea id="af-note" rows={2} placeholder="Optional remarks..." {...register('note')} />
          </FormField>
        </form>
      )}
    </SideDrawer>
  );
}
