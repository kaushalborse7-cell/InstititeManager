import * as React from 'react';
import { Plus } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useDemos, useUpdateDemo } from '../../hooks/useAdmissions';
import type { DemoClassStatus } from '../../types/admissions.types';
import { demoStatusTone, formatIstDateTime, humanizeLabel } from '../../components/shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { DemoFormDrawer } from '../../components/demos/DemoFormDrawer';
import styles from '../AdmissionsPage.module.css';

interface DemosTabProps {
  apiConfigured: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
  defaultEnquiryId?: number | null;
}

export function DemosTab({
  apiConfigured,
  createOpen,
  onCreateOpenChange,
  defaultEnquiryId,
}: DemosTabProps) {
  const [status, setStatus] = React.useState<DemoClassStatus | undefined>();
  const [page, setPage] = React.useState(1);

  const { data, isLoading, isError, error, refetch } = useDemos(
    { status, page, limit: 10 },
    apiConfigured,
  );
  const updateMut = useUpdateDemo();

  const items = data?.data ?? [];
  const meta = data?.meta ?? {};
  const totalPages = meta.totalPages ?? 1;

  const setDemoStatus = async (demoId: number, next: DemoClassStatus) => {
    try {
      await updateMut.mutateAsync({ demoId, payload: { status: next } });
      notifySuccess('Demo updated', `Marked demo #${demoId} as ${next}.`);
    } catch (err) {
      notifyError('Failed to update demo', err);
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
                ['scheduled', 'Scheduled'],
                ['attended', 'Attended'],
                ['missed', 'Missed'],
                ['cancelled', 'Cancelled'],
              ] as const
            ).map(([val, label]) => (
              <Button
                key={label}
                type="button"
                size="sm"
                variant={status === val ? 'primary' : 'outline'}
                onClick={() => {
                  setStatus(val);
                  setPage(1);
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className={styles.toolbarRight}>
            <Button
              type="button"
              size="sm"
              disabled={!apiConfigured}
              onClick={() => onCreateOpenChange(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Book Demo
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
              title="Unable to load demo bookings"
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
            title="No demo bookings yet"
            description="Schedule a demo lecture for any open enquiry."
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Enquiry</th>
                    <th>Batch &amp; Course</th>
                    <th>Scheduled At (IST)</th>
                    <th>Status</th>
                    <th className="text-right">Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((d) => (
                    <tr key={d.id}>
                      <td className={styles.mono}>#{d.id}</td>
                      <td>
                        <div className="font-medium">
                          #{d.enquiry_id} · {d.enquiry_name}
                        </div>
                        <div className={styles.muted}>{d.branch_name}</div>
                      </td>
                      <td>
                        <div>{d.batch_name}</div>
                        <div className={styles.muted}>{d.course_name}</div>
                      </td>
                      <td className={styles.mono}>{formatIstDateTime(d.scheduled_at)}</td>
                      <td>
                        <Badge variant={demoStatusTone(d.status)}>{humanizeLabel(d.status)}</Badge>
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          <select
                            aria-label={`Status for demo ${d.id}`}
                            className={styles.nativeSelect}
                            style={{ width: 130, height: 30, fontSize: 12 }}
                            value={d.status}
                            onChange={(e) => void setDemoStatus(d.id, e.target.value as DemoClassStatus)}
                          >
                            <option value="scheduled">Scheduled</option>
                            <option value="attended">Attended</option>
                            <option value="missed">Missed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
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

      <DemoFormDrawer
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        defaultEnquiryId={defaultEnquiryId}
      />
    </div>
  );
}
