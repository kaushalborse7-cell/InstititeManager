import * as React from 'react';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FormField } from '@/components/forms/FormField';
import { ConfirmDialog } from '@/components/modals/Overlays';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import type { ApiErrorResponse } from '@/types/common';
import { formatShortDate, formatTimeInInstituteTZ } from '@/utils/formatters';
import {
  getAlertStatusMeta,
  getApiErrorMessage,
} from '../../components/shared/attendanceFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { useAttendanceAlerts, useRetryAlert } from '../../hooks/useAttendance';
import type { AbsenceAlert, AlertStatusFilter, ListAlertsQuery } from '../../types/attendance.types';
import styles from './AbsenceAlerts.module.css';

const PAGE_SIZE = 20;

interface AbsenceAlertsProps {
  isAdmin: boolean;
  isStudent: boolean;
  apiConfigured: boolean;
}

export function AbsenceAlerts({ isAdmin, isStudent, apiConfigured }: AbsenceAlertsProps) {
  const [status, setStatus] = React.useState<AlertStatusFilter | 'all'>('all');
  const [batchId, setBatchId] = React.useState('');
  const [studentId, setStudentId] = React.useState('');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [filterDrawerOpen, setFilterDrawerOpen] = React.useState(false);
  const [draftBatchId, setDraftBatchId] = React.useState('');
  const [draftStudentId, setDraftStudentId] = React.useState('');
  const [draftDateFrom, setDraftDateFrom] = React.useState('');
  const [draftDateTo, setDraftDateTo] = React.useState('');

  const [retryTarget, setRetryTarget] = React.useState<AbsenceAlert | null>(null);
  const [retryError, setRetryError] = React.useState<string | null>(null);

  const openFilterDrawer = () => {
    setDraftBatchId(batchId);
    setDraftStudentId(studentId);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setFilterDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setBatchId(draftBatchId);
    setStudentId(draftStudentId);
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setPage(1);
    setFilterDrawerOpen(false);
  };

  const handleReset = () => {
    setStatus('all');
    setBatchId('');
    setStudentId('');
    setDateFrom('');
    setDateTo('');
    setDraftBatchId('');
    setDraftStudentId('');
    setDraftDateFrom('');
    setDraftDateTo('');
    setPage(1);
    setRetryError(null);
    setFilterDrawerOpen(false);
  };

  const query = React.useMemo<ListAlertsQuery>(() => {
    const parsePos = (raw: string) => {
      const n = raw.trim() ? Number(raw) : undefined;
      return n && Number.isInteger(n) && n > 0 ? n : undefined;
    };
    return {
      status: status === 'all' ? undefined : status,
      batchId: parsePos(batchId),
      studentId: isStudent ? undefined : parsePos(studentId),
      dateFrom: dateFrom.trim() || undefined,
      dateTo: dateTo.trim() || undefined,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    };
  }, [status, batchId, studentId, isStudent, dateFrom, dateTo, page]);

  const alertsQuery = useAttendanceAlerts(query, apiConfigured);
  const retryMutation = useRetryAlert();

  const handleConfirmRetry = async () => {
    if (!retryTarget) return;
    setRetryError(null);
    try {
      const res = await retryMutation.mutateAsync(retryTarget.event_id);
      notifySuccess(
        'Alert re-queued',
        `Event #${res.data.eventId} status updated to ${res.data.status}.`,
      );
      setRetryTarget(null);
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Unable to retry absence alert.';
      setRetryError(msg);
      notifyError('Alert retry rejected', msg);
      setRetryTarget(null);
    }
  };

  const chips = React.useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (status !== 'all') {
      list.push({
        key: 'status',
        label: 'Status',
        value: status,
        onRemove: () => {
          setStatus('all');
          setPage(1);
        },
      });
    }
    if (batchId.trim()) {
      list.push({
        key: 'batchId',
        label: 'Batch ID',
        value: `#${batchId}`,
        onRemove: () => {
          setBatchId('');
          setPage(1);
        },
      });
    }
    if (!isStudent && studentId.trim()) {
      list.push({
        key: 'studentId',
        label: 'Student ID',
        value: `#${studentId}`,
        onRemove: () => {
          setStudentId('');
          setPage(1);
        },
      });
    }
    if (dateFrom.trim()) {
      list.push({
        key: 'dateFrom',
        label: 'From',
        value: dateFrom,
        onRemove: () => {
          setDateFrom('');
          setPage(1);
        },
      });
    }
    if (dateTo.trim()) {
      list.push({
        key: 'dateTo',
        label: 'To',
        value: dateTo,
        onRemove: () => {
          setDateTo('');
          setPage(1);
        },
      });
    }
    return list;
  }, [status, batchId, studentId, isStudent, dateFrom, dateTo]);

  const items = alertsQuery.data?.data ?? [];
  const totalItems = alertsQuery.data?.meta.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

  type TableRow = AbsenceAlert & { id: string };
  const tableRows: TableRow[] = items.map((a) => ({ ...a, id: String(a.event_id) }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'event',
      header: 'Event',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>#{row.event_id}</div>
          <div className={styles.cellSub}>v{row.source_version}</div>
        </div>
      ),
    },
    {
      key: 'student',
      header: 'Student / Batch',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.student_name}</div>
          <div className={styles.cellSub}>{row.batch_name}</div>
        </div>
      ),
    },
    {
      key: 'dueAt',
      header: 'Due At',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{formatShortDate(row.due_at)}</div>
          <div className={styles.cellSub}>{formatTimeInInstituteTZ(row.due_at)}</div>
        </div>
      ),
    },
    {
      key: 'eventStatus',
      header: 'Event Status',
      render: (row) => {
        const meta = getAlertStatusMeta(row.event_status);
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'delivery',
      header: 'Delivery Status',
      render: (row) => {
        if (!row.delivery_status) {
          return <span className={styles.cellSub}>—</span>;
        }
        const meta = getAlertStatusMeta(row.delivery_status);
        return (
          <div>
            <StatusBadge label={meta.label} tone={meta.tone} />
            <div className={styles.cellSub}>
              {row.guardian_name ? `${row.guardian_name} · ` : ''}
              Attempts: {row.attempts ?? 0}
            </div>
          </div>
        );
      },
    },
  ];

  if (isAdmin) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const eligible = row.event_status === 'failed' || row.event_status === 'suppressed';
        return eligible ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setRetryError(null);
              setRetryTarget(row);
            }}
            disabled={retryMutation.isPending}
          >
            <RefreshCw className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Retry
          </Button>
        ) : (
          <span className={styles.cellSub}>—</span>
        );
      },
    });
  }

  return (
    <div className={styles.container}>
      <InlineAlert variant="info">
        This log reflects backend-managed absence notification events only. Outbound WhatsApp
        dispatch and scheduling are controlled strictly by the backend.
      </InlineAlert>

      {retryError && (
        <InlineAlert variant="danger" title="Alert retry rejected">
          {retryError}
        </InlineAlert>
      )}

      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <div className={styles.primaryFilters}>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as AlertStatusFilter | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger
                id="alerts-status"
                aria-label="Filter by alert status"
                className={styles.statusSelect}
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="processed">Processed</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="suppressed">Suppressed</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={styles.toolbarActions}>
            <Button variant="outline" size="sm" onClick={openFilterDrawer}>
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Filters{chips.length > 0 ? ` (${chips.length})` : ''}
            </Button>
          </div>
        </div>

        <FilterChips chips={chips} onClearAll={handleReset} />
      </div>

      {alertsQuery.isError ? (
        <ErrorState
          title="Could not load absence alerts"
          description={getApiErrorMessage(
            alertsQuery.error,
            'Unable to fetch absence alerts from the backend.',
          )}
          onRetry={() => void alertsQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={tableRows}
          isLoading={apiConfigured && alertsQuery.isLoading}
          emptyTitle={apiConfigured ? 'No absence alerts found' : 'Backend API URL not configured'}
          emptyDescription={
            apiConfigured
              ? 'No absence alert events matched your current filters.'
              : 'Configure VITE_API_BASE_URL to view absence alert logs.'
          }
          pagination={
            totalItems > 0
              ? {
                  page,
                  totalPages,
                  totalItems,
                  pageSize: PAGE_SIZE,
                  onPageChange: setPage,
                }
              : undefined
          }
        />
      )}

      <FilterDrawer
        open={filterDrawerOpen}
        onOpenChange={setFilterDrawerOpen}
        title="Alert Filters"
        onApply={applyDrawerFilters}
        onReset={handleReset}
      >
        <FormField id="drawer-alerts-batch" label="Batch ID">
          <Input
            id="drawer-alerts-batch"
            type="number"
            min={1}
            step={1}
            placeholder="All batches"
            value={draftBatchId}
            onChange={(e) => setDraftBatchId(e.target.value)}
          />
        </FormField>

        {!isStudent && (
          <FormField id="drawer-alerts-student" label="Student ID">
            <Input
              id="drawer-alerts-student"
              type="number"
              min={1}
              step={1}
              placeholder="All students"
              value={draftStudentId}
              onChange={(e) => setDraftStudentId(e.target.value)}
            />
          </FormField>
        )}

        <div className={styles.dateRangeGrid}>
          <FormField id="drawer-alerts-from" label="From Date">
            <Input
              id="drawer-alerts-from"
              type="date"
              value={draftDateFrom}
              onChange={(e) => setDraftDateFrom(e.target.value)}
            />
          </FormField>

          <FormField id="drawer-alerts-to" label="To Date">
            <Input
              id="drawer-alerts-to"
              type="date"
              value={draftDateTo}
              onChange={(e) => setDraftDateTo(e.target.value)}
            />
          </FormField>
        </div>
      </FilterDrawer>

      <ConfirmDialog
        open={retryTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRetryTarget(null);
        }}
        title="Re-queue absence alert?"
        description={
          retryTarget
            ? `Request backend retry for alert event #${retryTarget.event_id} (${retryTarget.student_name})? The backend rejects retries when outbound WhatsApp messaging is disabled or the attendance record is stale.`
            : ''
        }
        confirmLabel="Retry Alert"
        onConfirm={() => void handleConfirmRetry()}
      />
    </div>
  );
}
