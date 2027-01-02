import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useBatchAvailability, useCreateDemo } from '../../hooks/useAdmissions';
import { demoFormSchema } from '../../schemas/admissions.schema';
import { toIsoFromLocalInput } from '../shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface DemoFormValues {
  enquiryId: number;
  batchId: number;
  scheduledAt: string;
  status: 'scheduled' | 'attended';
  promoteEnquiryToDemo: boolean;
}

interface DemoFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultEnquiryId?: number | null;
}

export function DemoFormDrawer({ open, onOpenChange, defaultEnquiryId }: DemoFormDrawerProps) {
  const createMut = useCreateDemo();
  const { data: batchesData } = useBatchAvailability({}, open);
  const batches = React.useMemo(() => batchesData?.data ?? [], [batchesData?.data]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DemoFormValues>({
    resolver: zodResolver(demoFormSchema),
    defaultValues: {
      enquiryId: defaultEnquiryId ?? 1,
      batchId: 1,
      scheduledAt: '',
      status: 'scheduled',
      promoteEnquiryToDemo: true,
    },
  });

  React.useEffect(() => {
    if (!open) return;
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
    reset({
      enquiryId: defaultEnquiryId ?? 1,
      batchId: batches[0]?.batch_id ?? 1,
      scheduledAt: tomorrow,
      status: 'scheduled',
      promoteEnquiryToDemo: true,
    });
  }, [open, defaultEnquiryId, batches, reset]);

  const onSubmit = async (values: DemoFormValues) => {
    try {
      await createMut.mutateAsync({
        enquiryId: values.enquiryId,
        batchId: values.batchId,
        scheduledAt: toIsoFromLocalInput(values.scheduledAt),
        status: values.status,
        promoteEnquiryToDemo: values.promoteEnquiryToDemo,
      });
      notifySuccess('Demo lecture booked', `Enquiry #${values.enquiryId} scheduled in batch #${values.batchId}`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to book demo lecture', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Book Demo Lecture"
      description="Schedule a trial lecture for an active enquiry."
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="demo-form" isLoading={createMut.isPending}>
            Book Demo
          </Button>
        </div>
      }
    >
      <form id="demo-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField id="dm-enq" label="Enquiry ID" required error={errors.enquiryId?.message}>
          <Input id="dm-enq" type="number" min={1} {...register('enquiryId')} />
        </FormField>
        <FormField id="dm-batch" label="Batch" required error={errors.batchId?.message}>
          {batches.length > 0 ? (
            <select id="dm-batch" className={styles.nativeSelect} {...register('batchId')}>
              {batches.map((b) => (
                <option key={b.batch_id} value={b.batch_id}>
                  #{b.batch_id} — {b.batch_name} ({b.course_name}, {b.available_seats} free)
                </option>
              ))}
            </select>
          ) : (
            <Input id="dm-batch" type="number" min={1} {...register('batchId')} />
          )}
        </FormField>
        <FormField id="dm-at" label="Scheduled Date & Time" required error={errors.scheduledAt?.message}>
          <Input id="dm-at" type="datetime-local" {...register('scheduledAt')} />
        </FormField>
        <FormField id="dm-status" label="Initial Status" error={errors.status?.message}>
          <select id="dm-status" className={styles.nativeSelect} {...register('status')}>
            <option value="scheduled">Scheduled</option>
            <option value="attended">Attended</option>
          </select>
        </FormField>
        <label className={styles.checkboxRow}>
          <input type="checkbox" {...register('promoteEnquiryToDemo')} />
          <span>Automatically move enquiry status to &ldquo;Demo&rdquo;</span>
        </label>
      </form>
    </SideDrawer>
  );
}
