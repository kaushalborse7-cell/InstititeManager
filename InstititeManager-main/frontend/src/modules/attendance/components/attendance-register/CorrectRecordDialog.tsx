import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import type { ApiErrorResponse } from '@/types/common';
import { useCorrectRecord } from '../../hooks/useAttendance';
import { correctRecordFormSchema } from '../../schemas/attendance.schema';
import type { AttendanceMarkStatus, RegisterRecord } from '../../types/attendance.types';
import {
  localDateTimeToUtcIso,
  MARK_STATUS_OPTIONS,
  utcIsoToLocalDateTimeInput,
} from '../shared/attendanceFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './CorrectRecordDialog.module.css';

interface CorrectRecordDialogProps {
  record: RegisterRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CorrectRecordDialog({ record, open, onOpenChange }: CorrectRecordDialogProps) {
  const [newStatus, setNewStatus] = React.useState<AttendanceMarkStatus>('present');
  const [reason, setReason] = React.useState('');
  const [arrivalAtLocal, setArrivalAtLocal] = React.useState('');
  const [remarks, setRemarks] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);

  const correctMutation = useCorrectRecord();

  React.useEffect(() => {
    if (record && open) {
      setNewStatus(record.status as AttendanceMarkStatus);
      setReason('');
      setArrivalAtLocal(utcIsoToLocalDateTimeInput(record.arrival_at));
      setRemarks(record.remarks ?? '');
      setError(null);
      setFieldErrors({});
      setConfirmDiscard(false);
    }
  }, [record, open]);

  const isDirty = Boolean(
    record &&
      (reason.trim() ||
        newStatus !== record.status ||
        remarks !== (record.remarks ?? '') ||
        arrivalAtLocal !== utcIsoToLocalDateTimeInput(record.arrival_at)),
  );

  const requestClose = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !correctMutation.isPending) {
      setConfirmDiscard(true);
      return;
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!record) return;

    setError(null);
    setFieldErrors({});

    const parsed = correctRecordFormSchema.safeParse({
      newStatus,
      reason,
      arrivalAt: arrivalAtLocal || undefined,
      remarks: remarks || undefined,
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
      await correctMutation.mutateAsync({
        recordId: record.record_id,
        payload: {
          newStatus: parsed.data.newStatus,
          reason: parsed.data.reason,
          arrivalAt: arrivalAtLocal ? localDateTimeToUtcIso(arrivalAtLocal) : null,
          remarks: parsed.data.remarks?.trim() ? parsed.data.remarks.trim() : null,
        },
      });
      notifySuccess('Record corrected', `Record #${record.record_id} updated to ${parsed.data.newStatus}.`);
      onOpenChange(false);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Unable to correct attendance record.';
      setError(msg);
      notifyError('Correction rejected', msg);
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={requestClose}
        size="md"
        title="Correct Attendance Record"
        description="Corrections are audited on the backend and subject to the configured correction window for teachers."
        footer={
          <div className={styles.actions}>
            <Button
              type="button"
              variant="outline"
              onClick={() => requestClose(false)}
              disabled={correctMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="correct-record-form"
              isLoading={correctMutation.isPending}
              loadingText="Saving correction..."
            >
              Save Correction
            </Button>
          </div>
        }
      >
        <form id="correct-record-form" onSubmit={handleSubmit} className={styles.form} noValidate>
          {record && (
            <div className={styles.summary}>
              <strong>{record.student_name}</strong> ({record.admission_number}) · Record #
              {record.record_id} · Current status: <strong>{record.status}</strong> · Version{' '}
              {record.version}
            </div>
          )}

          {error && (
            <InlineAlert variant="danger" title="Correction rejected">
              {error}
            </InlineAlert>
          )}

          <FormField id="correct-status" label="New Status" required error={fieldErrors.newStatus}>
            <Select
              value={newStatus}
              onValueChange={(value) => setNewStatus(value as AttendanceMarkStatus)}
            >
              <SelectTrigger id="correct-status">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {MARK_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            id="correct-reason"
            label="Correction Reason"
            required
            helperText="Minimum 3 characters, maximum 500 characters."
            error={fieldErrors.reason}
          >
            <Textarea
              id="correct-reason"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this attendance record is being corrected..."
              hasError={Boolean(fieldErrors.reason)}
            />
          </FormField>

          <FormField
            id="correct-arrival"
            label="Arrival Time"
            helperText="Optional. Leave blank to clear arrival time."
            error={fieldErrors.arrivalAt}
          >
            <Input
              id="correct-arrival"
              type="datetime-local"
              value={arrivalAtLocal}
              onChange={(e) => setArrivalAtLocal(e.target.value)}
              hasError={Boolean(fieldErrors.arrivalAt)}
            />
          </FormField>

          <FormField id="correct-remarks" label="Remarks" error={fieldErrors.remarks}>
            <Input
              id="correct-remarks"
              maxLength={500}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional remarks"
              hasError={Boolean(fieldErrors.remarks)}
            />
          </FormField>
        </form>
      </SideDrawer>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard unsaved correction?"
        description="Your edits to this attendance record have not been saved."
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
