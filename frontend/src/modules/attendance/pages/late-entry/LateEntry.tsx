import * as React from 'react';
import { Clock, SlidersHorizontal } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FormField } from '@/components/forms/FormField';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { formatShortDate, formatTimeInInstituteTZ } from '@/utils/formatters';
import { LateEntryDialog } from '../../components/attendance-register/LateEntryDialog';
import { getApiErrorMessage } from '../../components/shared/attendanceFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { useLateSummary } from '../../hooks/useAttendance';
import type {
  LateEntryResponse,
  LateSummaryItem,
  LateSummaryQuery,
} from '../../types/attendance.types';
import styles from './LateEntry.module.css';

interface LateEntryProps {
  canWrite: boolean;
  apiConfigured: boolean;
}

export function LateEntry({ canWrite, apiConfigured }: LateEntryProps) {
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [minCount, setMinCount] = React.useState('1');
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [lastResult, setLastResult] = React.useState<LateEntryResponse | null>(null);

  const [filterDrawerOpen, setFilterDrawerOpen] = React.useState(false);
  const [draftDateFrom, setDraftDateFrom] = React.useState('');
  const [draftDateTo, setDraftDateTo] = React.useState('');
  const [draftBatchId, setDraftBatchId] = React.useState('');

  const openFilterDrawer = () => {
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setDraftBatchId(batchId);
    setFilterDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setBatchId(draftBatchId);
    setFilterDrawerOpen(false);
  };

  const handleReset = () => {
    setDateFrom('');
    setDateTo('');
    setBatchId('');
    setMinCount('1');
    setDraftDateFrom('');
    setDraftDateTo('');
    setDraftBatchId('');
    setFilterDrawerOpen(false);
  };

  const query = React.useMemo<LateSummaryQuery>(() => {
    const parsedBatch = batchId.trim() ? Number(batchId) : undefined;
    const parsedMin = minCount.trim() ? Number(minCount) : 1;
    return {
      dateFrom: dateFrom.trim() || undefined,
      dateTo: dateTo.trim() || undefined,
      batchId:
        parsedBatch && Number.isInteger(parsedBatch) && parsedBatch > 0 ? parsedBatch : undefined,
      minCount: parsedMin && Number.isInteger(parsedMin) && parsedMin >= 1 ? parsedMin : 1,
    };
  }, [dateFrom, dateTo, batchId, minCount]);

  const summaryQuery = useLateSummary(query, apiConfigured);

  const chips = React.useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (minCount.trim() && minCount !== '1') {
      list.push({
        key: 'minCount',
        label: 'Min late count',
        value: minCount,
        onRemove: () => setMinCount('1'),
      });
    }
    if (batchId.trim()) {
      list.push({
        key: 'batchId',
        label: 'Batch ID',
        value: `#${batchId}`,
        onRemove: () => setBatchId(''),
      });
    }
    if (dateFrom.trim()) {
      list.push({
        key: 'dateFrom',
        label: 'From',
        value: dateFrom,
        onRemove: () => setDateFrom(''),
      });
    }
    if (dateTo.trim()) {
      list.push({
        key: 'dateTo',
        label: 'To',
        value: dateTo,
        onRemove: () => setDateTo(''),
      });
    }
    return list;
  }, [minCount, batchId, dateFrom, dateTo]);

  const items = summaryQuery.data?.data ?? [];

  type TableRow = LateSummaryItem & { id: string };
  const tableRows: TableRow[] = items.map((item) => ({
    ...item,
    id: `${item.enrollment_id}-${item.batch_id}`,
  }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.student_name}</div>
          <div className={styles.cellSub}>
            {row.admission_number} · Enr #{row.enrollment_id}
          </div>
        </div>
      ),
    },
    {
      key: 'batch',
      header: 'Batch',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.batch_name}</div>
          <div className={styles.cellSub}>Batch #{row.batch_id}</div>
        </div>
      ),
    },
    {
      key: 'lateCount',
      header: 'Late Count',
      align: 'right',
      render: (row) => <StatusBadge label={String(row.late_count)} tone="warning" />,
    },
    {
      key: 'lastArrival',
      header: 'Last Arrival',
      render: (row) =>
        row.last_arrival_at ? (
          <div>
            <div className={styles.cellPrimary}>{formatShortDate(row.last_arrival_at)}</div>
            <div className={styles.cellSub}>{formatTimeInInstituteTZ(row.last_arrival_at)}</div>
          </div>
        ) : (
          <span className={styles.cellSub}>—</span>
        ),
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <div className={styles.primaryFilters}>
            <Input
              id="late-min-count"
              type="number"
              min={1}
              step={1}
              aria-label="Minimum late count"
              placeholder="Min count"
              className={styles.minInput}
              value={minCount}
              onChange={(e) => setMinCount(e.target.value)}
            />
          </div>

          <div className={styles.toolbarActions}>
            <Button variant="outline" size="sm" onClick={openFilterDrawer}>
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Filters{chips.length > 0 ? ` (${chips.length})` : ''}
            </Button>
            {canWrite && (
              <Button size="sm" onClick={() => setDialogOpen(true)} disabled={!apiConfigured}>
                <Clock className="h-4 w-4" aria-hidden="true" />
                Record Late Entry
              </Button>
            )}
          </div>
        </div>

        <FilterChips chips={chips} onClearAll={handleReset} />
      </div>

      {lastResult && (
        <section className={styles.evalCard} aria-label="Latest late entry evaluation">
          <div className={styles.evalRow}>
            <span>
              Last recorded: <strong>Record #{lastResult.record.id}</strong>
            </span>
            <span>
              Minutes late: <strong>{lastResult.evaluation.minutesLate}</strong>
            </span>
            <span>
              Grace period: <strong>{lastResult.evaluation.gracePeriodMinutes} min</strong>
            </span>
            <StatusBadge
              label={
                lastResult.evaluation.withinGracePeriod
                  ? 'Within grace period'
                  : 'Exceeds grace period'
              }
              tone={lastResult.evaluation.withinGracePeriod ? 'success' : 'warning'}
            />
          </div>
        </section>
      )}

      {summaryQuery.isError ? (
        <ErrorState
          title="Could not load late entry summary"
          description={getApiErrorMessage(
            summaryQuery.error,
            'Unable to fetch late entry summary from the backend.',
          )}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={tableRows}
          isLoading={apiConfigured && summaryQuery.isLoading}
          emptyTitle={apiConfigured ? 'No late entries found' : 'Backend API URL not configured'}
          emptyDescription={
            apiConfigured
              ? 'No students matched your late entry summary filters.'
              : 'Configure VITE_API_BASE_URL to view late entry summaries.'
          }
        />
      )}

      <FilterDrawer
        open={filterDrawerOpen}
        onOpenChange={setFilterDrawerOpen}
        title="Late Entry Filters"
        onApply={applyDrawerFilters}
        onReset={handleReset}
      >
        <FormField id="drawer-late-batch" label="Batch ID">
          <Input
            id="drawer-late-batch"
            type="number"
            min={1}
            step={1}
            placeholder="All batches"
            value={draftBatchId}
            onChange={(e) => setDraftBatchId(e.target.value)}
          />
        </FormField>

        <div className={styles.dateRangeGrid}>
          <FormField id="drawer-late-from" label="From Date">
            <Input
              id="drawer-late-from"
              type="date"
              value={draftDateFrom}
              onChange={(e) => setDraftDateFrom(e.target.value)}
            />
          </FormField>

          <FormField id="drawer-late-to" label="To Date">
            <Input
              id="drawer-late-to"
              type="date"
              value={draftDateTo}
              onChange={(e) => setDraftDateTo(e.target.value)}
            />
          </FormField>
        </div>
      </FilterDrawer>

      <LateEntryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onRecorded={(res) => setLastResult(res)}
      />
    </div>
  );
}
