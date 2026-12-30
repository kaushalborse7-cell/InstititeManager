import * as React from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageLoader } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import {
  formatDateTime,
  getApiErrorMessage,
  isSafeHttpUrl,
  localDateTimeToUtcIso,
  utcIsoToLocalDateTimeInput,
} from '../shared/examFormatters';
import { useQuestionPaper, useUpsertQuestionPaper } from '../../hooks/useExaminations';
import { upsertPaperFormSchema } from '../../schemas/examinations.schema';
import type { PaperStatus } from '../../types/examinations.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './QuestionPaperDrawer.module.css';

interface MappedQuestionDraft {
  id: number;
  questionId: string;
  sequence: string;
  marks: string;
}

interface QuestionPaperDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examSubjectId: number | null;
  canWrite: boolean;
  apiConfigured: boolean;
}

export function QuestionPaperDrawer({
  open,
  onOpenChange,
  examSubjectId,
  canWrite,
  apiConfigured,
}: QuestionPaperDrawerProps) {
  const paperQuery = useQuestionPaper(examSubjectId, open && apiConfigured);
  const upsertMutation = useUpsertQuestionPaper();
  const nextRowId = React.useRef(1);

  const [title, setTitle] = React.useState('');
  const [fileUrl, setFileUrl] = React.useState('');
  const [answerKeyUrl, setAnswerKeyUrl] = React.useState('');
  const [accessStartsAt, setAccessStartsAt] = React.useState('');
  const [accessEndsAt, setAccessEndsAt] = React.useState('');
  const [status, setStatus] = React.useState<PaperStatus>('draft');
  const [questions, setQuestions] = React.useState<MappedQuestionDraft[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    const paper = paperQuery.data?.data;
    if (paper) {
      setTitle(paper.title);
      setFileUrl(paper.file_url ?? '');
      setAnswerKeyUrl(paper.answer_key_url ?? '');
      setAccessStartsAt(utcIsoToLocalDateTimeInput(paper.access_starts_at));
      setAccessEndsAt(utcIsoToLocalDateTimeInput(paper.access_ends_at));
      setStatus(paper.status);
      setQuestions(
        (paper.questions ?? []).map((q, idx) => ({
          id: nextRowId.current++,
          questionId: String(q.question_id ?? q.id ?? ''),
          sequence: String(q.sequence ?? idx + 1),
          marks: String(q.marks ?? 1),
        })),
      );
    } else if (paperQuery.isError) {
      setTitle('');
      setFileUrl('');
      setAnswerKeyUrl('');
      setAccessStartsAt('');
      setAccessEndsAt('');
      setStatus('draft');
      setQuestions([]);
    }
  }, [open, paperQuery.data, paperQuery.isError]);

  const addQuestionRow = () => {
    setQuestions((prev) => [
      ...prev,
      { id: nextRowId.current++, questionId: '', sequence: String(prev.length + 1), marks: '5' },
    ]);
  };

  const removeQuestionRow = (id: number) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const updateQuestionRow = (id: number, patch: Partial<MappedQuestionDraft>) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examSubjectId) return;

    const parsed = upsertPaperFormSchema.safeParse({
      title,
      fileUrl: fileUrl || undefined,
      answerKeyUrl: answerKeyUrl || undefined,
      accessStartsAt: accessStartsAt || undefined,
      accessEndsAt: accessEndsAt || undefined,
      status,
    });

    const fieldErrors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
    }

    const mappedQuestions: Array<{ questionId: number; sequence: number; marks: number }> = [];
    for (const row of questions) {
      const qId = Number(row.questionId);
      const seq = Number(row.sequence);
      const m = Number(row.marks);
      if (!Number.isInteger(qId) || qId <= 0 || !Number.isInteger(seq) || seq <= 0 || !Number.isInteger(m) || m <= 0) {
        fieldErrors.questions = 'Each mapped question needs valid positive integer ID, sequence, and marks.';
        break;
      }
      mappedQuestions.push({ questionId: qId, sequence: seq, marks: m });
    }

    if (Object.keys(fieldErrors).length > 0 || !parsed.success) {
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    try {
      await upsertMutation.mutateAsync({
        examSubjectId,
        payload: {
          title: parsed.data.title,
          fileUrl: parsed.data.fileUrl || undefined,
          answerKeyUrl: parsed.data.answerKeyUrl || undefined,
          accessStartsAt: parsed.data.accessStartsAt
            ? localDateTimeToUtcIso(parsed.data.accessStartsAt)
            : undefined,
          accessEndsAt: parsed.data.accessEndsAt
            ? localDateTimeToUtcIso(parsed.data.accessEndsAt)
            : undefined,
          status: parsed.data.status,
          questions: mappedQuestions.length > 0 ? mappedQuestions : undefined,
        },
      });
      notifySuccess('Question paper saved', `Updated paper for Exam Subject #${examSubjectId}.`);
    } catch (err) {
      notifyError(
        'Failed to save question paper',
        getApiErrorMessage(err, 'Could not save question paper.'),
      );
    }
  };

  const paper = paperQuery.data?.data;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={examSubjectId ? `Question Paper — Subject #${examSubjectId}` : 'Question Paper'}
      description={
        canWrite
          ? 'Manage question paper metadata, access window, external links, and mapped questions.'
          : 'View the authorised question paper within the configured access window.'
      }
      footer={
        canWrite ? (
          <div className={styles.footer}>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button
              type="submit"
              form="paper-form"
              isLoading={upsertMutation.isPending}
              disabled={!apiConfigured || !examSubjectId}
            >
              Save Question Paper
            </Button>
          </div>
        ) : undefined
      }
    >
      {paperQuery.isLoading ? (
        <PageLoader message="Loading question paper..." />
      ) : !canWrite ? (
        paperQuery.isError ? (
          <ErrorState
            title="Question paper unavailable"
            description={getApiErrorMessage(
              paperQuery.error,
              'This paper is not available or outside its access window.',
            )}
            onRetry={() => void paperQuery.refetch()}
          />
        ) : !paper ? (
          <EmptyState title="No question paper found" description="No paper has been uploaded yet." />
        ) : (
          <div className={styles.readView}>
            <div className={styles.readHeader}>
              <h3 className={styles.readTitle}>{paper.title}</h3>
              <StatusBadge
                tone={paper.status === 'approved' ? 'success' : paper.status === 'draft' ? 'warning' : 'neutral'}
                label={paper.status}
              />
            </div>
            {(paper.access_starts_at || paper.access_ends_at) && (
              <p className={styles.metaText}>
                Access Window: {paper.access_starts_at ? formatDateTime(paper.access_starts_at) : 'Anytime'}{' '}
                – {paper.access_ends_at ? formatDateTime(paper.access_ends_at) : 'No end'}
              </p>
            )}
            {paper.file_url && isSafeHttpUrl(paper.file_url) && (
              <a
                href={paper.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.resourceLink}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Open Question Paper
              </a>
            )}
            <div className={styles.qList}>
              <h4 className={styles.subHeading}>Questions ({paper.questions.length})</h4>
              {paper.questions.length === 0 ? (
                <p className={styles.metaText}>No individual questions attached.</p>
              ) : (
                paper.questions.map((q, idx) => (
                  <div key={q.id ?? idx} className={styles.qItem}>
                    <div className={styles.qItemHead}>
                      <span>Q{q.sequence ?? idx + 1}</span>
                      <span className={styles.qMarks}>{q.marks} marks</span>
                    </div>
                    {q.prompt && <p className={styles.qPrompt}>{q.prompt}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        )
      ) : (
        <form id="paper-form" className={styles.form} onSubmit={(e) => void handleSave(e)} noValidate>
          <FormField label="Paper Title" id="paper-title" required error={errors.title}>
            <Input
              id="paper-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Mathematics Midterm Paper"
              maxLength={200}
            />
          </FormField>

          <div className={styles.gridTwo}>
            <FormField label="Status" id="paper-status">
              <Select value={status} onValueChange={(v) => setStatus(v as PaperStatus)}>
                <SelectTrigger id="paper-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              label="Question Paper URL"
              id="paper-file-url"
              error={errors.fileUrl}
            >
              <Input
                id="paper-file-url"
                type="url"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://..."
              />
            </FormField>
          </div>

          <FormField
            label="Answer Key URL (Staff Only)"
            id="paper-answer-url"
            error={errors.answerKeyUrl}
            helperText="Backend strips the answer key automatically for student views."
          >
            <Input
              id="paper-answer-url"
              type="url"
              value={answerKeyUrl}
              onChange={(e) => setAnswerKeyUrl(e.target.value)}
              placeholder="https://..."
            />
          </FormField>

          <div className={styles.gridTwo}>
            <FormField
              label="Access Starts At"
              id="paper-access-start"
              error={errors.accessStartsAt}
            >
              <Input
                id="paper-access-start"
                type="datetime-local"
                value={accessStartsAt}
                onChange={(e) => setAccessStartsAt(e.target.value)}
              />
            </FormField>
            <FormField
              label="Access Ends At"
              id="paper-access-end"
              error={errors.accessEndsAt}
            >
              <Input
                id="paper-access-end"
                type="datetime-local"
                value={accessEndsAt}
                onChange={(e) => setAccessEndsAt(e.target.value)}
              />
            </FormField>
          </div>

          <div className={styles.mappingSection}>
            <div className={styles.mappingHeader}>
              <span className={styles.subHeading}>Mapped Bank Questions ({questions.length})</span>
              <Button type="button" variant="outline" size="sm" onClick={addQuestionRow}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Question ID
              </Button>
            </div>
            {errors.questions && <p className={styles.errorText}>{errors.questions}</p>}
            {questions.map((row) => (
              <div key={row.id} className={styles.mappingRow}>
                <Input
                  type="number"
                  min={1}
                  placeholder="Question ID"
                  value={row.questionId}
                  onChange={(e) => updateQuestionRow(row.id, { questionId: e.target.value })}
                />
                <Input
                  type="number"
                  min={1}
                  placeholder="Seq"
                  value={row.sequence}
                  onChange={(e) => updateQuestionRow(row.id, { sequence: e.target.value })}
                />
                <Input
                  type="number"
                  min={1}
                  placeholder="Marks"
                  value={row.marks}
                  onChange={(e) => updateQuestionRow(row.id, { marks: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeQuestionRow(row.id)}
                  aria-label="Remove mapped question"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </form>
      )}
    </SideDrawer>
  );
}
