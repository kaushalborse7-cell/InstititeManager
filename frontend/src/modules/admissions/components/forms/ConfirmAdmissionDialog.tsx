import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useCancelAdmission, useConfirmAdmission } from '../../hooks/useAdmissions';
import {
  cancelAdmissionFormSchema,
  confirmAdmissionFormSchema,
} from '../../schemas/admissions.schema';
import type { AdmissionFormDetail } from '../../types/admissions.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface ConfirmValues {
  decision: 'approved' | 'rejected';
  reason?: string;
  activateLogin: boolean;
  requireDocuments: boolean;
  feePlanId?: number;
}

interface CancelValues {
  reason: string;
}

interface ConfirmAdmissionDialogProps {
  admission: AdmissionFormDetail | null;
  action: 'confirm' | 'cancel' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ConfirmAdmissionDialog({
  admission,
  action,
  open,
  onOpenChange,
}: ConfirmAdmissionDialogProps) {
  const confirmMut = useConfirmAdmission();
  const cancelMut = useCancelAdmission();

  const confirmForm = useForm<ConfirmValues>({
    resolver: zodResolver(confirmAdmissionFormSchema),
    defaultValues: {
      decision: 'approved',
      reason: '',
      activateLogin: true,
      requireDocuments: false,
      feePlanId: undefined,
    },
  });

  const cancelForm = useForm<CancelValues>({
    resolver: zodResolver(cancelAdmissionFormSchema),
    defaultValues: { reason: '' },
  });

  const decision = confirmForm.watch('decision');

  React.useEffect(() => {
    if (!open) return;
    confirmForm.reset({
      decision: 'approved',
      reason: '',
      activateLogin: true,
      requireDocuments: false,
      feePlanId: undefined,
    });
    cancelForm.reset({ reason: '' });
  }, [open, action, confirmForm, cancelForm]);

  const onConfirmSubmit = async (v: ConfirmValues) => {
    if (!admission) return;
    try {
      await confirmMut.mutateAsync({
        admissionId: admission.id,
        payload: {
          decision: v.decision,
          reason: v.reason || undefined,
          activateLogin: v.activateLogin,
          requireDocuments: v.requireDocuments,
          feePlanId: v.decision === 'approved' ? v.feePlanId : undefined,
        },
      });
      notifySuccess(
        v.decision === 'approved' ? 'Admission confirmed' : 'Admission rejected',
        `Admission #${admission.id} is now ${v.decision}.`,
      );
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to process admission decision', err);
    }
  };

  const onCancelSubmit = async (v: CancelValues) => {
    if (!admission) return;
    try {
      await cancelMut.mutateAsync({
        admissionId: admission.id,
        payload: { reason: v.reason },
      });
      notifySuccess(
        'Admission cancelled',
        `Admission #${admission.id} cancelled and enrollment withdrawn.`,
      );
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to cancel admission', err);
    }
  };

  const isCancel = action === 'cancel';
  const busy = confirmMut.isPending || cancelMut.isPending;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={
        isCancel
          ? `Cancel Admission #${admission?.id ?? ''}`
          : `Confirm / Reject Admission #${admission?.id ?? ''}`
      }
      description={
        isCancel
          ? 'Cancelling withdraws the active enrollment and deactivates login if no other active enrollment remains. History is preserved.'
          : 'Approving activates student status/login, converts linked enquiry, and optionally associates a fee plan.'
      }
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            type="submit"
            form={isCancel ? 'adm-cancel-form' : 'adm-confirm-form'}
            variant={isCancel || decision === 'rejected' ? 'destructive' : 'primary'}
            isLoading={busy}
          >
            {isCancel
              ? 'Cancel Admission'
              : decision === 'approved'
                ? 'Confirm Admission'
                : 'Reject Admission'}
          </Button>
        </div>
      }
    >
      {isCancel ? (
        <form
          id="adm-cancel-form"
          onSubmit={cancelForm.handleSubmit(onCancelSubmit)}
          className={styles.formStack}
        >
          <FormField
            id="ac-reason"
            label="Cancellation Reason"
            required
            error={cancelForm.formState.errors.reason?.message}
          >
            <Textarea
              id="ac-reason"
              rows={3}
              placeholder="Explain why this admission is being cancelled..."
              {...cancelForm.register('reason')}
            />
          </FormField>
        </form>
      ) : (
        <form
          id="adm-confirm-form"
          onSubmit={confirmForm.handleSubmit(onConfirmSubmit)}
          className={styles.formStack}
        >
          <FormField
            id="cf-decision"
            label="Decision"
            required
            error={confirmForm.formState.errors.decision?.message}
          >
            <select
              id="cf-decision"
              className={styles.nativeSelect}
              {...confirmForm.register('decision')}
            >
              <option value="approved">Approve &amp; Confirm</option>
              <option value="rejected">Reject (Withdraw Enrollment)</option>
            </select>
          </FormField>

          {decision === 'approved' && (
            <>
              <FormField
                id="cf-feeplan"
                label="Fee Plan Template ID (Optional)"
                helperText="Must match batch course and academic year"
                error={confirmForm.formState.errors.feePlanId?.message}
              >
                <Input id="cf-feeplan" type="number" min={1} {...confirmForm.register('feePlanId')} />
              </FormField>
              <label className={styles.checkboxRow}>
                <input type="checkbox" {...confirmForm.register('activateLogin')} />
                <span>Activate student login account</span>
              </label>
              <label className={styles.checkboxRow}>
                <input type="checkbox" {...confirmForm.register('requireDocuments')} />
                <span>Require at least one document before confirming</span>
              </label>
            </>
          )}

          <FormField
            id="cf-reason"
            label="Remarks / Audit Reason"
            error={confirmForm.formState.errors.reason?.message}
          >
            <Textarea
              id="cf-reason"
              rows={3}
              placeholder="Optional decision remarks..."
              {...confirmForm.register('reason')}
            />
          </FormField>
        </form>
      )}
    </SideDrawer>
  );
}
