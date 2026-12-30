import * as React from 'react';
import { CalendarPlus, CheckCircle2, Lock, Pencil, Send, Unlock, Users } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageLoader } from '@/components/feedback/Loading';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import {
  formatDateTime,
  getApiErrorMessage,
  getExamStatusMeta,
  getWorkflowStateMeta,
} from '../shared/examFormatters';
import { useExam, useExamWorkflow } from '../../hooks/useExaminations';
import type {
  Examination,
  ExamSubject,
  WorkflowAction,
} from '../../types/examinations.types';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './ExamDetailsDrawer.module.css';

interface ExamDetailsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examId: number | null;
  isAdmin: boolean;
  canManage: boolean;
  apiConfigured: boolean;
  onEditExam: (exam: Examination) => void;
  onScheduleSubject: (examId: number, subject: ExamSubject | null) => void;
  onOpenCandidates: (exam: Examination) => void;
}

export function ExamDetailsDrawer({
  open,
  onOpenChange,
  examId,
  isAdmin,
  canManage,
  apiConfigured,
  onEditExam,
  onScheduleSubject,
  onOpenCandidates,
}: ExamDetailsDrawerProps) {
  const examQuery = useExam(examId, open && apiConfigured);
  const workflowMutation = useExamWorkflow();
  const [confirmAction, setConfirmAction] = React.useState<WorkflowAction | null>(null);

  const exam = examQuery.data?.data;

  const runWorkflow = async (action: WorkflowAction) => {
    if (!exam) return;
    try {
      await workflowMutation.mutateAsync({ examId: exam.id, payload: { action } });
      notifySuccess('Workflow updated', `Examination action "${action}" completed.`);
    } catch (err) {
      notifyError(
        'Workflow action failed',
        getApiErrorMessage(err, `Unable to execute "${action}".`),
      );
    } finally {
      setConfirmAction(null);
    }
  };

  const confirmCopy: Record<WorkflowAction, { title: string; desc: string; label: string; destructive: boolean }> = {
    verify: {
      title: 'Verify examination?',
      desc: 'Marks and schedule will be marked as verified before publication.',
      label: 'Verify Exam',
      destructive: false,
    },
    publish: {
      title: 'Publish examination results?',
      desc: 'Published results become visible to students via report cards. Verify all marks first.',
      label: 'Publish Results',
      destructive: false,
    },
    lock: {
      title: 'Lock examination?',
      desc: 'Locking prevents routine mark edits until an administrator unlocks the examination.',
      label: 'Lock Exam',
      destructive: true,
    },
    unlock: {
      title: 'Unlock examination?',
      desc: 'Unlocking re-enables authorised edits and corrections.',
      label: 'Unlock Exam',
      destructive: true,
    },
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={onOpenChange}
        size="summary"
        title={exam ? exam.title : 'Examination Details'}
        description={
          exam
            ? `${exam.exam_type_name} · ${exam.batch_name} (Batch #${exam.batch_id}) · Exam #${exam.id}`
            : undefined
        }
        footer={
          exam ? (
            <div className={styles.footer}>
              <div className={styles.footerLeft}>
                {canManage && (
                  <Button type="button" variant="outline" size="sm" onClick={() => onOpenCandidates(exam)}>
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Candidates
                  </Button>
                )}
                {isAdmin && (
                  <>
                    <Button type="button" variant="outline" size="sm" onClick={() => onEditExam(exam)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onScheduleSubject(exam.id, null)}
                    >
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Schedule Subject
                    </Button>
                  </>
                )}
              </div>
              {isAdmin && (
                <div className={styles.footerRight}>
                  {exam.workflow_state === 'draft' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setConfirmAction('verify')}
                      isLoading={workflowMutation.isPending}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify
                    </Button>
                  )}
                  {(exam.workflow_state === 'verified' || exam.workflow_state === 'draft') && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setConfirmAction('publish')}
                      isLoading={workflowMutation.isPending}
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Publish
                    </Button>
                  )}
                  {!exam.is_locked ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmAction('lock')}
                      isLoading={workflowMutation.isPending}
                    >
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Lock
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmAction('unlock')}
                      isLoading={workflowMutation.isPending}
                    >
                      <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                      Unlock
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : undefined
        }
      >
        {examQuery.isLoading ? (
          <PageLoader message="Loading examination details..." />
        ) : examQuery.isError ? (
          <ErrorState
            title="Unable to load examination"
            description={getApiErrorMessage(examQuery.error, 'Request failed.')}
            onRetry={() => void examQuery.refetch()}
          />
        ) : !exam ? (
          <EmptyState title="Examination not found" description="Select another examination to inspect." />
        ) : (
          <div className={styles.container}>
            <div className={styles.metaGrid}>
              <div className={styles.metaCard}>
                <span className={styles.metaLabel}>Status</span>
                <StatusBadge
                  tone={getExamStatusMeta(exam.status).tone}
                  label={getExamStatusMeta(exam.status).label}
                />
              </div>
              <div className={styles.metaCard}>
                <span className={styles.metaLabel}>Workflow State</span>
                <StatusBadge
                  tone={getWorkflowStateMeta(exam.workflow_state).tone}
                  label={getWorkflowStateMeta(exam.workflow_state).label}
                />
              </div>
              <div className={styles.metaCard}>
                <span className={styles.metaLabel}>Rounding Mode</span>
                <span className={styles.metaValue}>{exam.rounding_mode}</span>
              </div>
              <div className={styles.metaCard}>
                <span className={styles.metaLabel}>Lock Status</span>
                <span className={styles.metaValue}>{exam.is_locked ? 'Locked' : 'Unlocked'}</span>
              </div>
            </div>

            {(exam.verified_at || exam.locked_at) && (
              <div className={styles.auditRow}>
                {exam.verified_at && (
                  <span>
                    Verified: {formatDateTime(exam.verified_at)} (User #{exam.verified_by ?? '—'})
                  </span>
                )}
                {exam.locked_at && (
                  <span>
                    Locked: {formatDateTime(exam.locked_at)} (User #{exam.locked_by ?? '—'})
                  </span>
                )}
              </div>
            )}

            <div className={styles.subjectsSection}>
              <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>
                  Scheduled Subjects ({exam.subjects?.length ?? 0})
                </h3>
              </div>

              {!exam.subjects || exam.subjects.length === 0 ? (
                <EmptyState
                  title="No subjects scheduled yet"
                  description="Schedule subjects with marks limits, time slots, and optional rooms."
                />
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th>Schedule</th>
                        <th className={styles.numCol}>Max / Pass</th>
                        <th className={styles.numCol}>Weight</th>
                        <th>Room</th>
                        {isAdmin && <th className={styles.actionCol}>Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {exam.subjects.map((subj) => (
                        <tr key={subj.id}>
                          <td>
                            <div className={styles.primaryText}>{subj.subject_name}</div>
                            <div className={styles.subText}>
                              {subj.subject_code} · ES #{subj.id}
                            </div>
                          </td>
                          <td>
                            <div>{formatDateTime(subj.starts_at)}</div>
                            <div className={styles.subText}>{subj.duration_minutes} min</div>
                          </td>
                          <td className={styles.numCol}>
                            {subj.max_marks} / {subj.pass_marks}
                          </td>
                          <td className={styles.numCol}>{subj.weightage}</td>
                          <td>{subj.room_name ?? (subj.room_id ? `Room #${subj.room_id}` : '—')}</td>
                          {isAdmin && (
                            <td className={styles.actionCol}>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => onScheduleSubject(exam.id, subj)}
                              >
                                Edit
                              </Button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </SideDrawer>

      {confirmAction && (
        <ConfirmDialog
          open={Boolean(confirmAction)}
          onOpenChange={(isOpen) => {
            if (!isOpen) setConfirmAction(null);
          }}
          title={confirmCopy[confirmAction].title}
          description={confirmCopy[confirmAction].desc}
          confirmLabel={confirmCopy[confirmAction].label}
          destructive={confirmCopy[confirmAction].destructive}
          onConfirm={() => void runWorkflow(confirmAction)}
        />
      )}
    </>
  );
}
