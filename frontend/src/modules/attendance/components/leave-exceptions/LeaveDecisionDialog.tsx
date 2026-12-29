import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import type { ApiErrorResponse } from '@/types/common';
import { useDecideLeave } from '../../hooks/useAttendance';
import { decideLeaveFormSchema } from '../../schemas/attendance.schema';
import type { LeaveDecision, LeaveRequest } from '../../types/attendance.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './LeaveDecisionDialog.module.css';

interface LeaveDecisionDialogProps {
  leave: LeaveRequest | null;
  decision: LeaveDecision;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function LeaveDecisionDialog({
  leave,
  decision,
  open,
  onOpenChange,
}: LeaveDecisionDialogProps) {
  const [decisionNote, setDecisionNote] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<string | undefined>(undefined);

  const decideMutation = useDecideLeave();

  React.useEffect(() => {
    if (open) {
      setDecisionNote('');
      setError(null);
      setFieldError(undefined);
    }
  }, [open, leave, decision]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!leave) return;
    setError(null);
    setFieldError(undefined);

    const parsed = decideLeaveFormSchema.safeParse({
      decision,
      decisionNote: decisionNote.trim() || undefined,
    });

    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }

    try {
      await decideMutation.mutateAsync({
        leaveId: leave.id,
        payload: parsed.data,
      });
      notifySuccess(
        decision === 'approved' ? 'Leave approved' : 'Leave rejected',
        `Leave request #${leave.id} has been ${decision}.`,
      );
      onOpenChange(false);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Unable to process leave decision.';
      setError(msg);
      notifyError('Decision failed', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={decision === 'approved' ? 'Approve Leave Request' : 'Reject Leave Request'}
      description="This decision is logged in the backend audit log."
      footer={
        <div className={styles.actions}>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={decideMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="leave-decision-form"
            variant={decision === 'rejected' ? 'destructive' : 'primary'}
            isLoading={decideMutation.isPending}
            loadingText={decision === 'approved' ? 'Approving...' : 'Rejecting...'}
          >
            {decision === 'approved' ? 'Confirm Approval' : 'Confirm Rejection'}
          </Button>
        </div>
      }
    >
      <form id="leave-decision-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {leave && (
          <div className={styles.summary}>
            <strong>{leave.student_name}</strong> ({leave.admission_number}) · {leave.batch_name}
            <br />
            Dates: {leave.from_date} to {leave.to_date} · Reason: {leave.reason}
          </div>
        )}

        {error && (
          <InlineAlert variant="danger" title="Decision failed">
            {error}
          </InlineAlert>
        )}

        <FormField
          id="leave-decision-note"
          label="Decision Note (Optional)"
          helperText="Recorded in backend audit_logs; student_leave_requests does not yet return decision_note (pending migration 019)."
          error={fieldError}
        >
          <Textarea
            id="leave-decision-note"
            maxLength={500}
            value={decisionNote}
            onChange={(e) => setDecisionNote(e.target.value)}
            placeholder="Optional note for this decision..."
            hasError={Boolean(fieldError)}
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
