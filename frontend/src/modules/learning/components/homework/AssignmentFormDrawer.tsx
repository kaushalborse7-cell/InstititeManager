import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useCreateAssignment, useUpdateAssignment } from '../../hooks/useLearning';
import { assignmentFormSchema } from '../../schemas/learning.schema';
import type { Assignment } from '../../types/learning.types';
import {
  getApiErrorMessage,
  localDateTimeToUtcIso,
  utcIsoToLocalDateTimeInput,
} from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './AssignmentFormDrawer.module.css';

interface AssignmentFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: Assignment | null;
}

export function AssignmentFormDrawer({ open, onOpenChange, editing }: AssignmentFormDrawerProps) {
  const isEdit = Boolean(editing);
  const [batchSubjectId, setBatchSubjectId] = React.useState('');
  const [chapterId, setChapterId] = React.useState('');
  const [topicId, setTopicId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [instructions, setInstructions] = React.useState('');
  const [dueAt, setDueAt] = React.useState('');
  const [maxMarks, setMaxMarks] = React.useState('');
  const [allowLateSubmission, setAllowLateSubmission] = React.useState(true);
  const [attachmentUrl, setAttachmentUrl] = React.useState('');
  const [publishAt, setPublishAt] = React.useState('');
  const [publishNow, setPublishNow] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const createMutation = useCreateAssignment();
  const updateMutation = useUpdateAssignment();
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setFieldErrors({});
    if (editing) {
      setBatchSubjectId(String(editing.batch_subject_id));
      setChapterId(editing.chapter_id !== null ? String(editing.chapter_id) : '');
      setTopicId(editing.topic_id !== null ? String(editing.topic_id) : '');
      setTitle(editing.title);
      setInstructions(editing.instructions ?? '');
      setDueAt(utcIsoToLocalDateTimeInput(editing.due_at));
      setMaxMarks(editing.is_ungraded ? '' : String(editing.max_marks));
      setAllowLateSubmission(editing.allow_late_submission);
      const firstAtt = editing.attachments[0] as { fileUrl?: string } | undefined;
      setAttachmentUrl(firstAtt?.fileUrl ?? '');
      setPublishAt(utcIsoToLocalDateTimeInput(editing.publish_at));
      setPublishNow(false);
    } else {
      setBatchSubjectId('');
      setChapterId('');
      setTopicId('');
      setTitle('');
      setInstructions('');
      setDueAt('');
      setMaxMarks('');
      setAllowLateSubmission(true);
      setAttachmentUrl('');
      setPublishAt('');
      setPublishNow(false);
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = assignmentFormSchema.safeParse({
      batchSubjectId,
      chapterId,
      topicId,
      title,
      instructions,
      dueAt,
      maxMarks,
      allowLateSubmission,
      attachmentUrl,
      publishAt,
      publishNow,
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

    const toOptNum = (v?: string) => (v && v.trim() ? Number(v) : undefined);
    const attachments = parsed.data.attachmentUrl?.trim()
      ? [{ fileUrl: parsed.data.attachmentUrl.trim() }]
      : undefined;

    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            chapterId: toOptNum(parsed.data.chapterId) ?? null,
            topicId: toOptNum(parsed.data.topicId) ?? null,
            title: parsed.data.title,
            instructions: parsed.data.instructions?.trim() ? parsed.data.instructions.trim() : null,
            dueAt: localDateTimeToUtcIso(parsed.data.dueAt),
            maxMarks: parsed.data.maxMarks?.trim() ? Number(parsed.data.maxMarks) : null,
            allowLateSubmission: parsed.data.allowLateSubmission,
            attachments: attachments ?? null,
            publishAt: parsed.data.publishAt?.trim()
              ? localDateTimeToUtcIso(parsed.data.publishAt)
              : null,
          },
        });
        notifySuccess('Assignment updated', `"${parsed.data.title}" saved.`);
      } else {
        await createMutation.mutateAsync({
          batchSubjectId: parsed.data.batchSubjectId,
          chapterId: toOptNum(parsed.data.chapterId),
          topicId: toOptNum(parsed.data.topicId),
          title: parsed.data.title,
          instructions: parsed.data.instructions?.trim() || undefined,
          dueAt: localDateTimeToUtcIso(parsed.data.dueAt),
          maxMarks: parsed.data.maxMarks?.trim() ? Number(parsed.data.maxMarks) : null,
          allowLateSubmission: parsed.data.allowLateSubmission,
          attachments,
          publishAt: parsed.data.publishAt?.trim()
            ? localDateTimeToUtcIso(parsed.data.publishAt)
            : undefined,
          publishNow: parsed.data.publishNow,
        });
        notifySuccess(
          parsed.data.publishNow ? 'Assignment published' : 'Assignment created',
          `"${parsed.data.title}" saved successfully.`,
        );
      }
      onOpenChange(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to save assignment.');
      setError(msg);
      notifyError('Save failed', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEdit ? 'Edit Assignment' : 'Create Homework Assignment'}
      description="Assign homework to a batch subject with optional marks and late-submission control."
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="assignment-form" isLoading={isPending} loadingText="Saving...">
            {isEdit ? 'Save Changes' : 'Save Assignment'}
          </Button>
        </div>
      }
    >
      <form id="assignment-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && (
          <InlineAlert variant="danger" title="Could not save assignment">
            {error}
          </InlineAlert>
        )}

        <FormField id="hw-title" label="Title" required error={fieldErrors.title}>
          <Input
            id="hw-title"
            maxLength={200}
            value={title}
            placeholder="e.g. Chapter 3 Practice Sheet"
            onChange={(e) => setTitle(e.target.value)}
            hasError={Boolean(fieldErrors.title)}
          />
        </FormField>

        <div className={styles.twoCol}>
          <FormField id="hw-bs-id" label="Batch Subject ID" required error={fieldErrors.batchSubjectId}>
            <Input
              id="hw-bs-id"
              type="number"
              min={1}
              step={1}
              disabled={isEdit}
              value={batchSubjectId}
              onChange={(e) => setBatchSubjectId(e.target.value)}
              hasError={Boolean(fieldErrors.batchSubjectId)}
            />
          </FormField>

          <FormField id="hw-max-marks" label="Max Marks (optional)" helperText="Leave blank for ungraded" error={fieldErrors.maxMarks}>
            <Input
              id="hw-max-marks"
              type="number"
              min={1}
              max={1000}
              step={1}
              placeholder="Ungraded"
              value={maxMarks}
              onChange={(e) => setMaxMarks(e.target.value)}
              hasError={Boolean(fieldErrors.maxMarks)}
            />
          </FormField>
        </div>

        <div className={styles.twoCol}>
          <FormField id="hw-due-at" label="Due Date & Time" required error={fieldErrors.dueAt}>
            <Input
              id="hw-due-at"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              hasError={Boolean(fieldErrors.dueAt)}
            />
          </FormField>

          <FormField id="hw-publish-at" label="Schedule Publish (optional)" error={fieldErrors.publishAt}>
            <Input
              id="hw-publish-at"
              type="datetime-local"
              value={publishAt}
              onChange={(e) => setPublishAt(e.target.value)}
              hasError={Boolean(fieldErrors.publishAt)}
            />
          </FormField>
        </div>

        <FormField id="hw-att-url" label="Reference URL (optional)" error={fieldErrors.attachmentUrl}>
          <Input
            id="hw-att-url"
            type="url"
            placeholder="https://drive.google.com/..."
            value={attachmentUrl}
            onChange={(e) => setAttachmentUrl(e.target.value)}
            hasError={Boolean(fieldErrors.attachmentUrl)}
          />
        </FormField>

        <div className={styles.twoCol}>
          <FormField id="hw-chapter" label="Chapter ID" error={fieldErrors.chapterId}>
            <Input
              id="hw-chapter"
              type="number"
              min={1}
              step={1}
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
            />
          </FormField>

          <FormField id="hw-topic" label="Topic ID" error={fieldErrors.topicId}>
            <Input
              id="hw-topic"
              type="number"
              min={1}
              step={1}
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="hw-instructions" label="Instructions" error={fieldErrors.instructions}>
          <Textarea
            id="hw-instructions"
            maxLength={5000}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Write instructions for students..."
          />
        </FormField>

        <label className={styles.checkboxRow}>
          <Checkbox
            checked={allowLateSubmission}
            onCheckedChange={(v) => setAllowLateSubmission(v === true)}
          />
          <span>Allow late submissions after deadline</span>
        </label>

        {!isEdit && (
          <label className={styles.checkboxRow}>
            <Checkbox checked={publishNow} onCheckedChange={(v) => setPublishNow(v === true)} />
            <span>Publish immediately</span>
          </label>
        )}
      </form>
    </SideDrawer>
  );
}
