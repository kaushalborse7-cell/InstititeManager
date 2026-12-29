import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ApiErrorResponse } from '@/types/common';
import { cn } from '@/utils/cn';
import { useCreateSession } from '../../hooks/useAttendance';
import { createSessionSchema } from '../../schemas/attendance.schema';
import type { AttendanceSession, SessionType } from '../../types/attendance.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './CreateSessionDialog.module.css';

interface CreateSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (session: AttendanceSession) => void;
}

export function CreateSessionDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateSessionDialogProps) {
  const [mode, setMode] = React.useState<SessionType>('daily');
  const [lectureId, setLectureId] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [attendanceDate, setAttendanceDate] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);

  const createMutation = useCreateSession();
  const isDirty = Boolean(lectureId.trim() || batchId.trim() || attendanceDate.trim());

  React.useEffect(() => {
    if (!open) {
      setFormError(null);
      setFieldErrors({});
      setLectureId('');
      setBatchId('');
      setAttendanceDate('');
      setConfirmDiscard(false);
    }
  }, [open]);

  const requestClose = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !createMutation.isPending) {
      setConfirmDiscard(true);
      return;
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const rawPayload =
      mode === 'lecture'
        ? { lectureId: lectureId.trim() ? Number(lectureId) : undefined }
        : {
            batchId: batchId.trim() ? Number(batchId) : undefined,
            attendanceDate: attendanceDate.trim() || undefined,
          };

    const parsed = createSessionSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      if (nextErrors.form) {
        setFormError(nextErrors.form);
        notifyError('Invalid session details', nextErrors.form);
      }
      return;
    }

    try {
      const result = await createMutation.mutateAsync(parsed.data);
      notifySuccess('Attendance session created', `Session #${result.data.id} is ready in draft mode.`);
      onOpenChange(false);
      onCreated(result.data);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Unable to create attendance session.';
      setFormError(msg);
      notifyError('Could not create session', msg);
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={requestClose}
        size="md"
        title="Create Attendance Session"
        description="Start a lecture attendance session using a Lecture ID, or a standalone daily register using Batch ID and Date."
        footer={
          <div className={styles.actions}>
            <Button
              type="button"
              variant="outline"
              onClick={() => requestClose(false)}
              disabled={createMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-session-form"
              isLoading={createMutation.isPending}
              loadingText="Creating..."
            >
              Create Session
            </Button>
          </div>
        }
      >
        <form id="create-session-form" onSubmit={handleSubmit} className={styles.formGrid} noValidate>
          <div className={styles.modeToggle} role="group" aria-label="Session type">
            <button
              type="button"
              className={cn(styles.modeButton, mode === 'daily' && styles.modeButtonActive)}
              onClick={() => {
                setMode('daily');
                setFormError(null);
                setFieldErrors({});
              }}
            >
              Daily Register
            </button>
            <button
              type="button"
              className={cn(styles.modeButton, mode === 'lecture' && styles.modeButtonActive)}
              onClick={() => {
                setMode('lecture');
                setFormError(null);
                setFieldErrors({});
              }}
            >
              Lecture Session
            </button>
          </div>

          {formError && (
            <InlineAlert variant="danger" title="Could not create session">
              {formError}
            </InlineAlert>
          )}

          {mode === 'lecture' ? (
            <FormField
              id="create-session-lecture-id"
              label="Lecture ID"
              required
              helperText="Enter the scheduled lecture ID from Timetable."
              error={fieldErrors.lectureId}
            >
              <Input
                id="create-session-lecture-id"
                type="number"
                min={1}
                step={1}
                placeholder="e.g. 12"
                value={lectureId}
                onChange={(e) => setLectureId(e.target.value)}
                hasError={Boolean(fieldErrors.lectureId)}
              />
            </FormField>
          ) : (
            <div className={cn(styles.formGrid, styles.twoCol)}>
              <FormField
                id="create-session-batch-id"
                label="Batch ID"
                required
                helperText="Enter an active batch ID."
                error={fieldErrors.batchId}
              >
                <Input
                  id="create-session-batch-id"
                  type="number"
                  min={1}
                  step={1}
                  placeholder="e.g. 1"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  hasError={Boolean(fieldErrors.batchId)}
                />
              </FormField>

              <FormField
                id="create-session-date"
                label="Attendance Date"
                required
                helperText="Format: YYYY-MM-DD"
                error={fieldErrors.attendanceDate}
              >
                <Input
                  id="create-session-date"
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  hasError={Boolean(fieldErrors.attendanceDate)}
                />
              </FormField>
            </div>
          )}
        </form>
      </SideDrawer>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard unsaved session details?"
        description="You have entered session information that has not been saved yet."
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
