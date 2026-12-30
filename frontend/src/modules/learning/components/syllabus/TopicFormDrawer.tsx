import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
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
import { Textarea } from '@/components/ui/Textarea';
import { useCreateTopic, useUpdateTopic } from '../../hooks/useLearning';
import { topicFormSchema } from '../../schemas/learning.schema';
import type { SyllabusTopic, SyllabusTopicStatus } from '../../types/learning.types';
import { getApiErrorMessage } from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './TopicFormDrawer.module.css';

interface TopicFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultChapterId?: number | null;
  editing?: SyllabusTopic | null;
}

export function TopicFormDrawer({
  open,
  onOpenChange,
  defaultChapterId,
  editing,
}: TopicFormDrawerProps) {
  const isEdit = Boolean(editing);
  const [chapterId, setChapterId] = React.useState('');
  const [name, setName] = React.useState('');
  const [sequence, setSequence] = React.useState('1');
  const [objective, setObjective] = React.useState('');
  const [plannedDate, setPlannedDate] = React.useState('');
  const [status, setStatus] = React.useState<SyllabusTopicStatus>('pending');
  const [error, setError] = React.useState<string | null>(null);

  const createMutation = useCreateTopic();
  const updateMutation = useUpdateTopic();
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setChapterId(String(editing.chapter_id));
      setName(editing.name);
      setSequence(String(editing.sequence));
      setObjective(editing.learning_objective ?? '');
      setPlannedDate(editing.planned_completion_date ?? '');
      setStatus(editing.status);
    } else {
      setChapterId(defaultChapterId ? String(defaultChapterId) : '');
      setName('');
      setSequence('1');
      setObjective('');
      setPlannedDate('');
      setStatus('pending');
    }
  }, [open, editing, defaultChapterId]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const parsed = topicFormSchema.safeParse({
      chapterId,
      name,
      sequence,
      learningObjective: objective,
      plannedCompletionDate: plannedDate,
      status: isEdit ? status : undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid topic details.');
      return;
    }

    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            name: parsed.data.name,
            sequence: parsed.data.sequence,
            learningObjective: parsed.data.learningObjective?.trim()
              ? parsed.data.learningObjective.trim()
              : null,
            plannedCompletionDate: parsed.data.plannedCompletionDate?.trim() || null,
            status: parsed.data.status,
          },
        });
        notifySuccess('Topic updated');
      } else {
        await createMutation.mutateAsync({
          chapterId: parsed.data.chapterId,
          name: parsed.data.name,
          sequence: parsed.data.sequence,
          learningObjective: parsed.data.learningObjective?.trim() || undefined,
          plannedCompletionDate: parsed.data.plannedCompletionDate?.trim() || undefined,
        });
        notifySuccess('Topic created');
      }
      onOpenChange(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to save topic.');
      setError(msg);
      notifyError('Save failed', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={isEdit ? 'Edit Topic' : 'Add Syllabus Topic'}
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="topic-form" isLoading={isPending}>
            {isEdit ? 'Save Changes' : 'Create Topic'}
          </Button>
        </div>
      }
    >
      <form id="topic-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && (
          <InlineAlert variant="danger" title="Validation error">
            {error}
          </InlineAlert>
        )}

        <div className={styles.twoCol}>
          <FormField id="tp-chapter" label="Chapter ID" required>
            <Input
              id="tp-chapter"
              type="number"
              min={1}
              step={1}
              disabled={isEdit}
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
            />
          </FormField>

          <FormField id="tp-seq" label="Sequence" required>
            <Input
              id="tp-seq"
              type="number"
              min={1}
              step={1}
              value={sequence}
              onChange={(e) => setSequence(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="tp-name" label="Topic Name" required>
          <Input
            id="tp-name"
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <div className={styles.twoCol}>
          <FormField id="tp-date" label="Planned Date">
            <Input
              id="tp-date"
              type="date"
              value={plannedDate}
              onChange={(e) => setPlannedDate(e.target.value)}
            />
          </FormField>

          {isEdit && (
            <FormField id="tp-status" label="Status">
              <Select value={status} onValueChange={(v) => setStatus(v as SyllabusTopicStatus)}>
                <SelectTrigger id="tp-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="taught">Taught</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          )}
        </div>

        <FormField id="tp-obj" label="Learning Objective">
          <Textarea
            id="tp-obj"
            maxLength={2000}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
