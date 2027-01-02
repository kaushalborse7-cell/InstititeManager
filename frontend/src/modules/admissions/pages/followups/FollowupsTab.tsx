import * as React from 'react';
import { Check, Plus, X } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useFollowups, useUpdateFollowup } from '../../hooks/useAdmissions';
import type { FollowupStatus } from '../../types/admissions.types';
import { followupStatusTone, formatIstDateTime, humanizeLabel } from '../../components/shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { FollowupFormDrawer } from '../../components/followups/FollowupFormDrawer';
import styles from '../AdmissionsPage.module.css';

interface FollowupsTabProps {
  apiConfigured: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
  defaultEnquiryId?: number | null;
}

export function FollowupsTab({
  apiConfigured,
  createOpen,
  onCreateOpenChange,
  defaultEnquiryId,
}: FollowupsTabProps) {
  const [status, setStatus] = React.useState<FollowupStatus | undefined>();
  const [overdueOnly, setOverdueOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const { data, isLoading, isError, error, refetch } = useFollowups(
    { status, overdueOnly: overdueOnly || undefined, page, limit: 10 },
    apiConfigured,
  );
  const updateMut = useUpdateFollowup();

  const items = data?.data ?? [];
  const meta = data?.meta ?? {};
  const totalPages = meta.totalPages ?? 1;

  const markStatus = async (id: number, next: FollowupStatus) => {
    try {
      await updateMut.mutateAsync({ followupId: id, payload: { status: next } });
      notifySuccess('Follow-up updated', `Marked follow-up #${id} as ${next}.`);
    } catch (err) {
      notifyError('Failed to update follow-up', err);
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.glassCard}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            {(
              [
                [undefined, 'All'],
                ['pending', 'Pending'],
                ['completed', 'Completed'],
                ['cancelled', 'Cancelled'],
              ] as const
            ).map(([val, label]) => (
              <Button
                key={label}
                type="button"
                size="sm"
                variant={status === val && !overdueOnly ? 'primary' : 'outline'}
                onClick={() => {
                  setStatus(val);
                  setOverdueOnly(false);
                  setPage(1);
                }}
              >
                {label}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={overdueOnly ? 'destructive' : 'outline'}
              onClick={() => {
                setOverdueOnly((v) => !v);
                setStatus(undefined);
                setPage(1);
              }}
            >
              Overdue Only
            </Button>
          </div>
          <div className={styles.toolbarRight}>
            <Button
              type="button"
              size="sm"
              disabled={!apiConfigured}
              onClick={() => onCreateOpenChange(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Schedule Follow-up
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={5} columns={6} />
          </div>
        ) : isError ? (
          <div className="p-4">
            <ErrorState
              title="Unable to load follow-ups"
              description={
                error && typeof error === 'object' && 'message' in error
                  ? String((error as { message: string }).message)
                  : undefined
              }
              onRetry={() => void refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No follow-ups found"
            description="No scheduled follow-ups match the current filter."
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Enquiry</th>
                    <th>Owner</th>
                    <th>Due At (IST)</th>
                    <th>Remarks</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((f) => (
                    <tr key={f.id} className={f.is_overdue ? styles.overdueRow : undefined}>
                      <td className={styles.mono}>#{f.id}</td>
                      <td>
                        <div className="font-medium">
                          #{f.enquiry_id} · {f.enquiry_name}
                        </div>
                        <div className={styles.muted}>Enquiry: {humanizeLabel(f.enquiry_status)}</div>
                      </td>
                      <td>{f.owner_name}</td>
                      <td className={styles.mono}>{formatIstDateTime(f.due_at)}</td>
                      <td className={styles.muted}>{f.remarks ?? '—'}</td>
                      <td>
                        <Badge variant={followupStatusTone(f.status, f.is_overdue)}>
                          {f.is_overdue ? 'Overdue' : humanizeLabel(f.status)}
                        </Badge>
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          {f.status === 'pending' && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Complete follow-up ${f.id}`}
                                onClick={() => void markStatus(f.id, 'completed')}
                              >
                                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Cancel follow-up ${f.id}`}
                                onClick={() => void markStatus(f.id, 'cancelled')}
                              >
                                <X className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.pagination}>
              <span>
                Page {meta.page ?? page} of {Math.max(1, totalPages)} ({meta.total ?? items.length}{' '}
                total)
              </span>
              <div className={styles.paginationBtns}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <FollowupFormDrawer
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        defaultEnquiryId={defaultEnquiryId}
      />
    </div>
  );
}
