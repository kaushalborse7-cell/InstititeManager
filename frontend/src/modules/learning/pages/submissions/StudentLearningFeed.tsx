import * as React from 'react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { formatShortDate } from '@/utils/formatters';
import { SubmissionFormDrawer } from '../../components/homework/SubmissionFormDrawer';
import {
  getApiErrorMessage,
  getSubmissionStatusMeta,
} from '../../components/shared/learningFormatters';
import { useStudentLearningDashboard } from '../../hooks/useLearning';
import type { StudentDashboardAssignment } from '../../types/learning.types';
import styles from './StudentLearningFeed.module.css';

export function StudentLearningFeed({
  isStudent,
  apiConfigured,
}: {
  isStudent: boolean;
  apiConfigured: boolean;
}) {
  const dashQuery = useStudentLearningDashboard(apiConfigured && isStudent);
  const [submitTarget, setSubmitTarget] = React.useState<{ id: number; title: string } | null>(null);

  if (!isStudent) {
    return (
      <EmptyState
        title="Open submissions from Homework"
        description="Teachers and Admins can review student submissions directly from each assignment row in the Homework tab."
      />
    );
  }

  if (dashQuery.isError) {
    return (
      <ErrorState
        title="Could not load student submissions feed"
        description={getApiErrorMessage(dashQuery.error, 'Unable to fetch student dashboard feed.')}
        onRetry={() => void dashQuery.refetch()}
      />
    );
  }

  const data = dashQuery.data?.data;
  const assignments = data?.upcomingAssignments ?? [];

  type TableRow = Omit<StudentDashboardAssignment, 'id'> & { id: string; assignmentIdNum: number };
  const rows: TableRow[] = assignments.map((a) => ({
    ...a,
    id: `${a.id}-${a.enrollment_id}`,
    assignmentIdNum: a.id,
  }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'title',
      header: 'Assignment',
      render: (row) => (
        <div>
          <div className="font-medium text-text-primary">{row.title}</div>
          <div className="text-xs text-text-muted">
            {row.batch_name} · {row.subject_name}
          </div>
        </div>
      ),
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (row) => <span className="tabular-nums">{formatShortDate(row.due_at)}</span>,
    },
    {
      key: 'status',
      header: 'Submission Status',
      render: (row) => {
        const meta = getSubmissionStatusMeta(row.submission_lifecycle);
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'marks',
      header: 'Marks',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {row.marks !== null ? `${row.marks}/${row.max_marks}` : row.is_ungraded ? 'Ungraded' : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) =>
        row.submission_lifecycle !== 'reviewed' && row.status === 'published' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSubmitTarget({ id: row.assignmentIdNum, title: row.title })}
          >
            {row.submission_id ? 'Update / Resubmit' : 'Submit'}
          </Button>
        ) : (
          <span className="text-xs text-text-muted">—</span>
        ),
    },
  ];

  return (
    <div className={styles.container}>
      {data && (
        <div className={styles.statsRow}>
          <div className={styles.statChip}>
            Pending / Returned: <strong>{data.pendingOrOverdueCount}</strong>
          </div>
          <div className={styles.statChip}>
            Recent Materials: <strong>{data.recentMaterials.length}</strong>
          </div>
          <div className={styles.statChip}>
            Recent Doubts: <strong>{data.recentDoubts.length}</strong>
          </div>
        </div>
      )}

      <DataTable<TableRow>
        columns={columns}
        data={rows}
        isLoading={apiConfigured && dashQuery.isLoading}
        emptyTitle="No upcoming assignments"
        emptyDescription="Published assignments for your active enrollments will appear here."
      />

      <SubmissionFormDrawer
        open={submitTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSubmitTarget(null);
        }}
        assignmentId={submitTarget?.id ?? null}
        assignmentTitle={submitTarget?.title}
      />
    </div>
  );
}
