import * as React from 'react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { SearchInput } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { formatPercentage } from '@/utils/formatters';
import type { StudentAttendanceSummary } from '../../types/attendance.types';
import styles from './StudentSummaryDrawer.module.css';

interface StudentSummaryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: StudentAttendanceSummary[];
  minimumPercent?: number;
}

export function StudentSummaryDrawer({
  open,
  onOpenChange,
  students,
  minimumPercent = 75,
}: StudentSummaryDrawerProps) {
  const [search, setSearch] = React.useState('');
  const [batchFilter, setBatchFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'on-track' | 'below'>('all');

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const batchNum = batchFilter.trim() ? Number(batchFilter) : null;

    return students.filter((row) => {
      if (q) {
        const matchesId =
          String(row.student_id).includes(q) || String(row.enrollment_id).includes(q);
        if (!matchesId) return false;
      }
      if (batchNum && Number.isInteger(batchNum) && row.batch_id !== batchNum) {
        return false;
      }
      if (statusFilter === 'on-track') {
        return row.attendance_percent !== null && row.attendance_percent >= minimumPercent;
      }
      if (statusFilter === 'below') {
        return row.attendance_percent !== null && row.attendance_percent < minimumPercent;
      }
      return true;
    });
  }, [students, search, batchFilter, statusFilter, minimumPercent]);

  const onTrackCount = students.filter(
    (s) => s.attendance_percent !== null && s.attendance_percent >= minimumPercent,
  ).length;
  const belowCount = students.filter(
    (s) => s.attendance_percent !== null && s.attendance_percent < minimumPercent,
  ).length;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="summary"
      title="Student Attendance Summary"
      description="Backend-calculated student totals from the current register query."
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className={styles.footerNote}>
            Showing {filtered.length} of {students.length} returned student summaries
          </span>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      }
    >
      <div className={styles.container}>
        <InlineAlert variant="info">
          Summary percentages come directly from backend reporting view{' '}
          <code>v_student_attendance</code>, which counts finalized lecture sessions only and
          excludes standalone daily registers.
        </InlineAlert>

        <div className={styles.statsRow}>
          <div className={styles.statTile}>
            <div className={styles.statLabel}>Returned</div>
            <div className={styles.statValue}>{students.length}</div>
          </div>
          <div className={styles.statTile}>
            <div className={styles.statLabel}>On Track (≥{minimumPercent}%)</div>
            <div className={styles.statValue}>{onTrackCount}</div>
          </div>
          <div className={styles.statTile}>
            <div className={styles.statLabel}>Below {minimumPercent}%</div>
            <div className={styles.statValue}>{belowCount}</div>
          </div>
          <div className={styles.statTile}>
            <div className={styles.statLabel}>Filtered Rows</div>
            <div className={styles.statValue}>{filtered.length}</div>
          </div>
        </div>

        <div className={styles.controls}>
          <FormField id="student-summary-search" label="Search ID">
            <SearchInput
              id="student-summary-search"
              placeholder="Student or Enrollment ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              className="sm:max-w-none"
            />
          </FormField>

          <FormField id="student-summary-batch" label="Batch ID">
            <Input
              id="student-summary-batch"
              type="number"
              min={1}
              step={1}
              placeholder="All"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
            />
          </FormField>

          <FormField id="student-summary-status" label="Threshold Status">
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as 'all' | 'on-track' | 'below')}
            >
              <SelectTrigger id="student-summary-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All students</SelectItem>
                <SelectItem value="on-track">On track (≥{minimumPercent}%)</SelectItem>
                <SelectItem value="below">Below {minimumPercent}%</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            compact
            title="No student summaries match"
            description="Adjust the drawer filters or broaden your register query."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Student ID</th>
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
                  <th scope="col" className={styles.alignRight}>
                    Attendance %
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const pct = row.attendance_percent;
                  const tone =
                    pct === null ? 'neutral' : pct >= minimumPercent ? 'success' : 'danger';
                  const statusLabel =
                    pct === null ? 'No data' : pct >= minimumPercent ? 'On track' : 'Below';
                  return (
                    <tr key={`${row.enrollment_id}-${row.batch_id}`}>
                      <td className="tabular-nums font-medium">
                        #{row.student_id}
                        <span className="ml-1.5 text-xs font-normal text-text-muted">
                          (Enr #{row.enrollment_id})
                        </span>
                      </td>
                      <td className="tabular-nums">#{row.batch_id}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>
                        {row.recorded_sessions}
                      </td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.attended}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.absent}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.late}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>{row.approved_leave}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>
                        <span className={styles.percentWrap}>
                          <span className="font-semibold">{formatPercentage(pct, 2)}</span>
                          <StatusBadge label={statusLabel} tone={tone} withDot={false} />
                        </span>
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
