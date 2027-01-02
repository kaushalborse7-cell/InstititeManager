import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAddGuardian } from '../../hooks/useAdmissions';
import { guardianFormSchema } from '../../schemas/admissions.schema';
import { toIsoFromLocalInput } from '../shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface GuardianValues {
  name: string;
  email?: string;
  phone?: string;
  relationship: string;
  isPrimary: boolean;
  whatsappOptIn: boolean;
  verifiedAt?: string;
}

interface GuardianFormDrawerProps {
  studentId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GuardianFormDrawer({ studentId, open, onOpenChange }: GuardianFormDrawerProps) {
  const addMut = useAddGuardian();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<GuardianValues>({
    resolver: zodResolver(guardianFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      relationship: 'parent',
      isPrimary: false,
      whatsappOptIn: false,
      verifiedAt: '',
    },
  });

  const optIn = watch('whatsappOptIn');

  React.useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const onSubmit = async (v: GuardianValues) => {
    if (!studentId) return;
    try {
      await addMut.mutateAsync({
        studentId,
        payload: {
          name: v.name,
          email: v.email || null,
          phone: v.phone || null,
          relationship: v.relationship,
          isPrimary: v.isPrimary,
          whatsappOptIn: v.whatsappOptIn,
          verifiedAt: v.verifiedAt ? toIsoFromLocalInput(v.verifiedAt) : null,
        },
      });
      notifySuccess('Guardian added', `Linked guardian to student #${studentId}`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to add guardian', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={`Add Guardian${studentId ? ` — Student #${studentId}` : ''}`}
      description="Maintain parent/guardian contacts. Only one guardian may be primary."
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="guardian-form" isLoading={addMut.isPending}>
            Save Guardian
          </Button>
        </div>
      }
    >
      <form id="guardian-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField id="g-name" label="Guardian Name" required error={errors.name?.message}>
          <Input id="g-name" {...register('name')} />
        </FormField>
        <div className={styles.formRow}>
          <FormField id="g-rel" label="Relationship" required error={errors.relationship?.message}>
            <Input id="g-rel" placeholder="father / mother" {...register('relationship')} />
          </FormField>
          <FormField id="g-phone" label="Phone" error={errors.phone?.message}>
            <Input id="g-phone" {...register('phone')} />
          </FormField>
        </div>
        <FormField id="g-email" label="Email" error={errors.email?.message}>
          <Input id="g-email" type="email" {...register('email')} />
        </FormField>
        <label className={styles.checkboxRow}>
          <input type="checkbox" {...register('isPrimary')} />
          <span>Set as primary contact (replaces previous primary)</span>
        </label>
        <label className={styles.checkboxRow}>
          <input type="checkbox" {...register('whatsappOptIn')} />
          <span>WhatsApp opt-in</span>
        </label>
        {optIn && (
          <FormField id="g-ver" label="Verified At" required error={errors.whatsappOptIn?.message}>
            <Input id="g-ver" type="datetime-local" {...register('verifiedAt')} />
          </FormField>
        )}
      </form>
    </SideDrawer>
  );
}
