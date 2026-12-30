import * as React from 'react';
import { RefreshCw, UserCheck } from 'lucide-react';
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
  useCandidates,
  useGenerateCandidates,
  useUpdateCandidateEligibility,
} from '../../hooks/useExaminations';
import { candidateEligibilityFormSchema } from '../../schemas/examinations.schema';
import type { EligibilityStatus, ExamCandidate } from '../../types/examinations.types';
import { getApiErrorMessage, getEligibilityMeta } from '../shared/examFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './CandidatesDrawer.module.css';

interface CandidatesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examId: number | null;
  examTitle?: string;
  isAdmin: boolean;
  canManage: boolean;
  apiConfigured: boolean;
}

export function CandidatesDrawer({
  open,
  onOpenChange,
  examId,
  examTitle,
  isAdmin,
  canManage,
  apiConfigured,
}: CandidatesDrawerProps) {
  const candidatesQuery = useCandidates(examId, open && apiConfigured);
  const generateMutation = useGenerateCandidates();
  const updateMutation = useUpdateCandidateEligibility();

  const [minAttendance, setMinAttendance] = React.useState('');
  const [editing, setEditing] = React.useState<ExamCandidate | null>(null);
  const [eligStatus, setEligStatus] = React.useState<EligibilityStatus>('eligible');
  const [reason, setReason] = React.useState('');
  const [formError, setFormError] = React.useState('');

  React.useEffect(() => {
    if (!open) {
      setEditing(null);
      setReason('');
      setFormError('');
      setMinAttendance('');
    }
  }, [open]);

  const handleGenerate = async () => {
    if (!examId) return;
    let parsedMin: number | undefined;
    if (minAttendance.trim()) {
      const n = Number(minAttendance);
      if (Number.isNaN(n) || n < 0 || n > 100) {
        notifyError('Invalid attendance threshold', 'Enter a percentage between 0 and 100.');
        return;
      }
      parsedMin = n;
    }

    try {
      const res = await generateMutation.mutateAsync({ examId, minAttendancePercent: parsedMin });
      notifySuccess('Candidates generated', `${res.data.length} candidate(s) available.`);
    } catch (err) {
      notifyError(
        'Failed to generate candidates',
        getApiErrorMessage(err, 'Unable to generate candidate list.'),
      );
    }
  };

  const openEdit = (candidate: ExamCandidate) => {
    setEditing(candidate);
    setEligStatus(candidate.eligibility_status);
    setReason(candidate.reason ?? '');
    setFormError('');
  };

  const handleSaveEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examId || !editing) return;
    const parsed = candidateEligibilityFormSchema.safeParse({
      eligibilityStatus: eligStatus,
      reason,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid eligibility update');
      return;
    }
    setFormError('');
    try {
      await updateMutation.mutateAsync({
        examId,
        candidateId: editing.id,
        payload: {
          eligibilityStatus: parsed.data.eligibilityStatus,
          reason: parsed.data.reason,
        },
      });
      notifySuccess('Eligibility updated', `Updated status for ${editing.student_name}.`);
      setEditing(null);
    } catch (err) {
      notifyError(
        'Failed to update eligibility',
        getApiErrorMessage(err, 'Could not update candidate eligibility.'),
      );
    }
  };

  const candidates = candidatesQuery.data?.data ?? [];

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="summary"
      title={examTitle ? `Candidates — ${examTitle}` : 'Exam Candidates'}
      description="View candidate eligibility, attendance percentage, and generate or override statuses."
    >
      <div className={styles.container}>
        {isAdmin && examId !== null && (
          <div className={styles.generateBar}>
            <div className={styles.generateInputWrap}>
              <FormField
                label="Min Attendance % (Optional)"
                id="cand-min-attendance"
                helperText="Leave blank to generate without an attendance cutoff."
              >
                <Input
                  id="cand-min-attendance"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={minAttendance}
                  onChange={(e) => setMinAttendance(e.target.value)}
                  placeholder="e.g. 75"
                />
              </FormField>
            </div>
            <Button
              type="button"
              onClick={() => void handleGenerate()}
              isLoading={generateMutation.isPending}
              disabled={!apiConfigured}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Generate Candidates
            </Button>
          </div>
        )}

        {editing && (
          <form
            className={styles.editCard}
            onSubmit={(e) => void handleSaveEligibility(e)}
            noValidate
          >
            <div className={styles.editHeader}>
              <span className={styles.editTitle}>
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                Update Eligibility — {editing.student_name} ({editing.admission_number})
              </span>
            </div>
            <div className={styles.editGrid}>
              <FormField label="Status" id="cand-elig-status" required>
                <Select
                  value={eligStatus}
                  onValueChange={(v) => setEligStatus(v as EligibilityStatus)}
                >
                  <SelectTrigger id="cand-elig-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="eligible">Eligible</SelectItem>
                    <SelectItem value="exempted">Exempted</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                    <SelectItem value="rescheduled">Rescheduled</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Reason" id="cand-elig-reason" required error={formError}>
                <Input
                  id="cand-elig-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for eligibility change"
                  maxLength={500}
                />
              </FormField>
            </div>
            <div className={styles.editActions}>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={updateMutation.isPending}>
                Save Eligibility
              </Button>
            </div>
          </form>
        )}

        {candidatesQuery.isLoading ? (
          <PageLoader message="Loading candidates..." />
        ) : candidatesQuery.isError ? (
          <ErrorState
            title="Unable to load candidates"
            description={getApiErrorMessage(candidatesQuery.error, 'Request failed.')}
            onRetry={() => void candidatesQuery.refetch()}
          />
        ) : candidates.length === 0 ? (
          <EmptyState
            title="No candidates found"
            description="Generate candidates from enrolled batch students to prepare marks entry."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Status</th>
                  <th className={styles.numCol}>Attendance</th>
                  <th>Reason</th>
                  {canManage && <th className={styles.actionCol}>Action</th>}
                </tr>
              </thead>
              <tbody>
                {candidates.map((c) => {
                  const meta = getEligibilityMeta(c.eligibility_status);
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className={styles.primaryText}>{c.student_name}</div>
                        <div className={styles.subText}>
                          {c.admission_number} · ID #{c.student_id}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={meta.tone} label={meta.label} />
                      </td>
                      <td className={styles.numCol}>
                        {c.attendance_percent !== null ? `${c.attendance_percent.toFixed(1)}%` : '—'}
                      </td>
                      <td className={styles.reasonCell}>{c.reason || '—'}</td>
                      {canManage && (
                        <td className={styles.actionCol}>
                          <Button type="button" variant="outline" size="sm" onClick={() => openEdit(c)}>
                            Edit
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SideDrawer>
  );
}
