import * as React from 'react';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { formatShortDate, formatTimeInInstituteTZ } from '@/utils/formatters';
import { useAssignment, useAssignmentStatusAction } from '../../hooks/useLearning';
import type { Assignment } from '../../types/learning.types';
import {
  getApiErrorMessage,
  getAssignmentStatusMeta,
  isSafeHttpUrl,
} from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './AssignmentDetailsDrawer.module.css';

interface AssignmentDetailsDrawerProps {
  assignmentId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canWrite: boolean;
  isStudent: boolean;
  onEdit: (a: Assignment) => void;
  onOpenSubmissions: (a: Assignment) => void;
  onSubmitWork: (a: Assignment) => void;
}

export function AssignmentDetailsDrawer({
  assignmentId,
  open,
  onOpenChange,
  canWrite,
  isStudent,
  onEdit,
  onOpenSubmissions,
  onSubmitWork,
}: AssignmentDetailsDrawerProps) {
  const detailQuery = useAssignment(assignmentId, open);
  const actionMutation = useAssignmentStatusAction();
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const assignment = detailQuery.data?.data;
  const meta = assignment ? getAssignmentStatusMeta(assignment.effective_status) : null;

  const runAction = async (action: 'publish' | 'archive' | 'unarchive' | 'delete') => {
    if (!assignment) return;
    try {
      await actionMutation.mutateAsync({ id: assignment.id, action });
      notifySuccess(
        action === 'delete' ? 'Assignment deleted' : `Assignment ${action}d`,
      );
      setConfirmDelete(false);
      if (action === 'delete') onOpenChange(false);
    } catch (err) {
      notifyError('Action failed', getApiErrorMessage(err, `Unable to ${action} assignment.`));
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={onOpenChange}
        size="md"
        title={assignment?.title ?? 'Assignment Details'}
        description={
          assignment ? `${assignment.batch_name} · ${assignment.subject_name}` : undefined
        }
        footer={
          <div className={styles.footerActions}>
            {isStudent && assignment && assignment.effective_status === 'published' && (
              <Button size="sm" onClick={() => onSubmitWork(assignment)}>
                Submit Homework
              </Button>
            )}
            {canWrite && assignment && (
              <>
                <Button variant="secondary" size="sm" onClick={() => onOpenSubmissions(assignment)}>
                  View Submissions
                </Button>
                <Button variant="outline" size="sm" onClick={() => onEdit(assignment)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                {assignment.effective_status === 'draft' && (
                  <Button
                    size="sm"
                    isLoading={actionMutation.isPending}
                    onClick={() => void runAction('publish')}
                  >
                    Publish
                  </Button>
                )}
                {!assignment.is_archived ? (
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={actionMutation.isPending}
                    onClick={() => void runAction('archive')}
                  >
                    Archive
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={actionMutation.isPending}
                    onClick={() => void runAction('unarchive')}
                  >
                    Unarchive
                  </Button>
                )}
                <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        }
      >
        {detailQuery.isLoading && <p className="text-sm text-text-muted">Loading assignment…</p>}
        {assignment && (
          <dl className={styles.list}>
            <div className={styles.item}>
              <dt className={styles.label}>Status</dt>
              <dd>{meta && <StatusBadge label={meta.label} tone={meta.tone} />}</dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Due Date</dt>
              <dd className={`${styles.value} tabular-nums`}>
                {formatShortDate(assignment.due_at)} · {formatTimeInInstituteTZ(assignment.due_at)}
              </dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Marks</dt>
              <dd className={styles.value}>
                {assignment.is_ungraded ? 'Ungraded' : `${assignment.max_marks} marks`}
              </dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Late Submission</dt>
              <dd className={styles.value}>
                {assignment.allow_late_submission ? 'Allowed' : 'Not allowed'}
              </dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Instructions</dt>
              <dd className={styles.value}>{assignment.instructions || '—'}</dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Attachments</dt>
              <dd className={styles.value}>
                {assignment.attachments.length === 0
                  ? '—'
                  : assignment.attachments.map((att, idx) => {
                      const url = (att as { fileUrl?: string })?.fileUrl;
                      return isSafeHttpUrl(url) ? (
                        <a
                          key={idx}
                          href={url as string}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.link}
                        >
                          Attachment {idx + 1}{' '}
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <span key={idx}>Attachment {idx + 1}</span>
                      );
                    })}
              </dd>
            </div>
          </dl>
        )}
      </SideDrawer>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete assignment?"
        description="This soft-deletes the assignment from active listings."
        confirmLabel="Delete"
        destructive
        onConfirm={() => void runAction('delete')}
      />
    </>
  );
}
