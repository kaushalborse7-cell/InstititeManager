import * as React from 'react';
import { ArrowRightLeft, Plus, UserMinus } from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SkeletonCard, TableSkeleton } from '@/components/feedback/Loading';
import { ConfirmDialog } from '@/components/modals/Overlays';
import { SearchInput } from '@/components/tables/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  useBatchAvailability,
  useEnrollments,
  useUpdateEnrollmentStatus,
} from '../../hooks/useAdmissions';
import type { Enrollment, EnrollmentStatus } from '../../types/admissions.types';
import {
  enrollmentStatusTone,
  formatIstDate,
  humanizeLabel,
} from '../../components/shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { AllocateBatchDrawer } from '../../components/allocations/AllocateBatchDrawer';
import { TransferBatchDrawer } from '../../components/allocations/TransferBatchDrawer';
import styles from '../AdmissionsPage.module.css';

interface AllocationsTabProps {
  apiConfigured: boolean;
}

export function AllocationsTab({ apiConfigured }: AllocationsTabProps) {
  const [onlyWithSeats, setOnlyWithSeats] = React.useState(false);
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<EnrollmentStatus | undefined>();
  const [page, setPage] = React.useState(1);

  const [allocateOpen, setAllocateOpen] = React.useState(false);
  const [defaultBatchId, setDefaultBatchId] = React.useState<number | null>(null);
  const [transferTarget, setTransferTarget] = React.useState<Enrollment | null>(null);
  const [withdrawTarget, setWithdrawTarget] = React.useState<Enrollment | null>(null);

  const {
    data: batchData,
    isLoading: batchesLoading,
    isError: batchesError,
    error: batchesErrObj,
    refetch: refetchBatches,
  } = useBatchAvailability({ onlyWithSeats, includeArchived }, apiConfigured);

  const {
    data: enrollData,
    isLoading: enrollLoading,
    isError: enrollError,
    error: enrollErrObj,
    refetch: refetchEnrollments,
  } = useEnrollments(
    { search: search.trim() || undefined, status, page, limit: 10 },
    apiConfigured,
  );

  const updateStatusMut = useUpdateEnrollmentStatus();

  const batches = batchData?.data ?? [];
  const enrollments = enrollData?.data ?? [];
  const meta = enrollData?.meta ?? {};
  const totalPages = meta.totalPages ?? 1;

  const handleWithdraw = async () => {
    if (!withdrawTarget) return;
    try {
      await updateStatusMut.mutateAsync({
        enrollmentId: withdrawTarget.id,
        payload: { status: 'withdrawn', reason: 'Withdrawn by admin' },
      });
      notifySuccess(
        'Enrollment withdrawn',
        `Enrollment #${withdrawTarget.id} (${withdrawTarget.student_name}) marked withdrawn.`,
      );
    } catch (err) {
      notifyError('Failed to withdraw enrollment', err);
    } finally {
      setWithdrawTarget(null);
    }
  };

  return (
    <div className={styles.section}>
      {/* Batch Seat Availability */}
      <div className={styles.glassCard}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <div>
              <h3 className="text-[14px] font-semibold text-text-primary">Batch Seat Availability</h3>
              <p className={styles.muted}>Live seating capacity and available seats per batch</p>
            </div>
          </div>
          <div className={styles.toolbarRight}>
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={onlyWithSeats}
                onChange={(e) => setOnlyWithSeats(e.target.checked)}
              />
              <span>Only with seats</span>
            </label>
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
              />
              <span>Include archived</span>
            </label>
            <Button
              type="button"
              size="sm"
              disabled={!apiConfigured}
              onClick={() => {
                setDefaultBatchId(null);
                setAllocateOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Allocate Student
            </Button>
          </div>
        </div>

        {batchesLoading ? (
          <div className={styles.batchGrid}>
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : batchesError ? (
          <div className="p-4">
            <ErrorState
              title="Unable to load batch availability"
              description={
                batchesErrObj && typeof batchesErrObj === 'object' && 'message' in batchesErrObj
                  ? String((batchesErrObj as { message: string }).message)
                  : undefined
              }
              onRetry={() => void refetchBatches()}
            />
          </div>
        ) : batches.length === 0 ? (
          <EmptyState
            title="No batches match the filter"
            description="Uncheck 'Only with seats' or include archived batches to view all batches."
          />
        ) : (
          <div className={styles.batchGrid}>
            {batches.map((b) => (
              <div key={b.batch_id} className={styles.batchCard}>
                <div className={styles.batchHeader}>
                  <div>
                    <div className={styles.batchName}>{b.batch_name}</div>
                    <div className={styles.muted}>
                      {b.course_name} · {b.branch_name}
                    </div>
                  </div>
                  <Badge variant={b.available_seats > 0 ? 'success' : 'danger'}>
                    {b.batch_status === 'archived' ? 'Archived' : `${b.available_seats} free`}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-text-secondary">{b.academic_year_name}</span>
                    <span className="font-medium tabular-nums">
                      {b.active_students} / {b.capacity}
                    </span>
                  </div>
                  <ProgressBar
                    value={b.active_students}
                    max={Math.max(1, b.capacity)}
                    colorClassName={b.available_seats === 0 ? 'bg-danger' : 'bg-success'}
                    heightClassName="h-1.5"
                    label={`${b.batch_name} seat utilization`}
                  />
                </div>
                {b.batch_status === 'active' && b.available_seats > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!apiConfigured}
                    onClick={() => {
                      setDefaultBatchId(b.batch_id);
                      setAllocateOpen(true);
                    }}
                  >
                    Allocate Seat
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Enrollments Table */}
      <div className={styles.glassCard}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              onClear={() => {
                setSearch('');
                setPage(1);
              }}
              placeholder="Search student, admission no, batch..."
            />
          </div>
          <div className={styles.toolbarRight}>
            {(
              [
                [undefined, 'All'],
                ['active', 'Active'],
                ['completed', 'Completed'],
                ['transferred', 'Transferred'],
                ['withdrawn', 'Withdrawn'],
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
        </div>

        {enrollLoading ? (
          <div className="p-4">
            <TableSkeleton rows={5} columns={6} />
          </div>
        ) : enrollError ? (
          <div className="p-4">
            <ErrorState
              title="Unable to load enrollments"
              description={
                enrollErrObj && typeof enrollErrObj === 'object' && 'message' in enrollErrObj
                  ? String((enrollErrObj as { message: string }).message)
                  : undefined
              }
              onRetry={() => void refetchEnrollments()}
            />
          </div>
        ) : enrollments.length === 0 ? (
          <EmptyState
            title="No enrollments found"
            description="Allocate a student to a batch or adjust filters."
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Student</th>
                    <th>Batch &amp; Course</th>
                    <th>Start Date</th>
                    <th>End Date</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {enrollments.map((enr) => (
                    <tr key={enr.id}>
                      <td className={styles.mono}>#{enr.id}</td>
                      <td>
                        <div className="font-medium">{enr.student_name}</div>
                        <div className={styles.muted}>{enr.admission_number}</div>
                      </td>
                      <td>
                        <div>{enr.batch_name}</div>
                        <div className={styles.muted}>
                          {enr.course_name} · {enr.branch_name}
                        </div>
                      </td>
                      <td className={styles.mono}>{formatIstDate(enr.start_date)}</td>
                      <td className={styles.mono}>{formatIstDate(enr.end_date)}</td>
                      <td>
                        <Badge variant={enrollmentStatusTone(enr.status)}>
                          {humanizeLabel(enr.status)}
                        </Badge>
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          {enr.status === 'active' && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Transfer enrollment ${enr.id}`}
                                onClick={() => setTransferTarget(enr)}
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Withdraw enrollment ${enr.id}`}
                                onClick={() => setWithdrawTarget(enr)}
                              >
                                <UserMinus className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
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
                Page {meta.page ?? page} of {Math.max(1, totalPages)} ({meta.total ?? enrollments.length}{' '}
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

      <AllocateBatchDrawer
        open={allocateOpen}
        onOpenChange={setAllocateOpen}
        defaultBatchId={defaultBatchId}
      />

      <TransferBatchDrawer
        enrollment={transferTarget}
        open={transferTarget !== null}
        onOpenChange={(open) => {
          if (!open) setTransferTarget(null);
        }}
      />

      <ConfirmDialog
        open={withdrawTarget !== null}
        onOpenChange={(open) => {
          if (!open) setWithdrawTarget(null);
        }}
        destructive
        title="Withdraw Enrollment?"
        description={`Withdrawing enrollment #${withdrawTarget?.id} for ${withdrawTarget?.student_name} frees their seat in ${withdrawTarget?.batch_name}. Historical records will be preserved.`}
        confirmLabel="Withdraw"
        onConfirm={() => void handleWithdraw()}
      />
    </div>
  );
}
