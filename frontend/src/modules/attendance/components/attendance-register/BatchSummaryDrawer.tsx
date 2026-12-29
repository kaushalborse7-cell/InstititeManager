import * as React from 'react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { cn } from '@/utils/cn';
import { formatPercentage } from '@/utils/formatters';
import type { BatchAttendanceSummary } from '../../types/attendance.types';
import styles from './BatchSummaryDrawer.module.css';

interface BatchSummaryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batches: BatchAttendanceSummary[];
  minimumPercent?: number;
}

export function BatchSummaryDrawer({
  open,
  onOpenChange,
  batches,
  minimumPercent = 75,
}: BatchSummaryDrawerProps) {
  const [batchFilter, setBatchFilter] = React.useState('');

  const filtered = React.useMemo(() => {
    const batchNum = batchFilter.trim() ? Number(batchFilter) : null;
    if (!batchNum || !Number.isInteger(batchNum)) return batches;
    return batches.filter((b) => b.batch_id === batchNum);
  }, [batches, batchFilter]);

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="batch-summary"
      title="Batch Attendance Summary"
      description="Backend-calculated batch totals from the current register query."
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className={styles.footerNote}>
            Showing {filtered.length} of {batches.length} returned batch summaries
          </span>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      }
    >
      <div className={styles.container}>
        <InlineAlert variant="info">
          Batch summaries come directly from backend reporting view <code>v_batch_attendance</code>,
          which counts finalized lecture sessions only and excludes standalone daily registers.
        </InlineAlert>

        <div className={styles.filterRow}>
          <FormField id="batch-summary-filter" label="Filter by Batch ID">
            <Input
              id="batch-summary-filter"
              type="number"
              min={1}
              step={1}
              placeholder="All batches"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
            />
          </FormField>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            compact
            title="No batch summaries match"
            description="Adjust the Batch ID filter or broaden your register query."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Batch ID</th>
                  <th scope="col" className={styles.alignRight}>
                    Sessions
                  </th>
                  <th scope="col" className={styles.alignRight}>
                    Attended
                  </th>
                  <th scope="col" className={styles.alignRight}>
                    Absent
                  </th>
                  <th scope="col" className={styles.alignRight}>
                    Late
                  </th>
                  <th scope="col" className={styles.alignRight}>
                    Leave
                  </th>
                  <th scope="col">Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const pct = row.attendance_percent ?? 0;
                  const below =
                    row.attendance_percent !== null && row.attendance_percent < minimumPercent;
                  return (
                    <tr key={row.batch_id}>
                      <td className="tabular-nums font-medium">#{row.batch_id}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>
                        {row.recorded_sessions}
                      </td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.attended}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.absent}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.late}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.approved_leave}</td>
                      <td className={styles.progressCell}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="tabular-nums font-semibold">
                            {formatPercentage(row.attendance_percent, 2)}
                          </span>
                          <StatusBadge
                            label={
                              row.attendance_percent === null
                                ? 'No data'
                                : below
                                  ? 'Below'
                                  : 'On track'
                            }
                            tone={
                              row.attendance_percent === null
                                ? 'neutral'
                                : below
                                  ? 'danger'
                                  : 'success'
                            }
                            withDot={false}
                          />
                        </div>
                        <div className={styles.progressTrack} aria-hidden="true">
                          <div
                            className={cn(styles.progressFill, below && styles.progressFillWarning)}
                            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                          />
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
  );
}
