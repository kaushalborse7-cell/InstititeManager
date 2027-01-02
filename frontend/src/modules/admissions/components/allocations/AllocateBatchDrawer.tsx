import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useBatchAvailability, useCreateEnrollment } from '../../hooks/useAdmissions';
import { allocateBatchFormSchema } from '../../schemas/admissions.schema';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface AllocateValues {
  studentId: number;
  batchId: number;
  startDate?: string;
  note?: string;
}

interface AllocateBatchDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultBatchId?: number | null;
}

export function AllocateBatchDrawer({
  open,
  onOpenChange,
  defaultBatchId,
}: AllocateBatchDrawerProps) {
  const createMut = useCreateEnrollment();
  const { data: batchesData } = useBatchAvailability({ onlyWithSeats: true }, open);
  const batches = React.useMemo(() => batchesData?.data ?? [], [batchesData?.data]);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AllocateValues>({
    resolver: zodResolver(allocateBatchFormSchema),
    defaultValues: {
      studentId: 1,
      batchId: defaultBatchId ?? 1,
      startDate: '',
      note: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    reset({
      studentId: 1,
      batchId: defaultBatchId ?? batches[0]?.batch_id ?? 1,
      startDate: '',
      note: '',
    });
  }, [open, defaultBatchId, batches, reset]);

  const onSubmit = async (v: AllocateValues) => {
    try {
      await createMut.mutateAsync({
        studentId: v.studentId,
        batchId: v.batchId,
        startDate: v.startDate || undefined,
        note: v.note || undefined,
      });
      notifySuccess('Student allocated', `Student #${v.studentId} added to batch #${v.batchId}`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to allocate student', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Allocate Student to Batch"
      description="Atomically checks seat capacity and prevents duplicate active enrollments."
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="allocate-batch-form" isLoading={createMut.isPending}>
            Allocate Seat
          </Button>
        </div>
      }
    >
      <form id="allocate-batch-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField id="ab-student" label="Student ID" required error={errors.studentId?.message}>
          <Input id="ab-student" type="number" min={1} {...register('studentId')} />
        </FormField>
        <FormField id="ab-batch" label="Target Batch" required error={errors.batchId?.message}>
          {batches.length > 0 ? (
            <Controller
              control={control}
              name="batchId"
              render={({ field }) => (
                <Select value={field.value ? String(field.value) : ''} onValueChange={field.onChange}>
                  <SelectTrigger id="ab-batch"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
              {batches.map((b) => (
                <SelectItem key={b.batch_id} value={String(b.batch_id)}>
                  #{b.batch_id} — {b.batch_name} ({b.available_seats} free)
                </SelectItem>
              ))}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <Input id="ab-batch" type="number" min={1} {...register('batchId')} />
          )}
        </FormField>
        <FormField id="ab-date" label="Start Date" error={errors.startDate?.message}>
          <Input id="ab-date" type="date" {...register('startDate')} />
        </FormField>
        <FormField id="ab-note" label="Note" error={errors.note?.message}>
          <Textarea id="ab-note" rows={2} {...register('note')} />
        </FormField>
      </form>
    </SideDrawer>
  );
}
