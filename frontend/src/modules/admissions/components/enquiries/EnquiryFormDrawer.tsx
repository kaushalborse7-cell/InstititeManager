import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ApiErrorResponse } from '@/types/common';
import { useCourses, useCreateEnquiry, useUpdateEnquiry } from '../../hooks/useAdmissions';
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
    control,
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

  const courses = useCourses();
  // Keep the saved course selectable even if it is no longer in the list.
  const courseOptions = [...(courses.data ?? [])];
  if (editing && !courseOptions.some((c) => c.id === editing.course_id)) {
    courseOptions.push({ id: editing.course_id, name: editing.course_name ?? `Course ${editing.course_id}` });
  }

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
      description="Capture applicant interest, course, branch, and enquiry source."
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
          <FormField id="enq-course" label="Course" required error={errors.courseId?.message}>
            <Controller
              control={control}
              name="courseId"
              render={({ field }) => (
                <Select value={field.value ? String(field.value) : ''} onValueChange={field.onChange}>
                  <SelectTrigger id="enq-course"><SelectValue placeholder="Select course" /></SelectTrigger>
                  <SelectContent>
                    {courseOptions.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField id="enq-branch" label="Branch ID (optional)" error={errors.branchId?.message}>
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
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value ? String(field.value) : ''} onValueChange={field.onChange}>
                  <SelectTrigger id="enq-status"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="contacted">Contacted</SelectItem>
              <SelectItem value="demo">Demo</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
        </div>
      </form>
    </SideDrawer>
  );
}
