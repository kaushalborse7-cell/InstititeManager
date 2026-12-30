import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useGradeSubmission, useReturnSubmission } from '../../hooks/useLearning';
import {
  gradeSubmissionFormSchema,
  returnSubmissionFormSchema,
} from '../../schemas/learning.schema';
import type { HomeworkSubmission } from '../../types/learning.types';
import { getApiErrorMessage } from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './ReviewSubmissionDrawer.module.css';

interface ReviewSubmissionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submission: HomeworkSubmission | null;
  mode: 'grade' | 'return';
  isUngraded: boolean;
  maxMarks: number;
}

export function ReviewSubmissionDrawer({
  open,
  onOpenChange,
  submission,
  mode,
  isUngraded,
  maxMarks,
}: ReviewSubmissionDrawerProps) {
  const [score, setScore] = React.useState('');
  const [feedback, setFeedback] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const gradeMutation = useGradeSubmission();
  const returnMutation = useReturnSubmission();
  const isPending = gradeMutation.isPending || returnMutation.isPending;

  React.useEffect(() => {
    if (open && submission) {
      setScore(submission.marks !== null ? String(submission.marks) : '');
      setFeedback(submission.feedback ?? '');
      setError(null);
    }
  }, [open, submission, mode]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!submission) return;
    setError(null);

    try {
      if (mode === 'return') {
        const parsed = returnSubmissionFormSchema.safeParse({ feedback });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? 'Provide feedback.');
          return;
        }
        await returnMutation.mutateAsync({
          submissionId: submission.id,
          payload: { feedback: parsed.data.feedback },
        });
        notifySuccess('Submission returned', 'Feedback sent for resubmission.');
      } else {
        const parsed = gradeSubmissionFormSchema.safeParse({ score, feedback });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? 'Invalid input.');
          return;
        }
        const numericScore = score.trim() ? Number(score) : null;
        if (!isUngraded) {
          if (numericScore === null || !Number.isInteger(numericScore) || numericScore < 0 || numericScore > maxMarks) {
            setError(`Score must be a whole number between 0 and ${maxMarks}.`);
            return;
          }
        }
        await gradeMutation.mutateAsync({
          submissionId: submission.id,
          payload: { score: numericScore, feedback: feedback.trim() || undefined },
        });
        notifySuccess('Submission graded', 'Marks and feedback saved.');
      }
      onOpenChange(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to update submission.');
      setError(msg);
      notifyError('Review failed', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={mode === 'return' ? 'Return Submission' : 'Grade Submission'}
      description={submission ? `${submission.student_name} · Attempt #${submission.attempt}` : undefined}
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="review-submission-form"
            variant={mode === 'return' ? 'destructive' : 'primary'}
            isLoading={isPending}
          >
            {mode === 'return' ? 'Return for Revision' : 'Save Grade'}
          </Button>
        </div>
      }
    >
      <form id="review-submission-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {submission && (
          <div className={styles.summary}>
            {submission.answer_text ? submission.answer_text : 'No answer text submitted.'}
          </div>
        )}

        {error && (
          <InlineAlert variant="danger" title="Validation error">
            {error}
          </InlineAlert>
        )}

        {mode === 'grade' && !isUngraded && (
          <FormField id="rev-score" label={`Score (0–${maxMarks})`} required>
            <Input
              id="rev-score"
              type="number"
              min={0}
              max={maxMarks}
              step={1}
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
          </FormField>
        )}

        <FormField
          id="rev-feedback"
          label={mode === 'return' ? 'Feedback (required)' : 'Feedback (optional)'}
          required={mode === 'return'}
        >
          <Textarea
            id="rev-feedback"
            maxLength={2000}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Write clear review feedback..."
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
