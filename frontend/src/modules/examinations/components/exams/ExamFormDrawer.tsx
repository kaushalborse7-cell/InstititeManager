import * as React from 'react';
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
import { useCreateExam, useExamTypes, useUpdateExam } from '../../hooks/useExaminations';
import { examFormSchema } from '../../schemas/examinations.schema';
import type { Examination, ExamStatus, RoundingMode } from '../../types/examinations.types';
import { getApiErrorMessage } from '../shared/examFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './ExamFormDrawer.module.css';

interface ExamFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Examination | null;
  apiConfigured: boolean;
}

export function ExamFormDrawer({
  open,
  onOpenChange,
  editing,
  apiConfigured,
}: ExamFormDrawerProps) {
  const isEdit = Boolean(editing);
  const examTypesQuery = useExamTypes(open && apiConfigured);
  const createMutation = useCreateExam();
  const updateMutation = useUpdateExam();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [batchId, setBatchId] = React.useState('');
  const [examTypeId, setExamTypeId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [status, setStatus] = React.useState<ExamStatus>('draft');
  const [roundingMode, setRoundingMode] = React.useState<RoundingMode>('nearest');
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      setBatchId(String(editing.batch_id));
      setExamTypeId(String(editing.exam_type_id));
      setTitle(editing.title);
      setStatus(editing.status);
      setRoundingMode(editing.rounding_mode);
    } else {
      setBatchId('');
      setExamTypeId('');
      setTitle('');
      setStatus('draft');
      setRoundingMode('nearest');
    }
    setErrors({});
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = examFormSchema.safeParse({
      batchId,
      examTypeId,
      title,
      status,
      roundingMode,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    try {
      if (editing) {
        await updateMutation.mutateAsync({
          examId: editing.id,
          payload: {
            title: parsed.data.title,
            examTypeId: parsed.data.examTypeId,
            status: parsed.data.status,
            roundingMode: parsed.data.roundingMode,
          },
        });
        notifySuccess('Examination updated', `Saved changes to "${parsed.data.title}".`);
      } else {
        const createStatus: 'draft' | 'scheduled' =
          parsed.data.status === 'scheduled' ? 'scheduled' : 'draft';
        await createMutation.mutateAsync({
          batchId: parsed.data.batchId,
          examTypeId: parsed.data.examTypeId,
          title: parsed.data.title,
          status: createStatus,
          roundingMode: parsed.data.roundingMode,
        });
        notifySuccess('Examination created', `Created "${parsed.data.title}".`);
      }
      onOpenChange(false);
    } catch (err) {
      notifyError(
        editing ? 'Failed to update examination' : 'Failed to create examination',
        getApiErrorMessage(err, 'Please verify the entered details and try again.'),
      );
    }
  };

  const examTypes = examTypesQuery.data?.data ?? [];

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEdit ? 'Edit Examination' : 'Create Examination'}
      description={
        isEdit
          ? 'Update examination title, type, status, or rounding mode.'
          : 'Schedule a new examination for a batch using an existing exam type.'
      }
      footer={
        <div className={styles.footer}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="exam-form" isLoading={isPending} disabled={!apiConfigured}>
            {isEdit ? 'Save Changes' : 'Create Examination'}
          </Button>
        </div>
      }
    >
      <form id="exam-form" className={styles.form} onSubmit={(e) => void handleSubmit(e)} noValidate>
        <FormField
          label="Examination Title"
          id="exam-title"
          required
          error={errors.title}
        >
          <Input
            id="exam-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Midterm Assessment 2026"
            maxLength={200}
          />
        </FormField>

        <div className={styles.gridTwo}>
          <FormField
            label="Batch ID"
            id="exam-batch-id"
            required
            error={errors.batchId}
            helperText={isEdit ? 'Batch cannot be changed after creation.' : 'Enter the numeric batch identifier.'}
          >
            <Input
              id="exam-batch-id"
              type="number"
              min={1}
              step={1}
              value={batchId}
              disabled={isEdit}
              onChange={(e) => setBatchId(e.target.value)}
              placeholder="e.g. 1"
            />
          </FormField>

          <FormField
            label="Exam Type"
            id="exam-type-id"
            required
            error={errors.examTypeId}
            helperText={examTypes.length === 0 ? 'Enter Exam Type ID (or create one in Exam Types).' : undefined}
          >
            {examTypes.length > 0 ? (
              <Select value={examTypeId} onValueChange={setExamTypeId}>
                <SelectTrigger id="exam-type-id">
                  <SelectValue placeholder="Select exam type" />
                </SelectTrigger>
                <SelectContent>
                  {examTypes.map((type) => (
                    <SelectItem key={type.id} value={String(type.id)}>
                      {type.name} (#{type.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                id="exam-type-id"
                type="number"
                min={1}
                step={1}
                value={examTypeId}
                onChange={(e) => setExamTypeId(e.target.value)}
                placeholder="e.g. 1"
              />
            )}
          </FormField>
        </div>

        <div className={styles.gridTwo}>
          <FormField label="Status" id="exam-status" error={errors.status}>
            <Select value={status} onValueChange={(v) => setStatus(v as ExamStatus)}>
              <SelectTrigger id="exam-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                {isEdit && <SelectItem value="completed">Completed</SelectItem>}
                {isEdit && <SelectItem value="published">Published</SelectItem>}
                {isEdit && <SelectItem value="cancelled">Cancelled</SelectItem>}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Rounding Mode"
            id="exam-rounding"
            error={errors.roundingMode}
            helperText="Used by the backend when computing rounded percentages."
          >
            <Select value={roundingMode} onValueChange={(v) => setRoundingMode(v as RoundingMode)}>
              <SelectTrigger id="exam-rounding">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nearest">Nearest</SelectItem>
                <SelectItem value="floor">Floor</SelectItem>
                <SelectItem value="ceil">Ceil</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>
      </form>
    </SideDrawer>
  );
}
