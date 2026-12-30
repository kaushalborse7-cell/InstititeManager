import * as React from 'react';
import { InlineAlert } from '@/components/feedback/Alerts';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useScheduleExamSubject, useUpdateExamSubject } from '../../hooks/useExaminations';
import { scheduleSubjectFormSchema } from '../../schemas/examinations.schema';
import type { ExamSubject } from '../../types/examinations.types';
import {
  getApiErrorMessage,
  localDateTimeToUtcIso,
  utcIsoToLocalDateTimeInput,
} from '../shared/examFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './ScheduleSubjectDrawer.module.css';

interface ScheduleSubjectDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examId: number;
  editing: ExamSubject | null;
  apiConfigured: boolean;
}

export function ScheduleSubjectDrawer({
  open,
  onOpenChange,
  examId,
  editing,
  apiConfigured,
}: ScheduleSubjectDrawerProps) {
  const isEdit = Boolean(editing);
  const scheduleMutation = useScheduleExamSubject();
  const updateMutation = useUpdateExamSubject();
  const isPending = scheduleMutation.isPending || updateMutation.isPending;

  const [batchSubjectId, setBatchSubjectId] = React.useState('');
  const [maxMarks, setMaxMarks] = React.useState('100');
  const [passMarks, setPassMarks] = React.useState('35');
  const [startsAt, setStartsAt] = React.useState('');
  const [durationMinutes, setDurationMinutes] = React.useState('60');
  const [roomId, setRoomId] = React.useState('');
  const [weightage, setWeightage] = React.useState('1');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [overlapWarnings, setOverlapWarnings] = React.useState<unknown[]>([]);

  React.useEffect(() => {
    if (!open) return;
    setOverlapWarnings([]);
    setErrors({});
    if (editing) {
      setBatchSubjectId(String(editing.batch_subject_id));
      setMaxMarks(String(editing.max_marks));
      setPassMarks(String(editing.pass_marks));
      setStartsAt(utcIsoToLocalDateTimeInput(editing.starts_at));
      setDurationMinutes(String(editing.duration_minutes));
      setRoomId(editing.room_id ? String(editing.room_id) : '');
      setWeightage(String(editing.weightage));
    } else {
      setBatchSubjectId('');
      setMaxMarks('100');
      setPassMarks('35');
      setStartsAt('');
      setDurationMinutes('60');
      setRoomId('');
      setWeightage('1');
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = scheduleSubjectFormSchema.safeParse({
      batchSubjectId,
      maxMarks,
      passMarks,
      startsAt,
      durationMinutes,
      roomId: roomId || undefined,
      weightage,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const startsAtIso = localDateTimeToUtcIso(parsed.data.startsAt);
    const parsedRoomId = parsed.data.roomId ? Number(parsed.data.roomId) : undefined;

    try {
      const result = editing
        ? await updateMutation.mutateAsync({
            examId,
            examSubjectId: editing.id,
            payload: {
              maxMarks: parsed.data.maxMarks,
              passMarks: parsed.data.passMarks,
              startsAt: startsAtIso,
              durationMinutes: parsed.data.durationMinutes,
              roomId: parsedRoomId ?? null,
              weightage: parsed.data.weightage,
            },
          })
        : await scheduleMutation.mutateAsync({
            examId,
            payload: {
              batchSubjectId: parsed.data.batchSubjectId,
              maxMarks: parsed.data.maxMarks,
              passMarks: parsed.data.passMarks,
              startsAt: startsAtIso,
              durationMinutes: parsed.data.durationMinutes,
              roomId: parsedRoomId,
              weightage: parsed.data.weightage,
            },
          });

      const warnings = result.data.overlapWarnings ?? [];
      if (warnings.length > 0) {
        setOverlapWarnings(warnings);
        notifySuccess(
          editing ? 'Subject updated with warnings' : 'Subject scheduled with warnings',
          `Backend reported ${warnings.length} schedule overlap warning(s).`,
        );
      } else {
        notifySuccess(
          editing ? 'Exam subject updated' : 'Exam subject scheduled',
          `${result.data.subject.subject_name} saved successfully.`,
        );
        onOpenChange(false);
      }
    } catch (err) {
      notifyError(
        editing ? 'Failed to update exam subject' : 'Failed to schedule exam subject',
        getApiErrorMessage(err, 'Please verify the schedule details and try again.'),
      );
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEdit ? 'Edit Scheduled Subject' : 'Schedule Exam Subject'}
      description="Configure marks limits, schedule time, duration, room, and weightage."
      footer={
        <div className={styles.footer}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            {overlapWarnings.length > 0 ? 'Close' : 'Cancel'}
          </Button>
          <Button type="submit" form="schedule-subject-form" isLoading={isPending} disabled={!apiConfigured}>
            {isEdit ? 'Save Changes' : 'Schedule Subject'}
          </Button>
        </div>
      }
    >
      <form
        id="schedule-subject-form"
        className={styles.form}
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
      >
        {overlapWarnings.length > 0 && (
          <InlineAlert variant="warning" title="Schedule overlap warning(s) detected">
            <ul className={styles.warningList}>
              {overlapWarnings.map((w, idx) => (
                <li key={idx}>
                  {typeof w === 'string'
                    ? w
                    : typeof w === 'object' && w !== null && 'message' in w
                      ? String((w as { message: unknown }).message)
                      : JSON.stringify(w)}
                </li>
              ))}
            </ul>
          </InlineAlert>
        )}

        <FormField
          label="Batch Subject ID"
          id="subj-batch-subject-id"
          required
          error={errors.batchSubjectId}
          helperText={
            isEdit
              ? `${editing?.subject_name} (${editing?.subject_code})`
              : 'Enter the numeric batch-subject mapping ID.'
          }
        >
          <Input
            id="subj-batch-subject-id"
            type="number"
            min={1}
            step={1}
            disabled={isEdit}
            value={batchSubjectId}
            onChange={(e) => setBatchSubjectId(e.target.value)}
            placeholder="e.g. 1"
          />
        </FormField>

        <div className={styles.gridTwo}>
          <FormField label="Max Marks" id="subj-max-marks" required error={errors.maxMarks}>
            <Input
              id="subj-max-marks"
              type="number"
              min={1}
              max={1000}
              value={maxMarks}
              onChange={(e) => setMaxMarks(e.target.value)}
            />
          </FormField>

          <FormField label="Pass Marks" id="subj-pass-marks" required error={errors.passMarks}>
            <Input
              id="subj-pass-marks"
              type="number"
              min={0}
              max={1000}
              value={passMarks}
              onChange={(e) => setPassMarks(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Start Date & Time" id="subj-starts-at" required error={errors.startsAt}>
          <Input
            id="subj-starts-at"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </FormField>

        <div className={styles.gridThree}>
          <FormField
            label="Duration (min)"
            id="subj-duration"
            error={errors.durationMinutes}
          >
            <Input
              id="subj-duration"
              type="number"
              min={10}
              max={600}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
            />
          </FormField>

          <FormField label="Room ID" id="subj-room-id" error={errors.roomId}>
            <Input
              id="subj-room-id"
              type="number"
              min={1}
              step={1}
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Optional"
            />
          </FormField>

          <FormField label="Weightage" id="subj-weightage" error={errors.weightage}>
            <Input
              id="subj-weightage"
              type="number"
              min={0.1}
              max={10}
              step={0.1}
              value={weightage}
              onChange={(e) => setWeightage(e.target.value)}
            />
          </FormField>
        </div>
      </form>
    </SideDrawer>
  );
}
