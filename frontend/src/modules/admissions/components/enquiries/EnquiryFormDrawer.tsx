import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ApiErrorResponse } from '@/types/common';
import { useCreateEnquiry, useUpdateEnquiry } from '../../hooks/useAdmissions';
import { enquiryFormSchema } from '../../schemas/admissions.schema';
import type { Enquiry } from '../../types/admissions.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface EnquiryFormValues {
  name: string;
  courseId: number;
  branchId?: number;
  source: string;
  status: 'new' | 'contacted' | 'demo';
}

interface EnquiryFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: Enquiry | null;
}

export function EnquiryFormDrawer({ open, onOpenChange, editing }: EnquiryFormDrawerProps) {
  const createMut = useCreateEnquiry();
  const updateMut = useUpdateEnquiry();
  const isEditing = Boolean(editing);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquiryFormSchema),
    defaultValues: { name: '', courseId: 1, branchId: undefined, source: 'walk-in', status: 'new' },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      reset({
        name: editing.name,
        courseId: editing.course_id,
        branchId: editing.branch_id,
        source: editing.source,
        status:
          editing.status === 'contacted' || editing.status === 'demo' ? editing.status : 'new',
      });
    } else {
      reset({ name: '', courseId: 1, branchId: undefined, source: 'walk-in', status: 'new' });
    }
  }, [open, editing, reset]);

  const onSubmit = async (values: EnquiryFormValues) => {
    try {
      if (editing) {
        await updateMut.mutateAsync({
          enquiryId: editing.id,
          payload: {
            name: values.name,
            courseId: values.courseId,
            branchId: values.branchId,
            source: values.source,
            status: editing.status === 'converted' || editing.status === 'closed' ? undefined : values.status,
          },
        });
        notifySuccess('Enquiry updated', `Updated enquiry #${editing.id}`);
      } else {
        const res = await createMut.mutateAsync({
          name: values.name,
          courseId: values.courseId,
          branchId: values.branchId,
          source: values.source,
          status: values.status,
        });
        notifySuccess('Enquiry created', `Created enquiry #${res.data.id}`);
      }
      onOpenChange(false);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      if (apiErr?.fieldErrors) {
        for (const [k, msgs] of Object.entries(apiErr.fieldErrors)) {
          setError(k as keyof EnquiryFormValues, { message: msgs[0] });
        }
      }
      notifyError(isEditing ? 'Failed to update enquiry' : 'Failed to create enquiry', err);
    }
  };

  const busy = createMut.isPending || updateMut.isPending;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={isEditing ? `Edit Enquiry #${editing?.id}` : 'New Admission Enquiry'}
      description="Capture applicant interest, course ID, branch ID, and enquiry source."
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="enquiry-form" isLoading={busy}>
            {isEditing ? 'Save Changes' : 'Create Enquiry'}
          </Button>
        </div>
      }
    >
      <form id="enquiry-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField id="enq-name" label="Applicant Name" required error={errors.name?.message}>
          <Input id="enq-name" placeholder="Full name" {...register('name')} />
        </FormField>
        <div className={styles.formRow}>
          <FormField id="enq-course" label="Course ID" required error={errors.courseId?.message}>
            <Input id="enq-course" type="number" min={1} {...register('courseId')} />
          </FormField>
          <FormField id="enq-branch" label="Branch ID" error={errors.branchId?.message}>
            <Input
              id="enq-branch"
              type="number"
              min={1}
              placeholder="Default branch"
              {...register('branchId')}
            />
          </FormField>
        </div>
        <div className={styles.formRow}>
          <FormField id="enq-source" label="Source" required error={errors.source?.message}>
            <Input id="enq-source" placeholder="walk-in, website, referral" {...register('source')} />
          </FormField>
          <FormField id="enq-status" label="Initial Status" error={errors.status?.message}>
            <select id="enq-status" className={styles.nativeSelect} {...register('status')}>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="demo">Demo</option>
            </select>
          </FormField>
        </div>
      </form>
    </SideDrawer>
  );
}
