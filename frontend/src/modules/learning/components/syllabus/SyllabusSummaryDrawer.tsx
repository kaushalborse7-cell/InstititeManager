import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { formatPercentage } from '@/utils/formatters';
import { useSyllabusSummary } from '../../hooks/useLearning';
import { getApiErrorMessage } from '../shared/learningFormatters';
import styles from './SyllabusSummaryDrawer.module.css';

interface SyllabusSummaryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjectId?: number;
}

export function SyllabusSummaryDrawer({
  open,
  onOpenChange,
  subjectId,
}: SyllabusSummaryDrawerProps) {
  const summaryQuery = useSyllabusSummary(subjectId, open);
  const subjects = summaryQuery.data?.data.subjects ?? [];

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="batch-summary"
      title="Syllabus Completion Summary"
      description="Backend-calculated topic completion across subjects and chapters."
      footer={
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      }
    >
      {summaryQuery.isError ? (
        <ErrorState
          title="Could not load syllabus summary"
          description={getApiErrorMessage(summaryQuery.error, 'Unable to load summary.')}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : summaryQuery.isLoading ? (
        <p className="text-sm text-text-muted">Loading summary…</p>
      ) : subjects.length === 0 ? (
        <EmptyState
          compact
          title="No syllabus progress data"
          description="Add chapters and topics to track syllabus completion."
        />
      ) : (
        <div className={styles.list}>
          {subjects.map((sub) => (
            <section key={sub.subjectId} className={styles.subjectCard}>
              <div className={styles.subjectHeader}>
                <h3 className="text-sm font-semibold text-text-primary">
                  {sub.subjectName}{' '}
                  <span className="text-xs font-normal text-text-muted">(#{sub.subjectId})</span>
                </h3>
                <span className="tabular-nums text-sm font-semibold text-primary">
                  {formatPercentage(sub.completionPercent, 1)}
                </span>
              </div>
              <p className="text-xs text-text-muted">
                {sub.taughtTopics} taught · {sub.inProgressTopics} in progress · {sub.totalTopics}{' '}
                total topics
              </p>
              <div className={styles.track} aria-hidden="true">
                <div
                  className={styles.fill}
                  style={{ width: `${Math.min(100, Math.max(0, sub.completionPercent))}%` }}
                />
              </div>
              <div className={styles.chapters}>
                {sub.chapters.map((ch) => (
                  <div key={ch.chapterId} className={styles.chapterRow}>
                    <span>
                      {ch.sequence}. {ch.chapterName}
                    </span>
                    <span className="tabular-nums text-text-secondary">
                      {ch.taughtTopics}/{ch.totalTopics} ({formatPercentage(ch.completionPercent, 0)})
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </SideDrawer>
  );
}
