import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useCreateFollowup } from '../../hooks/useAdmissions';
import { followupFormSchema } from '../../schemas/admissions.schema';
import { toIsoFromLocalInput } from '../shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface FollowupFormValues {
  enquiryId: number;
  ownerId?: number;
  dueAt: string;
  status: 'pending' | 'completed' | 'cancelled';
  remarks?: string;
}

interface FollowupFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultEnquiryId?: number | null;
}

export function FollowupFormDrawer({
  open,
  onOpenChange,
  defaultEnquiryId,
}: FollowupFormDrawerProps) {
  const createMut = useCreateFollowup();
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FollowupFormValues>({
    resolver: zodResolver(followupFormSchema),
    defaultValues: {
      enquiryId: defaultEnquiryId ?? 1,
      dueAt: '',
      status: 'pending',
      remarks: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
    reset({
      enquiryId: defaultEnquiryId ?? 1,
      ownerId: undefined,
      dueAt: tomorrow,
      status: 'pending',
      remarks: '',
    });
  }, [open, defaultEnquiryId, reset]);

  const onSubmit = async (values: FollowupFormValues) => {
    try {
      await createMut.mutateAsync({
        enquiryId: values.enquiryId,
        payload: {
          ownerId: values.ownerId,
          dueAt: toIsoFromLocalInput(values.dueAt),
          status: values.status,
          remarks: values.remarks || undefined,
        },
      });
      notifySuccess('Follow-up scheduled', `Added follow-up for enquiry #${values.enquiryId}`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to schedule follow-up', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Schedule Enquiry Follow-up"
      description="Track next contact date and remarks for an open enquiry."
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="followup-form" isLoading={createMut.isPending}>
            Save Follow-up
          </Button>
        </div>
      }
    >
      <form id="followup-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <div className={styles.formRow}>
          <FormField id="fu-enq" label="Enquiry ID" required error={errors.enquiryId?.message}>
            <Input id="fu-enq" type="number" min={1} {...register('enquiryId')} />
          </FormField>
          <FormField id="fu-owner" label="Owner User ID" error={errors.ownerId?.message}>
            <Input id="fu-owner" type="number" min={1} placeholder="Defaults to you" {...register('ownerId')} />
          </FormField>
        </div>
        <FormField id="fu-due" label="Due Date & Time" required error={errors.dueAt?.message}>
          <Input id="fu-due" type="datetime-local" {...register('dueAt')} />
        </FormField>
        <FormField id="fu-status" label="Status" error={errors.status?.message}>
          <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value ? String(field.value) : ''} onValueChange={field.onChange}>
                  <SelectTrigger id="fu-status"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
        </FormField>
        <FormField id="fu-remarks" label="Remarks" error={errors.remarks?.message}>
          <Textarea id="fu-remarks" rows={3} placeholder="Call summary or next step..." {...register('remarks')} />
        </FormField>
      </form>
    </SideDrawer>
  );
}
