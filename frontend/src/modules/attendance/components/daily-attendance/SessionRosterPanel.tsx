import * as React from 'react';
import { ArrowLeft, CheckCircle2, Save } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { ConfirmDialog } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ApiErrorResponse } from '@/types/common';
import { cn } from '@/utils/cn';
import { formatShortDate, formatTimeInInstituteTZ } from '@/utils/formatters';
import { useFinalizeSession, useSaveDraft, useSessionRoster } from '../../hooks/useAttendance';
import { saveDraftSchema } from '../../schemas/attendance.schema';
import type { AttendanceMarkStatus, DraftMarkItem } from '../../types/attendance.types';
import {
  getApiErrorMessage,
  getMarkStatusMeta,
  getSessionStatusMeta,
  localDateTimeToUtcIso,
  utcIsoToLocalDateTimeInput,
} from '../shared/attendanceFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './SessionRosterPanel.module.css';

interface EditableRowState {
  status: AttendanceMarkStatus | '';
  arrivalAtLocal: string;
  remarks: string;
}

const SEGMENT_OPTIONS: Array<{
  value: AttendanceMarkStatus;
  label: string;
  activeClass: string;
}> = [
  { value: 'present', label: 'Present', activeClass: styles.segPresentActive },
  { value: 'absent', label: 'Absent', activeClass: styles.segAbsentActive },
  { value: 'late', label: 'Late', activeClass: styles.segLateActive },
  { value: 'leave', label: 'Leave', activeClass: styles.segLeaveActive },
  { value: 'excused', label: 'Excused', activeClass: styles.segLeaveActive },
];

interface SessionRosterPanelProps {
  sessionId: number;
  canWrite: boolean;
  onBack: () => void;
}

export function SessionRosterPanel({ sessionId, canWrite, onBack }: SessionRosterPanelProps) {
  const rosterQuery = useSessionRoster(sessionId);
  const saveDraftMutation = useSaveDraft(sessionId);
  const finalizeMutation = useFinalizeSession(sessionId);

  const [rows, setRows] = React.useState<Record<number, EditableRowState>>({});
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = React.useState(false);

  const data = rosterQuery.data?.data;

  React.useEffect(() => {
    if (!data) return;
    const initial: Record<number, EditableRowState> = {};
    for (const student of data.roster) {
      initial[student.enrollmentId] = {
        status: (student.status as AttendanceMarkStatus | null) ?? '',
        arrivalAtLocal: utcIsoToLocalDateTimeInput(student.arrivalAt),
        remarks: student.remarks ?? '',
      };
    }
    setRows(initial);
    setActionError(null);
  }, [data]);

  const isDraft = data?.session.status === 'draft';
  const editable = canWrite && isDraft;

  const counts = React.useMemo(() => {
    const summary = { total: data?.roster.length ?? 0, present: 0, absent: 0, late: 0, leave: 0, unmarked: 0 };
    for (const student of data?.roster ?? []) {
      const s = rows[student.enrollmentId]?.status ?? '';
      if (s === 'present') summary.present += 1;
      else if (s === 'absent') summary.absent += 1;
      else if (s === 'late') summary.late += 1;
      else if (s === 'leave' || s === 'excused') summary.leave += 1;
      else summary.unmarked += 1;
    }
    return summary;
  }, [data, rows]);

  const buildRecordsPayload = (): DraftMarkItem[] => {
    if (!data) return [];
    const records: DraftMarkItem[] = [];
    for (const student of data.roster) {
      const state = rows[student.enrollmentId];
      if (!state || !state.status) continue;
      records.push({
        enrollmentId: student.enrollmentId,
        status: state.status,
        arrivalAt: state.arrivalAtLocal ? localDateTimeToUtcIso(state.arrivalAtLocal) : null,
        remarks: state.remarks.trim() ? state.remarks.trim() : null,
      });
    }
    return records;
  };

  const handleSaveDraft = async () => {
    setActionError(null);
    const records = buildRecordsPayload();
    const parsed = saveDraftSchema.safeParse({ records });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Please mark at least one student.';
      setActionError(msg);
      notifyError('Cannot save draft', msg);
      return;
    }

    try {
      await saveDraftMutation.mutateAsync(parsed.data);
      notifySuccess('Draft saved', `Saved ${records.length} attendance mark(s).`);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Failed to save attendance draft.';
      setActionError(msg);
      notifyError('Failed to save draft', msg);
    }
  };

  const handleFinalize = async () => {
    setActionError(null);
    const records = buildRecordsPayload();
    try {
      const result = await finalizeMutation.mutateAsync(
        records.length > 0 ? { records } : undefined,
      );
      const info = result.data;
      notifySuccess(
        'Session finalized',
        info.outboundMessagingEnabled
          ? `Absence alerts queued with a ${info.absenceAlertDelayMinutes} min delay.`
          : `Outbound WhatsApp alerts are disabled (delay rule: ${info.absenceAlertDelayMinutes} min).`,
      );
      setConfirmFinalizeOpen(false);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Failed to finalize attendance session.';
      setActionError(msg);
      notifyError('Failed to finalize session', msg);
      setConfirmFinalizeOpen(false);
    }
  };

  if (rosterQuery.isLoading) {
    return <TableSkeleton rows={6} columns={5} />;
  }

  if (rosterQuery.isError) {
    return (
      <div className={styles.panel}>
        <div className={styles.header}>
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Sessions
          </Button>
        </div>
        <div className="p-5">
          <ErrorState
            title="Could not load session roster"
            description={getApiErrorMessage(
              rosterQuery.error,
              'Unable to fetch the roster for this session.',
            )}
            onRetry={() => void rosterQuery.refetch()}
          />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const sessionMeta = getSessionStatusMeta(data.session.status);

  return (
    <section className={styles.panel} aria-label={`Session #${data.session.id} Roster`}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>
              {data.session.batch_name}
              {data.session.subject_name ? ` — ${data.session.subject_name}` : ''}
            </h2>
            <StatusBadge label={sessionMeta.label} tone={sessionMeta.tone} />
            <StatusBadge
              label={data.session.session_type === 'lecture' ? 'Lecture' : 'Daily'}
              tone="info"
              withDot={false}
            />
          </div>
          <p className={styles.meta}>
            Session #{data.session.id} · Date: {formatShortDate(data.session.local_date)}
            {data.session.starts_at ? ` · ${formatTimeInInstituteTZ(data.session.starts_at)}` : ''}
            {data.session.lecture_id ? ` · Lecture #${data.session.lecture_id}` : ''} · Version{' '}
            {data.session.version}
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Sessions
          </Button>
        </div>
      </div>

      <div className={styles.statsStrip} aria-label="Roster counts">
        <span className={styles.statChip}>
          Total: <strong>{counts.total}</strong>
        </span>
        <span className={styles.statChip}>
          Present: <strong>{counts.present}</strong>
        </span>
        <span className={styles.statChip}>
          Absent: <strong>{counts.absent}</strong>
        </span>
        <span className={styles.statChip}>
          Late: <strong>{counts.late}</strong>
        </span>
        <span className={styles.statChip}>
          Leave: <strong>{counts.leave}</strong>
        </span>
        <span className={styles.statChip}>
          Unmarked: <strong>{counts.unmarked}</strong>
        </span>
      </div>

      {(actionError || (!isDraft && canWrite)) && (
        <div className={styles.notice}>
          {actionError ? (
            <InlineAlert variant="danger" title="Attendance action failed">
              {actionError}
            </InlineAlert>
          ) : (
            <InlineAlert variant="info">
              This session is{' '}
              <strong>
                {data.session.status === 'submitted' ? 'finalized' : data.session.status}
              </strong>
              . To update individual finalized marks, use the Correction action in the Attendance
              Register.
            </InlineAlert>
          )}
        </div>
      )}

      {data.roster.length === 0 ? (
        <EmptyState
          title="No students on this roster"
          description="No active enrollments were returned by the backend for this session."
        />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Approved Leave</th>
                <th scope="col">Status</th>
                <th scope="col">Arrival Time</th>
                <th scope="col">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {data.roster.map((student) => {
                const state = rows[student.enrollmentId] ?? {
                  status: '',
                  arrivalAtLocal: '',
                  remarks: '',
                };
                const statusBadge = getMarkStatusMeta(student.status);

                return (
                  <tr key={student.enrollmentId}>
                    <td>
                      <div className={styles.studentName}>{student.studentName}</div>
                      <div className={styles.subText}>
                        {student.admissionNumber} · Enr #{student.enrollmentId}
                      </div>
                    </td>
                    <td>
                      {student.hasApprovedLeave ? (
                        <div className={styles.leaveBadgeWrap}>
                          <StatusBadge label="Approved Leave" tone="info" />
                          {student.approvedLeaveReason && (
                            <span className={styles.subText}>{student.approvedLeaveReason}</span>
                          )}
                        </div>
                      ) : (
                        <span className={styles.subText}>—</span>
                      )}
                    </td>
                    <td>
                      {editable ? (
                        <div
                          className={styles.segmented}
                          role="group"
                          aria-label={`Status for ${student.studentName}`}
                        >
                          {SEGMENT_OPTIONS.map((opt) => {
                            const selected = state.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={selected}
                                className={cn(styles.segBtn, selected && opt.activeClass)}
                                onClick={() =>
                                  setRows((prev) => ({
                                    ...prev,
                                    [student.enrollmentId]: {
                                      ...prev[student.enrollmentId],
                                      status: opt.value,
                                    },
                                  }))
                                }
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <StatusBadge label={statusBadge.label} tone={statusBadge.tone} />
                      )}
                    </td>
                    <td>
                      {editable ? (
                        <Input
                          type="datetime-local"
                          aria-label={`Arrival time for ${student.studentName}`}
                          className={styles.arrivalInput}
                          value={state.arrivalAtLocal}
                          onChange={(e) =>
                            setRows((prev) => ({
                              ...prev,
                              [student.enrollmentId]: {
                                ...prev[student.enrollmentId],
                                arrivalAtLocal: e.target.value,
                              },
                            }))
                          }
                        />
                      ) : (
                        <span className="tabular-nums">
                          {student.arrivalAt ? formatTimeInInstituteTZ(student.arrivalAt) : '—'}
                        </span>
                      )}
                    </td>
                    <td>
                      {editable ? (
                        <Input
                          type="text"
                          maxLength={500}
                          aria-label={`Remarks for ${student.studentName}`}
                          placeholder="Optional remarks"
                          className={styles.remarksInput}
                          value={state.remarks}
                          onChange={(e) =>
                            setRows((prev) => ({
                              ...prev,
                              [student.enrollmentId]: {
                                ...prev[student.enrollmentId],
                                remarks: e.target.value,
                              },
                            }))
                          }
                        />
                      ) : (
                        <span>{student.remarks || '—'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editable && data.roster.length > 0 && (
        <div className={styles.footerBar}>
          <span className={styles.footerInfo}>
            Marked {counts.total - counts.unmarked} of {counts.total} students. &ldquo;Excused&rdquo;
            is stored as &ldquo;leave&rdquo; by the backend.
          </span>
          <div className={styles.footerActions}>
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveDraft}
              isLoading={saveDraftMutation.isPending}
              loadingText="Saving..."
              disabled={finalizeMutation.isPending}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Draft
            </Button>
            <Button
              type="button"
              onClick={() => setConfirmFinalizeOpen(true)}
              disabled={saveDraftMutation.isPending || finalizeMutation.isPending}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Finalize Attendance
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmFinalizeOpen}
        onOpenChange={setConfirmFinalizeOpen}
        title="Finalize attendance session?"
        description="Finalizing locks the draft and triggers eligible absence alert events according to backend settings. Future edits must go through the correction endpoint."
        confirmLabel="Finalize Session"
        onConfirm={() => void handleFinalize()}
      />
    </section>
  );
}
