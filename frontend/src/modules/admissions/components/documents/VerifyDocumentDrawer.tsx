import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { useVerifyDocument } from '../../hooks/useAdmissions';
import { verifyDocumentFormSchema } from '../../schemas/admissions.schema';
import type { StudentDocument } from '../../types/admissions.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface VerifyValues {
  status: 'verified' | 'rejected';
  reason?: string;
}

interface VerifyDocumentDrawerProps {
  document: StudentDocument | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VerifyDocumentDrawer({
  document: doc,
  open,
  onOpenChange,
}: VerifyDocumentDrawerProps) {
  const verifyMut = useVerifyDocument();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VerifyValues>({
    resolver: zodResolver(verifyDocumentFormSchema),
    defaultValues: { status: 'verified', reason: '' },
  });

  React.useEffect(() => {
    if (open) reset({ status: 'verified', reason: '' });
  }, [open, reset]);

  const onSubmit = async (v: VerifyValues) => {
    if (!doc) return;
    try {
      await verifyMut.mutateAsync({
        documentId: doc.id,
        payload: { status: v.status, reason: v.reason || undefined },
      });
      notifySuccess('Document verification saved', `Document #${doc.id} marked ${v.status}.`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to verify document', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={doc ? `Verify Document #${doc.id}` : 'Verify Document'}
      description={doc ? `${doc.document_type} (${doc.object_key})` : undefined}
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="verify-doc-form" isLoading={verifyMut.isPending}>
            Save Decision
          </Button>
        </div>
      }
    >
      <form id="verify-doc-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField id="vd-status" label="Verification Status" required error={errors.status?.message}>
          <select id="vd-status" className={styles.nativeSelect} {...register('status')}>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </FormField>
        <FormField id="vd-reason" label="Audit Reason / Remarks" error={errors.reason?.message}>
          <Textarea id="vd-reason" rows={3} placeholder="Optional verification note..." {...register('reason')} />
        </FormField>
      </form>
    </SideDrawer>
  );
}
