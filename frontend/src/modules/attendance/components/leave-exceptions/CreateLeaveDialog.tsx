import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import type { ApiErrorResponse } from '@/types/common';
import { useCreateLeave } from '../../hooks/useAttendance';
import { createLeaveFormSchema } from '../../schemas/attendance.schema';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './CreateLeaveDialog.module.css';

interface CreateLeaveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isStudent: boolean;
}

export function CreateLeaveDialog({ open, onOpenChange, isStudent }: CreateLeaveDialogProps) {
  const [enrollmentId, setEnrollmentId] = React.useState('');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [documentKey, setDocumentKey] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);

  const createLeaveMutation = useCreateLeave();
  const isDirty = Boolean(
    enrollmentId.trim() || fromDate.trim() || toDate.trim() || reason.trim() || documentKey.trim(),
  );

  React.useEffect(() => {
    if (!open) {
      setEnrollmentId('');
      setFromDate('');
      setToDate('');
      setReason('');
      setDocumentKey('');
      setError(null);
      setFieldErrors({});
      setConfirmDiscard(false);
    }
  }, [open]);

  const requestClose = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !createLeaveMutation.isPending) {
      setConfirmDiscard(true);
      return;
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (!isStudent && !enrollmentId.trim()) {
      setFieldErrors({ enrollmentId: 'Enrollment ID is required for staff submissions.' });
      return;
    }

    const parsed = createLeaveFormSchema.safeParse({
      enrollmentId: enrollmentId.trim() || undefined,
      fromDate: fromDate.trim(),
      toDate: toDate.trim(),
      reason,
      documentKey: documentKey.trim() || undefined,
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
      await createLeaveMutation.mutateAsync({
        enrollmentId: parsed.data.enrollmentId ? Number(parsed.data.enrollmentId) : undefined,
        fromDate: parsed.data.fromDate,
        toDate: parsed.data.toDate,
        reason: parsed.data.reason,
        documentKey: parsed.data.documentKey || undefined,
      });
      notifySuccess('Leave request submitted', 'The request is now pending review.');
      onOpenChange(false);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Unable to submit leave request.';
      setError(msg);
      notifyError('Leave request failed', msg);
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={requestClose}
        size="md"
        title="Submit Leave Request"
        description="Create a student leave request for backend review and approval."
        footer={
          <div className={styles.actions}>
            <Button
              type="button"
              variant="outline"
              onClick={() => requestClose(false)}
              disabled={createLeaveMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-leave-form"
              isLoading={createLeaveMutation.isPending}
              loadingText="Submitting..."
            >
              Submit Request
            </Button>
          </div>
        }
      >
        <form id="create-leave-form" onSubmit={handleSubmit} className={styles.form} noValidate>
          {error && (
            <InlineAlert variant="danger" title="Leave request failed">
              {error}
            </InlineAlert>
          )}

          <FormField
            id="leave-enrollment-id"
            label="Enrollment ID"
            required={!isStudent}
            helperText={
              isStudent
                ? 'Optional. Leave blank to use your primary active enrollment.'
                : 'Required active student enrollment ID.'
            }
            error={fieldErrors.enrollmentId}
          >
            <Input
              id="leave-enrollment-id"
              type="number"
              min={1}
              step={1}
              placeholder="e.g. 1"
              value={enrollmentId}
              onChange={(e) => setEnrollmentId(e.target.value)}
              hasError={Boolean(fieldErrors.enrollmentId)}
            />
          </FormField>

          <div className={styles.twoCol}>
            <FormField id="leave-from-date" label="From Date" required error={fieldErrors.fromDate}>
              <Input
                id="leave-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                hasError={Boolean(fieldErrors.fromDate)}
              />
            </FormField>

            <FormField id="leave-to-date" label="To Date" required error={fieldErrors.toDate}>
              <Input
                id="leave-to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                hasError={Boolean(fieldErrors.toDate)}
              />
            </FormField>
          </div>

          <FormField
            id="leave-reason"
            label="Reason"
            required
            helperText="Minimum 3 characters, maximum 1000 characters."
            error={fieldErrors.reason}
          >
            <Textarea
              id="leave-reason"
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide the reason for leave..."
              hasError={Boolean(fieldErrors.reason)}
            />
          </FormField>

          <FormField
            id="leave-document-key"
            label="Document Key (Optional)"
            helperText="Accepted by backend schema; current repository code does not yet persist document_key (pending migration 019)."
            error={fieldErrors.documentKey}
          >
            <Input
              id="leave-document-key"
              type="text"
              maxLength={255}
              value={documentKey}
              onChange={(e) => setDocumentKey(e.target.value)}
              placeholder="Optional supporting document key"
              hasError={Boolean(fieldErrors.documentKey)}
            />
          </FormField>
        </form>
      </SideDrawer>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard leave request?"
        description="You have entered leave request details that have not been submitted."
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
