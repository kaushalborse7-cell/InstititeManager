import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useCreateRegistration } from '../../hooks/useAdmissions';
import { registrationFormSchema } from '../../schemas/admissions.schema';
import { toIsoFromLocalInput } from '../shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface RegValues {
  fullName: string;
  email?: string;
  phone?: string;
  school?: string;
  board?: string;
  admissionNumber?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianRelationship?: string;
  guardianWhatsappOptIn: boolean;
  guardianVerifiedAt?: string;
}

interface RegistrationFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RegistrationFormDrawer({ open, onOpenChange }: RegistrationFormDrawerProps) {
  const createMut = useCreateRegistration();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<RegValues>({
    resolver: zodResolver(registrationFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      school: '',
      board: '',
      admissionNumber: '',
      guardianName: '',
      guardianPhone: '',
      guardianRelationship: 'father',
      guardianWhatsappOptIn: false,
      guardianVerifiedAt: '',
    },
  });

  const optIn = watch('guardianWhatsappOptIn');

  React.useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const onSubmit = async (v: RegValues) => {
    try {
      const guardians =
        v.guardianName && v.guardianName.trim().length >= 2
          ? [
              {
                name: v.guardianName.trim(),
                phone: v.guardianPhone || null,
                relationship: v.guardianRelationship || 'parent',
                isPrimary: true,
                whatsappOptIn: v.guardianWhatsappOptIn,
                verifiedAt: v.guardianVerifiedAt ? toIsoFromLocalInput(v.guardianVerifiedAt) : null,
              },
            ]
          : undefined;
      const res = await createMut.mutateAsync({
        fullName: v.fullName,
        email: v.email || undefined,
        phone: v.phone || undefined,
        school: v.school || undefined,
        board: v.board || undefined,
        admissionNumber: v.admissionNumber || undefined,
        guardians,
      });
      notifySuccess('Student registered', `Created ${res.data.admission_number}`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to register student', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title="Register Student"
      description="Creates student record with pending login account and optional primary guardian."
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="registration-form" isLoading={createMut.isPending}>
            Register Student
          </Button>
        </div>
      }
    >
      <form id="registration-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField id="reg-name" label="Full Name" required error={errors.fullName?.message}>
          <Input id="reg-name" placeholder="Student full name" {...register('fullName')} />
        </FormField>
        <div className={styles.formRow}>
          <FormField id="reg-email" label="Email" error={errors.email?.message}>
            <Input id="reg-email" type="email" placeholder="Optional" {...register('email')} />
          </FormField>
          <FormField id="reg-phone" label="Phone" error={errors.phone?.message}>
            <Input id="reg-phone" placeholder="Optional" {...register('phone')} />
          </FormField>
        </div>
        <div className={styles.formRow}>
          <FormField id="reg-school" label="Previous School" error={errors.school?.message}>
            <Input id="reg-school" {...register('school')} />
          </FormField>
          <FormField id="reg-board" label="Board" error={errors.board?.message}>
            <Input id="reg-board" placeholder="CBSE, ICSE, State" {...register('board')} />
          </FormField>
        </div>
        <FormField id="reg-adm" label="Admission Number" error={errors.admissionNumber?.message}>
          <Input id="reg-adm" placeholder="Auto-generated (ADM-YYYY-XXXX)" {...register('admissionNumber')} />
        </FormField>

        <div className={styles.subSection}>
          <h4 className={styles.subHeading}>Primary Guardian (Optional)</h4>
          <div className={styles.formStack}>
            <div className={styles.formRow}>
              <FormField id="reg-gname" label="Guardian Name" error={errors.guardianName?.message}>
                <Input id="reg-gname" {...register('guardianName')} />
              </FormField>
              <FormField id="reg-grel" label="Relationship" error={errors.guardianRelationship?.message}>
                <Input id="reg-grel" placeholder="father / mother / guardian" {...register('guardianRelationship')} />
              </FormField>
            </div>
            <FormField id="reg-gphone" label="Guardian Phone" error={errors.guardianPhone?.message}>
              <Input id="reg-gphone" placeholder="10-digit mobile" {...register('guardianPhone')} />
            </FormField>
            <label className={styles.checkboxRow}>
              <input type="checkbox" {...register('guardianWhatsappOptIn')} />
              <span>WhatsApp notifications opt-in (requires phone &amp; verification timestamp)</span>
            </label>
            {optIn && (
              <FormField id="reg-gver" label="Verified At" required error={errors.guardianWhatsappOptIn?.message}>
                <Input id="reg-gver" type="datetime-local" {...register('guardianVerifiedAt')} />
              </FormField>
            )}
          </div>
        </div>
      </form>
    </SideDrawer>
  );
}
