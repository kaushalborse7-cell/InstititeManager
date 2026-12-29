import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import type { ApiErrorResponse } from '@/types/common';
import { useRecordLateEntry } from '../../hooks/useAttendance';
import { lateEntryFormSchema } from '../../schemas/attendance.schema';
import type { LateEntryResponse } from '../../types/attendance.types';
import { localDateTimeToUtcIso } from '../shared/attendanceFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './LateEntryDialog.module.css';

interface LateEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultRecordId?: number;
  studentLabel?: string;
  onRecorded?: (result: LateEntryResponse) => void;
}

export function LateEntryDialog({
  open,
  onOpenChange,
  defaultRecordId,
  studentLabel,
  onRecorded,
}: LateEntryDialogProps) {
  const [recordId, setRecordId] = React.useState('');
  const [arrivalAtLocal, setArrivalAtLocal] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);

  const lateEntryMutation = useRecordLateEntry();

  React.useEffect(() => {
    if (open) {
      setRecordId(defaultRecordId !== undefined ? String(defaultRecordId) : '');
      setArrivalAtLocal('');
      setReason('');
      setError(null);
      setFieldErrors({});
      setConfirmDiscard(false);
    }
  }, [open, defaultRecordId]);

  const isDirty = Boolean(arrivalAtLocal.trim() || reason.trim());

  const requestClose = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !lateEntryMutation.isPending) {
      setConfirmDiscard(true);
      return;
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = lateEntryFormSchema.safeParse({
      recordId: recordId.trim(),
      arrivalAt: arrivalAtLocal.trim(),
      reason,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    try {
      const res = await lateEntryMutation.mutateAsync({
        recordId: parsed.data.recordId,
        payload: {
          arrivalAt: localDateTimeToUtcIso(parsed.data.arrivalAt),
          reason: parsed.data.reason,
        },
      });
      const evalInfo = res.data.evaluation;
      notifySuccess(
        'Late entry recorded',
        `${evalInfo.minutesLate} min late (grace: ${evalInfo.gracePeriodMinutes} min — ${
          evalInfo.withinGracePeriod ? 'within grace period' : 'exceeds grace period'
        }).`,
      );
      onRecorded?.(res.data);
      onOpenChange(false);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Unable to record late entry.';
      setError(msg);
      notifyError('Could not record late entry', msg);
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={requestClose}
        size="md"
        title="Record Late Entry"
        description="Updates the attendance record status to late and returns the backend grace-period evaluation."
        footer={
          <div className={styles.actions}>
            <Button
              type="button"
              variant="outline"
              onClick={() => requestClose(false)}
              disabled={lateEntryMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="late-entry-form"
              isLoading={lateEntryMutation.isPending}
              loadingText="Recording..."
            >
              Record Late Entry
            </Button>
          </div>
        }
      >
        <form id="late-entry-form" onSubmit={handleSubmit} className={styles.form} noValidate>
          {studentLabel && (
            <div className={styles.summary}>
              <strong>{studentLabel}</strong>
            </div>
          )}

          {error && (
            <InlineAlert variant="danger" title="Could not record late entry">
              {error}
            </InlineAlert>
          )}

          <FormField
            id="late-entry-record-id"
            label="Attendance Record ID"
            required
            error={fieldErrors.recordId}
          >
            <Input
              id="late-entry-record-id"
              type="number"
              min={1}
              step={1}
              value={recordId}
              onChange={(e) => setRecordId(e.target.value)}
              disabled={defaultRecordId !== undefined}
              hasError={Boolean(fieldErrors.recordId)}
            />
          </FormField>

          <FormField
            id="late-entry-arrival"
            label="Arrival Date & Time"
            required
            helperText="Converted to UTC ISO-8601 when sent to the backend."
            error={fieldErrors.arrivalAt}
          >
            <Input
              id="late-entry-arrival"
              type="datetime-local"
              value={arrivalAtLocal}
              onChange={(e) => setArrivalAtLocal(e.target.value)}
              hasError={Boolean(fieldErrors.arrivalAt)}
            />
          </FormField>

          <FormField
            id="late-entry-reason"
            label="Reason"
            required
            helperText="Minimum 2 characters, maximum 500 characters."
            error={fieldErrors.reason}
          >
            <Textarea
              id="late-entry-reason"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for late arrival..."
              hasError={Boolean(fieldErrors.reason)}
            />
          </FormField>
        </form>
      </SideDrawer>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard late entry?"
        description="You have entered late arrival details that have not been saved."
        confirmLabel="Discard"
        destructive
        onConfirm={() => {
          setConfirmDiscard(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
