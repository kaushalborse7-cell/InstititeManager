import * as React from 'react';
import { Pencil, Save } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageLoader } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { CorrectMarkDrawer } from '../../components/marks/CorrectMarkDrawer';
import { getApiErrorMessage, getEligibilityMeta } from '../../components/shared/examFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { useBulkEnterMarks, useExam, useMarks } from '../../hooks/useExaminations';
import type { ExamMark, MarkInputStatus, MarksEntryItemPayload } from '../../types/examinations.types';
import styles from './MarksEntry.module.css';

interface MarkRowDraft {
  status: MarkInputStatus;
  marks: string;
  theoryMarks: string;
  practicalMarks: string;
  internalMarks: string;
  remarks: string;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

interface MarksEntryProps {
  canWrite: boolean;
  apiConfigured: boolean;
}

export function MarksEntry({ canWrite, apiConfigured }: MarksEntryProps) {
  const [examIdInput, setExamIdInput] = React.useState('');
  const [selectedExamId, setSelectedExamId] = React.useState<number | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<number | null>(null);
  const [drafts, setDrafts] = React.useState<Record<number, MarkRowDraft>>({});
  const [correcting, setCorrecting] = React.useState<ExamMark | null>(null);

  const examQuery = useExam(selectedExamId, canWrite && apiConfigured);
  const marksQuery = useMarks(selectedSubjectId, canWrite && apiConfigured);
  const saveMutation = useBulkEnterMarks(selectedSubjectId);

  const exam = examQuery.data?.data;
  const subjects = exam?.subjects ?? [];
  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) ?? null;

  React.useEffect(() => {
    const items = marksQuery.data?.data;
    if (!items) return;
    const next: Record<number, MarkRowDraft> = {};
    for (const m of items) {
      const status: MarkInputStatus = m.is_exempted
        ? 'exempted'
        : m.status === 'absent'
          ? 'absent'
          : 'scored';
      next[m.candidate_id] = {
        status,
        marks: m.marks !== null ? String(m.marks) : '',
        theoryMarks: m.theory_marks !== null ? String(m.theory_marks) : '',
        practicalMarks: m.practical_marks !== null ? String(m.practical_marks) : '',
        internalMarks: m.internal_marks !== null ? String(m.internal_marks) : '',
        remarks: m.remarks ?? '',
      };
    }
    setDrafts(next);
  }, [marksQuery.data, selectedSubjectId]);

  const handleLoadExam = (e: React.FormEvent) => {
    e.preventDefault();
    const id = Number(examIdInput.trim());
    if (!Number.isInteger(id) || id <= 0) {
      notifyError('Invalid Exam ID', 'Enter a positive integer Examination ID.');
      return;
    }
    setSelectedExamId(id);
    setSelectedSubjectId(null);
    setDrafts({});
  };

  const updateDraft = (candidateId: number, patch: Partial<MarkRowDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [candidateId]: {
        ...(prev[candidateId] ?? {
          status: 'scored',
          marks: '',
          theoryMarks: '',
          practicalMarks: '',
          internalMarks: '',
          remarks: '',
        }),
        ...patch,
      },
    }));
  };

  const handleSaveAll = async () => {
    const rows = marksQuery.data?.data ?? [];
    if (!selectedSubjectId || rows.length === 0) return;

    const entries: MarksEntryItemPayload[] = [];
    for (const row of rows) {
      const draft = drafts[row.candidate_id];
      if (!draft) continue;

      if (draft.status === 'scored') {
        if (!draft.marks.trim()) continue;
        const num = parseOptionalNumber(draft.marks);
        if (num === null || num < 0) {
          notifyError('Invalid marks', `Enter valid marks for ${row.student_name}.`);
          return;
        }
        if (activeSubject && num > activeSubject.max_marks) {
          notifyError(
            'Marks exceed maximum',
            `${row.student_name}: ${num} exceeds max marks (${activeSubject.max_marks}).`,
          );
          return;
        }
        entries.push({
          candidateId: row.candidate_id,
          status: 'scored',
          marks: num,
          theoryMarks: parseOptionalNumber(draft.theoryMarks),
          practicalMarks: parseOptionalNumber(draft.practicalMarks),
          internalMarks: parseOptionalNumber(draft.internalMarks),
          remarks: draft.remarks.trim() || null,
        });
      } else {
        entries.push({
          candidateId: row.candidate_id,
          status: draft.status,
          marks: null,
          theoryMarks: null,
          practicalMarks: null,
          internalMarks: null,
          remarks: draft.remarks.trim() || null,
        });
      }
    }

    if (entries.length === 0) {
      notifyError('No entries to save', 'Enter marks or select absent/exempted for at least one candidate.');
      return;
    }

    try {
      await saveMutation.mutateAsync(entries);
      notifySuccess('Marks saved', `Saved ${entries.length} mark record(s).`);
    } catch (err) {
      notifyError('Failed to save marks', getApiErrorMessage(err, 'Could not submit marks.'));
    }
  };

  if (!canWrite) {
    return (
      <EmptyState
        title="Staff access required"
        description="Only administrators and teachers can enter or correct examination marks."
      />
    );
  }

  const markRows = marksQuery.data?.data ?? [];

  return (
    <div className={styles.container}>
      <form className={styles.selectorCard} onSubmit={handleLoadExam}>
        <div className={styles.selectorGrid}>
          <FormField label="Examination ID" id="me-exam-id">
            <div className={styles.examLoadRow}>
              <Input
                id="me-exam-id"
                type="number"
                min={1}
                step={1}
                value={examIdInput}
                onChange={(e) => setExamIdInput(e.target.value)}
                placeholder="e.g. 1"
                className={styles.examIdInput}
              />
              <Button type="submit" variant="outline" disabled={!apiConfigured || !examIdInput.trim()}>
                Load Exam
              </Button>
            </div>
          </FormField>

          <FormField label="Scheduled Subject" id="me-subject-select">
            <Select
              value={selectedSubjectId ? String(selectedSubjectId) : ''}
              onValueChange={(v) => setSelectedSubjectId(Number(v))}
              disabled={subjects.length === 0}
            >
              <SelectTrigger id="me-subject-select">
                <SelectValue
                  placeholder={
                    selectedExamId
                      ? subjects.length === 0
                        ? 'No subjects scheduled'
                        : 'Select a subject'
                      : 'Load an exam first'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.subject_name} ({s.subject_code}) — Max {s.max_marks}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>

        {exam && activeSubject && (
          <div className={styles.contextBar}>
            <span>
              <strong>{exam.title}</strong> · {exam.batch_name}
            </span>
            <span>
              Max Marks: <strong>{activeSubject.max_marks}</strong> · Pass Marks:{' '}
              <strong>{activeSubject.pass_marks}</strong>
            </span>
          </div>
        )}
      </form>

      {examQuery.isLoading ? (
        <PageLoader message="Loading examination..." />
      ) : examQuery.isError ? (
        <ErrorState
          title="Unable to load examination"
          description={getApiErrorMessage(examQuery.error, 'Check the Examination ID and try again.')}
          onRetry={() => void examQuery.refetch()}
        />
      ) : !selectedSubjectId ? (
        <EmptyState
          title="Select an examination and subject"
          description="Load an examination by ID and choose a scheduled subject to begin entering marks."
        />
      ) : marksQuery.isLoading ? (
        <PageLoader message="Loading candidate marks..." />
      ) : marksQuery.isError ? (
        <ErrorState
          title="Unable to load marks"
          description={getApiErrorMessage(marksQuery.error, 'Could not fetch candidate mark rows.')}
          onRetry={() => void marksQuery.refetch()}
        />
      ) : markRows.length === 0 ? (
        <EmptyState
          title="No candidates found"
          description="Generate candidates for this examination before entering marks."
        />
      ) : (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar}>
            <span className={styles.countText}>
              {markRows.length} candidate(s) · Absent entries submit null marks (never 0)
            </span>
            <Button
              type="button"
              onClick={() => void handleSaveAll()}
              isLoading={saveMutation.isPending}
              disabled={!apiConfigured || Boolean(exam?.is_locked)}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Bulk Marks
            </Button>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Eligibility</th>
                  <th>Entry Status</th>
                  <th className={styles.numCol}>Total</th>
                  <th className={styles.numCol}>Theory</th>
                  <th className={styles.numCol}>Practical</th>
                  <th className={styles.numCol}>Internal</th>
                  <th>Remarks</th>
                  <th className={styles.actionCol}>Correct</th>
                </tr>
              </thead>
              <tbody>
                {markRows.map((row) => {
                  const draft = drafts[row.candidate_id] ?? {
                    status: 'scored' as MarkInputStatus,
                    marks: '',
                    theoryMarks: '',
                    practicalMarks: '',
                    internalMarks: '',
                    remarks: '',
                  };
                  const eligMeta = getEligibilityMeta(row.eligibility_status);
                  const disabledScores = draft.status !== 'scored' || Boolean(exam?.is_locked);
                  return (
                    <tr key={row.candidate_id}>
                      <td>
                        <div className={styles.primaryText}>{row.student_name}</div>
                        <div className={styles.subText}>
                          {row.admission_number} · Cand #{row.candidate_id}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={eligMeta.tone} label={eligMeta.label} />
                      </td>
                      <td>
                        <Select
                          value={draft.status}
                          disabled={Boolean(exam?.is_locked)}
                          onValueChange={(v) =>
                            updateDraft(row.candidate_id, {
                              status: v as MarkInputStatus,
                              ...(v !== 'scored'
                                ? { marks: '', theoryMarks: '', practicalMarks: '', internalMarks: '' }
                                : {}),
                            })
                          }
                        >
                          <SelectTrigger className={styles.statusTrigger} aria-label={`Status for ${row.student_name}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="scored">Scored</SelectItem>
                            <SelectItem value="absent">Absent</SelectItem>
                            <SelectItem value="exempted">Exempted</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className={styles.numCol}>
                        <Input
                          type="number"
                          step={0.5}
                          min={0}
                          max={activeSubject?.max_marks}
                          disabled={disabledScores}
                          className={styles.scoreInput}
                          value={draft.marks}
                          onChange={(e) => updateDraft(row.candidate_id, { marks: e.target.value })}
                          aria-label={`Total marks for ${row.student_name}`}
                        />
                      </td>
                      <td className={styles.numCol}>
                        <Input
                          type="number"
                          step={0.5}
                          min={0}
                          disabled={disabledScores}
                          className={styles.scoreInput}
                          value={draft.theoryMarks}
                          onChange={(e) =>
                            updateDraft(row.candidate_id, { theoryMarks: e.target.value })
                          }
                          aria-label={`Theory marks for ${row.student_name}`}
                        />
                      </td>
                      <td className={styles.numCol}>
                        <Input
                          type="number"
                          step={0.5}
                          min={0}
                          disabled={disabledScores}
                          className={styles.scoreInput}
                          value={draft.practicalMarks}
                          onChange={(e) =>
                            updateDraft(row.candidate_id, { practicalMarks: e.target.value })
                          }
                          aria-label={`Practical marks for ${row.student_name}`}
                        />
                      </td>
                      <td className={styles.numCol}>
                        <Input
                          type="number"
                          step={0.5}
                          min={0}
                          disabled={disabledScores}
                          className={styles.scoreInput}
                          value={draft.internalMarks}
                          onChange={(e) =>
                            updateDraft(row.candidate_id, { internalMarks: e.target.value })
                          }
                          aria-label={`Internal marks for ${row.student_name}`}
                        />
                      </td>
                      <td>
                        <Input
                          value={draft.remarks}
                          disabled={Boolean(exam?.is_locked)}
                          className={styles.remarksInput}
                          onChange={(e) => updateDraft(row.candidate_id, { remarks: e.target.value })}
                          placeholder="Optional"
                          aria-label={`Remarks for ${row.student_name}`}
                        />
                      </td>
                      <td className={styles.actionCol}>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={row.id === null}
                          onClick={() => setCorrecting(row)}
                          title={row.id === null ? 'Save marks first to enable corrections' : 'Correct saved mark'}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CorrectMarkDrawer
        open={Boolean(correcting)}
        onOpenChange={(open) => {
          if (!open) setCorrecting(null);
        }}
        mark={correcting}
        maxMarks={activeSubject?.max_marks ?? null}
        apiConfigured={apiConfigured}
      />
    </div>
  );
}
