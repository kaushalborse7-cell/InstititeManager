import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { useCorrectMark } from '../../hooks/useExaminations';
import { correctMarkFormSchema } from '../../schemas/examinations.schema';
import type { ExamMark, MarkInputStatus } from '../../types/examinations.types';
import { getApiErrorMessage } from '../shared/examFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './CorrectMarkDrawer.module.css';

interface CorrectMarkDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mark: ExamMark | null;
  maxMarks: number | null;
  apiConfigured: boolean;
}

function parseOptionalNum(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function CorrectMarkDrawer({
  open,
  onOpenChange,
  mark,
  maxMarks,
  apiConfigured,
}: CorrectMarkDrawerProps) {
  const correctMutation = useCorrectMark();

  const [status, setStatus] = React.useState<MarkInputStatus>('scored');
  const [marks, setMarks] = React.useState('');
  const [theoryMarks, setTheoryMarks] = React.useState('');
  const [practicalMarks, setPracticalMarks] = React.useState('');
  const [internalMarks, setInternalMarks] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [remarks, setRemarks] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!open || !mark) return;
    const derivedStatus: MarkInputStatus = mark.is_exempted
      ? 'exempted'
      : mark.status === 'absent'
        ? 'absent'
        : 'scored';
    setStatus(derivedStatus);
    setMarks(mark.marks !== null ? String(mark.marks) : '');
    setTheoryMarks(mark.theory_marks !== null ? String(mark.theory_marks) : '');
    setPracticalMarks(mark.practical_marks !== null ? String(mark.practical_marks) : '');
    setInternalMarks(mark.internal_marks !== null ? String(mark.internal_marks) : '');
    setReason('');
    setRemarks(mark.remarks ?? '');
    setErrors({});
  }, [open, mark]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mark || mark.id === null) return;

    const parsed = correctMarkFormSchema.safeParse({
      status,
      marks,
      theoryMarks,
      practicalMarks,
      internalMarks,
      reason,
      remarks,
    });

    const nextErrors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
    }

    const totalNum = status === 'scored' ? parseOptionalNum(marks) : null;
    if (status === 'scored') {
      if (totalNum === null || totalNum < 0) {
        nextErrors.marks = 'Enter valid non-negative marks for a scored entry.';
      } else if (maxMarks !== null && totalNum > maxMarks) {
        nextErrors.marks = `Marks cannot exceed maximum (${maxMarks}).`;
      }
    }

    if (Object.keys(nextErrors).length > 0 || !parsed.success) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    try {
      await correctMutation.mutateAsync({
        markId: mark.id,
        payload: {
          status,
          marks: totalNum,
          theoryMarks: status === 'scored' ? parseOptionalNum(theoryMarks) : null,
          practicalMarks: status === 'scored' ? parseOptionalNum(practicalMarks) : null,
          internalMarks: status === 'scored' ? parseOptionalNum(internalMarks) : null,
          reason: parsed.data.reason,
          remarks: parsed.data.remarks || null,
        },
      });
      notifySuccess('Mark corrected', `Updated mark record for ${mark.student_name}.`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to correct mark', getApiErrorMessage(err, 'Could not save mark correction.'));
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={mark ? `Correct Mark — ${mark.student_name}` : 'Correct Mark'}
      description={
        mark
          ? `${mark.admission_number} · Record #${mark.id ?? '—'}${maxMarks !== null ? ` · Max ${maxMarks}` : ''}`
          : undefined
      }
      footer={
        <div className={styles.footer}>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={correctMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="correct-mark-form"
            isLoading={correctMutation.isPending}
            disabled={!apiConfigured || !mark?.id}
          >
            Save Correction
          </Button>
        </div>
      }
    >
      <form
        id="correct-mark-form"
        className={styles.form}
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
      >
        <FormField label="Entry Status" id="cm-status" required>
          <Select value={status} onValueChange={(v) => setStatus(v as MarkInputStatus)}>
            <SelectTrigger id="cm-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="scored">Scored</SelectItem>
              <SelectItem value="absent">Absent (null marks)</SelectItem>
              <SelectItem value="exempted">Exempted</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        {status === 'scored' && (
          <>
            <FormField label="Total Marks" id="cm-marks" required error={errors.marks}>
              <Input
                id="cm-marks"
                type="number"
                step={0.5}
                min={0}
                max={maxMarks ?? undefined}
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
              />
            </FormField>
            <div className={styles.gridThree}>
              <FormField label="Theory" id="cm-theory">
                <Input
                  id="cm-theory"
                  type="number"
                  step={0.5}
                  min={0}
                  value={theoryMarks}
                  onChange={(e) => setTheoryMarks(e.target.value)}
                />
              </FormField>
              <FormField label="Practical" id="cm-practical">
                <Input
                  id="cm-practical"
                  type="number"
                  step={0.5}
                  min={0}
                  value={practicalMarks}
                  onChange={(e) => setPracticalMarks(e.target.value)}
                />
              </FormField>
              <FormField label="Internal" id="cm-internal">
                <Input
                  id="cm-internal"
                  type="number"
                  step={0.5}
                  min={0}
                  value={internalMarks}
                  onChange={(e) => setInternalMarks(e.target.value)}
                />
              </FormField>
            </div>
          </>
        )}

        <FormField
          label="Correction Reason"
          id="cm-reason"
          required
          error={errors.reason}
          helperText="Recorded for audit history."
        >
          <Textarea
            id="cm-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why this mark is being corrected..."
            maxLength={500}
          />
        </FormField>

        <FormField label="Remarks (Optional)" id="cm-remarks">
          <Input
            id="cm-remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            maxLength={500}
          />
        </FormField>
      </form>
    </SideDrawer>
  );
}
