import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useCreateDoubt } from '../../hooks/useLearning';
import { doubtFormSchema } from '../../schemas/learning.schema';
import { getApiErrorMessage } from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './CreateDoubtDrawer.module.css';

interface CreateDoubtDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateDoubtDrawer({ open, onOpenChange }: CreateDoubtDrawerProps) {
  const [batchSubjectId, setBatchSubjectId] = React.useState('');
  const [chapterId, setChapterId] = React.useState('');
  const [topicId, setTopicId] = React.useState('');
  const [question, setQuestion] = React.useState('');
  const [fileUrl, setFileUrl] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const createMutation = useCreateDoubt();

  React.useEffect(() => {
    if (open) {
      setBatchSubjectId('');
      setChapterId('');
      setTopicId('');
      setQuestion('');
      setFileUrl('');
      setError(null);
      setFieldErrors({});
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = doubtFormSchema.safeParse({
      batchSubjectId,
      chapterId,
      topicId,
      question,
      fileUrl,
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

    try {
      await createMutation.mutateAsync({
        batchSubjectId: parsed.data.batchSubjectId,
        chapterId: toOptNum(parsed.data.chapterId),
        topicId: toOptNum(parsed.data.topicId),
        question: parsed.data.question,
        fileUrl: parsed.data.fileUrl?.trim() || undefined,
      });
      notifySuccess('Doubt posted', 'Your question has been submitted.');
      onOpenChange(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to submit doubt.');
      setError(msg);
      notifyError('Could not post doubt', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title="Ask a Doubt"
      description="Post a question for your batch subject teacher."
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-doubt-form"
            isLoading={createMutation.isPending}
            loadingText="Posting..."
          >
            Post Doubt
          </Button>
        </div>
      }
    >
      <form id="create-doubt-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && (
          <InlineAlert variant="danger" title="Could not post doubt">
            {error}
          </InlineAlert>
        )}

        <FormField
          id="doubt-bs-id"
          label="Batch Subject ID"
          required
          error={fieldErrors.batchSubjectId}
        >
          <Input
            id="doubt-bs-id"
            type="number"
            min={1}
            step={1}
            value={batchSubjectId}
            onChange={(e) => setBatchSubjectId(e.target.value)}
            hasError={Boolean(fieldErrors.batchSubjectId)}
          />
        </FormField>

        <div className={styles.twoCol}>
          <FormField id="doubt-chapter" label="Chapter ID" error={fieldErrors.chapterId}>
            <Input
              id="doubt-chapter"
              type="number"
              min={1}
              step={1}
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
            />
          </FormField>

          <FormField id="doubt-topic" label="Topic ID" error={fieldErrors.topicId}>
            <Input
              id="doubt-topic"
              type="number"
              min={1}
              step={1}
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            />
          </FormField>
        </div>

        <FormField
          id="doubt-question"
          label="Question"
          required
          helperText="Minimum 5 characters."
          error={fieldErrors.question}
        >
          <Textarea
            id="doubt-question"
            maxLength={5000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Describe your doubt clearly..."
            hasError={Boolean(fieldErrors.question)}
          />
        </FormField>

        <FormField id="doubt-url" label="Reference URL (optional)" error={fieldErrors.fileUrl}>
          <Input
            id="doubt-url"
            type="url"
            placeholder="https://..."
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            hasError={Boolean(fieldErrors.fileUrl)}
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
