import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useCreateChapter, useUpdateChapter } from '../../hooks/useLearning';
import { chapterFormSchema } from '../../schemas/learning.schema';
import type { SyllabusChapter } from '../../types/learning.types';
import { getApiErrorMessage } from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './ChapterFormDrawer.module.css';

interface ChapterFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultSubjectId?: number | null;
  editing?: SyllabusChapter | null;
}

export function ChapterFormDrawer({
  open,
  onOpenChange,
  defaultSubjectId,
  editing,
}: ChapterFormDrawerProps) {
  const isEdit = Boolean(editing);
  const [subjectId, setSubjectId] = React.useState('');
  const [name, setName] = React.useState('');
  const [sequence, setSequence] = React.useState('1');
  const [description, setDescription] = React.useState('');
  const [plannedDate, setPlannedDate] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const createMutation = useCreateChapter();
  const updateMutation = useUpdateChapter();
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setSubjectId(String(editing.subject_id));
      setName(editing.name);
      setSequence(String(editing.sequence));
      setDescription(editing.description ?? '');
      setPlannedDate(editing.planned_completion_date ?? '');
    } else {
      setSubjectId(defaultSubjectId ? String(defaultSubjectId) : '');
      setName('');
      setSequence('1');
      setDescription('');
      setPlannedDate('');
    }
  }, [open, editing, defaultSubjectId]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const parsed = chapterFormSchema.safeParse({
      subjectId,
      name,
      sequence,
      description,
      plannedCompletionDate: plannedDate,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid chapter details.');
      return;
    }

    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            name: parsed.data.name,
            sequence: parsed.data.sequence,
            description: parsed.data.description?.trim() ? parsed.data.description.trim() : null,
            plannedCompletionDate: parsed.data.plannedCompletionDate?.trim() || null,
          },
        });
        notifySuccess('Chapter updated');
      } else {
        await createMutation.mutateAsync({
          subjectId: parsed.data.subjectId,
          name: parsed.data.name,
          sequence: parsed.data.sequence,
          description: parsed.data.description?.trim() || undefined,
          plannedCompletionDate: parsed.data.plannedCompletionDate?.trim() || undefined,
        });
        notifySuccess('Chapter created');
      }
      onOpenChange(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to save chapter.');
      setError(msg);
      notifyError('Save failed', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={isEdit ? 'Edit Chapter' : 'Add Syllabus Chapter'}
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="chapter-form" isLoading={isPending}>
            {isEdit ? 'Save Changes' : 'Create Chapter'}
          </Button>
        </div>
      }
    >
      <form id="chapter-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && (
          <InlineAlert variant="danger" title="Validation error">
            {error}
          </InlineAlert>
        )}

        <div className={styles.twoCol}>
          <FormField id="ch-subject" label="Subject ID" required>
            <Input
              id="ch-subject"
              type="number"
              min={1}
              step={1}
              disabled={isEdit}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            />
          </FormField>

          <FormField id="ch-seq" label="Sequence" required>
            <Input
              id="ch-seq"
              type="number"
              min={1}
              step={1}
              value={sequence}
              onChange={(e) => setSequence(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="ch-name" label="Chapter Name" required>
          <Input
            id="ch-name"
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField id="ch-date" label="Planned Completion Date">
          <Input
            id="ch-date"
            type="date"
            value={plannedDate}
            onChange={(e) => setPlannedDate(e.target.value)}
          />
        </FormField>

        <FormField id="ch-desc" label="Description">
          <Textarea
            id="ch-desc"
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
