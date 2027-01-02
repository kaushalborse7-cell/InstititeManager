import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useBatchAvailability, useTransferEnrollment } from '../../hooks/useAdmissions';
import { transferBatchFormSchema } from '../../schemas/admissions.schema';
import type { Enrollment } from '../../types/admissions.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface TransferValues {
  newBatchId: number;
  effectiveDate?: string;
  reason: string;
}

interface TransferBatchDrawerProps {
  enrollment: Enrollment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TransferBatchDrawer({
  enrollment,
  open,
  onOpenChange,
}: TransferBatchDrawerProps) {
  const transferMut = useTransferEnrollment();
  const { data: batchesData } = useBatchAvailability({ onlyWithSeats: true }, open);
  const targetBatches = (batchesData?.data ?? []).filter(
    (b) => b.batch_id !== enrollment?.batch_id,
  );

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TransferValues>({
    resolver: zodResolver(transferBatchFormSchema),
    defaultValues: { newBatchId: 1, effectiveDate: '', reason: '' },
  });

  React.useEffect(() => {
    if (!open) return;
    reset({
      newBatchId: targetBatches[0]?.batch_id ?? 1,
      effectiveDate: '',
      reason: '',
    });
  }, [open, enrollment, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (v: TransferValues) => {
    if (!enrollment) return;
    try {
      await transferMut.mutateAsync({
        enrollmentId: enrollment.id,
        payload: {
          newBatchId: v.newBatchId,
          effectiveDate: v.effectiveDate || undefined,
          reason: v.reason,
        },
      });
      notifySuccess(
        'Batch transferred',
        `Moved ${enrollment.student_name} from ${enrollment.batch_name} to batch #${v.newBatchId}.`,
      );
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to transfer batch', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={enrollment ? `Transfer Enrollment #${enrollment.id}` : 'Transfer Batch'}
      description={
        enrollment
          ? `${enrollment.student_name} (currently in ${enrollment.batch_name})`
          : undefined
      }
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="transfer-batch-form" isLoading={transferMut.isPending}>
            Confirm Transfer
          </Button>
        </div>
      }
    >
      <form id="transfer-batch-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField
          id="tb-batch"
          label="Destination Batch"
          required
          error={errors.newBatchId?.message}
        >
          {targetBatches.length > 0 ? (
            <Controller
              control={control}
              name="newBatchId"
              render={({ field }) => (
                <Select value={field.value ? String(field.value) : ''} onValueChange={field.onChange}>
                  <SelectTrigger id="tb-batch"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
              {targetBatches.map((b) => (
                <SelectItem key={b.batch_id} value={String(b.batch_id)}>
                  #{b.batch_id} — {b.batch_name} ({b.available_seats} free)
                </SelectItem>
              ))}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <Input id="tb-batch" type="number" min={1} {...register('newBatchId')} />
          )}
        </FormField>
        <FormField id="tb-date" label="Effective Date" error={errors.effectiveDate?.message}>
          <Input id="tb-date" type="date" {...register('effectiveDate')} />
        </FormField>
        <FormField id="tb-reason" label="Transfer Reason" required error={errors.reason?.message}>
          <Textarea
            id="tb-reason"
            rows={3}
            placeholder="Reason for moving student..."
            {...register('reason')}
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
