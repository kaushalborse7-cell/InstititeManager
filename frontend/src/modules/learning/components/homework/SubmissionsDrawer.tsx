import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { formatShortDate } from '@/utils/formatters';
import { useSubmissions } from '../../hooks/useLearning';
import type {
  Assignment,
  HomeworkSubmission,
  SubmissionFilterStatus,
} from '../../types/learning.types';
import {
  getApiErrorMessage,
  getSubmissionStatusMeta,
  isSafeHttpUrl,
} from '../shared/learningFormatters';
import { ReviewSubmissionDrawer } from './ReviewSubmissionDrawer';
import styles from './SubmissionsDrawer.module.css';

interface SubmissionsDrawerProps {
  assignment: Assignment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SubmissionsDrawer({ assignment, open, onOpenChange }: SubmissionsDrawerProps) {
  const [statusFilter, setStatusFilter] = React.useState<SubmissionFilterStatus | 'all'>('all');
  const [reviewState, setReviewState] = React.useState<{
    submission: HomeworkSubmission;
    mode: 'grade' | 'return';
  } | null>(null);

  const subQuery = useSubmissions(
    assignment?.id ?? null,
    { page: 1, limit: 50, status: statusFilter === 'all' ? undefined : statusFilter },
    open && assignment !== null,
  );

  const data = subQuery.data?.data;

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={onOpenChange}
        size="summary"
        title={assignment ? `Submissions — ${assignment.title}` : 'Assignment Submissions'}
        description={
          assignment
            ? `${assignment.batch_name} · ${assignment.subject_name} · ${
                assignment.is_ungraded ? 'Ungraded' : `Max ${assignment.max_marks} marks`
              }`
            : undefined
        }
        footer={
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div className={styles.container}>
          {data && (
            <div className={styles.statsRow}>
              <div className={styles.statTile}>
                <div className={styles.statLabel}>Submitted</div>
                <div className={styles.statValue}>{data.summary.submitted}</div>
              </div>
              <div className={styles.statTile}>
                <div className={styles.statLabel}>Reviewed</div>
                <div className={styles.statValue}>{data.summary.reviewed}</div>
              </div>
              <div className={styles.statTile}>
                <div className={styles.statLabel}>Returned</div>
                <div className={styles.statValue}>{data.summary.returned}</div>
              </div>
              <div className={styles.statTile}>
                <div className={styles.statLabel}>Late</div>
                <div className={styles.statValue}>{data.summary.late}</div>
              </div>
            </div>
          )}

          <div className="max-w-[200px]">
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as SubmissionFilterStatus | 'all')}
            >
              <SelectTrigger aria-label="Filter submissions by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="returned">Returned</SelectItem>
                <SelectItem value="late">Late</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {subQuery.isError ? (
            <ErrorState
              title="Could not load submissions"
              description={getApiErrorMessage(subQuery.error, 'Unable to load submissions.')}
              onRetry={() => void subQuery.refetch()}
            />
          ) : subQuery.isLoading ? (
            <p className="text-sm text-text-muted">Loading submissions…</p>
          ) : !data || data.items.length === 0 ? (
            <EmptyState compact title="No submissions yet" description="Student submissions will appear here." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    <th scope="col">Attempt</th>
                    <th scope="col">Submitted</th>
                    <th scope="col">Status</th>
                    <th scope="col">Marks</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((sub) => {
                    const meta = getSubmissionStatusMeta(sub.lifecycle_status);
                    return (
                      <tr key={sub.id}>
                        <td>
                          <div className="font-medium">{sub.student_name}</div>
                          <div className="text-xs text-text-muted">{sub.admission_number}</div>
                        </td>
                        <td className="tabular-nums">#{sub.attempt}</td>
                        <td className="tabular-nums">{formatShortDate(sub.submitted_at)}</td>
                        <td>
                          <StatusBadge label={meta.label} tone={meta.tone} />
                        </td>
                        <td className="tabular-nums">{sub.marks ?? '—'}</td>
                        <td>
                          <div className={styles.rowActions}>
                            {isSafeHttpUrl(sub.file_url) && (
                              <Button variant="ghost" size="sm" asChild>
                                <a href={sub.file_url as string} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setReviewState({ submission: sub, mode: 'grade' })}
                            >
                              Grade
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setReviewState({ submission: sub, mode: 'return' })}
                            >
                              Return
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </SideDrawer>

      <ReviewSubmissionDrawer
        open={reviewState !== null}
        onOpenChange={(o) => {
          if (!o) setReviewState(null);
        }}
        submission={reviewState?.submission ?? null}
        mode={reviewState?.mode ?? 'grade'}
        isUngraded={assignment?.is_ungraded ?? false}
        maxMarks={assignment?.max_marks ?? 10}
      />
    </>
  );
}
