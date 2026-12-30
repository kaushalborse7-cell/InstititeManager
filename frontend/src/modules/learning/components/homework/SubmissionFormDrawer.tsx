import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useSubmitAssignment } from '../../hooks/useLearning';
import { submissionFormSchema } from '../../schemas/learning.schema';
import { getApiErrorMessage } from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './SubmissionFormDrawer.module.css';

interface SubmissionFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignmentId: number | null;
  assignmentTitle?: string;
}

export function SubmissionFormDrawer({
  open,
  onOpenChange,
  assignmentId,
  assignmentTitle,
}: SubmissionFormDrawerProps) {
  const [answerText, setAnswerText] = React.useState('');
  const [fileUrl, setFileUrl] = React.useState('');
  const [storageKey, setStorageKey] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const submitMutation = useSubmitAssignment();

  React.useEffect(() => {
    if (open) {
      setAnswerText('');
      setFileUrl('');
      setStorageKey('');
      setError(null);
      setFieldErrors({});
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!assignmentId) return;
    setError(null);
    setFieldErrors({});

    const parsed = submissionFormSchema.safeParse({ answerText, fileUrl, storageKey });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      if (next.form) setError(next.form);
      return;
    }

    try {
      await submitMutation.mutateAsync({
        assignmentId,
        payload: {
          answerText: parsed.data.answerText?.trim() || undefined,
          fileUrl: parsed.data.fileUrl?.trim() || undefined,
          storageKey: parsed.data.storageKey?.trim() || undefined,
        },
      });
      notifySuccess('Submission saved', 'Your homework submission has been recorded.');
      onOpenChange(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to submit assignment.');
      setError(msg);
      notifyError('Submission failed', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title="Submit Homework"
      description={assignmentTitle ?? (assignmentId ? `Assignment #${assignmentId}` : undefined)}
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="submission-form"
            isLoading={submitMutation.isPending}
            loadingText="Submitting..."
          >
            Submit
          </Button>
        </div>
      }
    >
      <form id="submission-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && (
          <InlineAlert variant="danger" title="Submission failed">
            {error}
          </InlineAlert>
        )}

        <FormField id="sub-answer" label="Answer Text" error={fieldErrors.answerText}>
          <Textarea
            id="sub-answer"
            maxLength={10000}
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="Write your answer here..."
          />
        </FormField>

        <FormField id="sub-url" label="File URL (e.g. Google Drive)" error={fieldErrors.fileUrl}>
          <Input
            id="sub-url"
            type="url"
            placeholder="https://drive.google.com/..."
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            hasError={Boolean(fieldErrors.fileUrl)}
          />
        </FormField>

        <FormField id="sub-storage-key" label="Storage Key (optional)" error={fieldErrors.storageKey}>
          <Input
            id="sub-storage-key"
            maxLength={255}
            value={storageKey}
            onChange={(e) => setStorageKey(e.target.value)}
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
