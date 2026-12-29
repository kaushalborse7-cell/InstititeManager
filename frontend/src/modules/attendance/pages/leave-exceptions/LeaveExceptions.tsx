import * as React from 'react';
import { Plus, SlidersHorizontal } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FormField } from '@/components/forms/FormField';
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
import { CreateLeaveDialog } from '../../components/leave-exceptions/CreateLeaveDialog';
import { LeaveDecisionDialog } from '../../components/leave-exceptions/LeaveDecisionDialog';
import { LeaveDetailsDrawer } from '../../components/leave-exceptions/LeaveDetailsDrawer';
import {
  getApiErrorMessage,
  getLeaveStatusMeta,
} from '../../components/shared/attendanceFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { useAttendanceLeaves } from '../../hooks/useAttendance';
import type {
  LeaveDecision,
  LeaveRequest,
  LeaveStatus,
  ListLeavesQuery,
} from '../../types/attendance.types';
import styles from './LeaveExceptions.module.css';

const PAGE_SIZE = 20;

interface LeaveExceptionsProps {
  canDecide: boolean;
  isStudent: boolean;
  apiConfigured: boolean;
}

export function LeaveExceptions({
  canDecide,
  isStudent,
  apiConfigured,
}: LeaveExceptionsProps) {
  const [status, setStatus] = React.useState<LeaveStatus | 'all'>('all');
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

  const [createOpen, setCreateOpen] = React.useState(false);
  const [viewTarget, setViewTarget] = React.useState<LeaveRequest | null>(null);
  const [decisionState, setDecisionState] = React.useState<{
    leave: LeaveRequest;
    decision: LeaveDecision;
  } | null>(null);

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
    setFilterDrawerOpen(false);
  };

  const query = React.useMemo<ListLeavesQuery>(() => {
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

  const leavesQuery = useAttendanceLeaves(query, apiConfigured);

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

  const items = leavesQuery.data?.data ?? [];
  const totalItems = leavesQuery.data?.meta.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

  type TableRow = Omit<LeaveRequest, 'id'> & { id: string; leaveIdNum: number };
  const tableRows: TableRow[] = items.map((l) => ({
    ...l,
    id: String(l.id),
    leaveIdNum: l.id,
  }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'id',
      header: 'ID',
      render: (row) => <span className="tabular-nums font-medium">#{row.leaveIdNum}</span>,
    },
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
      key: 'dates',
      header: 'Leave Dates',
      render: (row) => (
        <span className="tabular-nums">
          {row.from_date} to {row.to_date}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      className: styles.reasonCell,
      render: (row) => <span>{row.reason}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = getLeaveStatusMeta(row.status);
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const leaveObj: LeaveRequest = { ...row, id: row.leaveIdNum };
        return (
          <div className={styles.rowActions}>
            <Button variant="ghost" size="sm" onClick={() => setViewTarget(leaveObj)}>
              View
            </Button>
            {canDecide && row.status === 'pending' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDecisionState({ leave: leaveObj, decision: 'approved' })}
                >
                  Approve
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDecisionState({ leave: leaveObj, decision: 'rejected' })}
                >
                  Reject
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <div className={styles.primaryFilters}>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as LeaveStatus | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger
                id="leave-filter-status"
                aria-label="Filter by leave status"
                className={styles.statusSelect}
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={styles.toolbarActions}>
            <Button variant="outline" size="sm" onClick={openFilterDrawer}>
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Filters{chips.length > 0 ? ` (${chips.length})` : ''}
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!apiConfigured}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Request Leave
            </Button>
          </div>
        </div>

        <FilterChips chips={chips} onClearAll={handleReset} />
      </div>

      {leavesQuery.isError ? (
        <ErrorState
          title="Could not load leave requests"
          description={getApiErrorMessage(
            leavesQuery.error,
            'Unable to fetch leave requests from the backend.',
          )}
          onRetry={() => void leavesQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={tableRows}
          isLoading={apiConfigured && leavesQuery.isLoading}
          emptyTitle={apiConfigured ? 'No leave requests found' : 'Backend API URL not configured'}
          emptyDescription={
            apiConfigured
              ? 'No leave requests match the current filters.'
              : 'Configure VITE_API_BASE_URL to view and submit leave requests.'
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
        title="Leave Filters"
        onApply={applyDrawerFilters}
        onReset={handleReset}
      >
        <FormField id="drawer-leave-batch" label="Batch ID">
          <Input
            id="drawer-leave-batch"
            type="number"
            min={1}
            step={1}
            placeholder="All batches"
            value={draftBatchId}
            onChange={(e) => setDraftBatchId(e.target.value)}
          />
        </FormField>

        {!isStudent && (
          <FormField id="drawer-leave-student" label="Student ID">
            <Input
              id="drawer-leave-student"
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
          <FormField id="drawer-leave-from" label="From Date">
            <Input
              id="drawer-leave-from"
              type="date"
              value={draftDateFrom}
              onChange={(e) => setDraftDateFrom(e.target.value)}
            />
          </FormField>

          <FormField id="drawer-leave-to" label="To Date">
            <Input
              id="drawer-leave-to"
              type="date"
              value={draftDateTo}
              onChange={(e) => setDraftDateTo(e.target.value)}
            />
          </FormField>
        </div>
      </FilterDrawer>

      <CreateLeaveDialog open={createOpen} onOpenChange={setCreateOpen} isStudent={isStudent} />

      <LeaveDetailsDrawer
        leave={viewTarget}
        open={viewTarget !== null}
        onOpenChange={(open) => {
          if (!open) setViewTarget(null);
        }}
        canDecide={canDecide}
        onDecision={(leave, decision) => setDecisionState({ leave, decision })}
      />

      <LeaveDecisionDialog
        leave={decisionState?.leave ?? null}
        decision={decisionState?.decision ?? 'approved'}
        open={decisionState !== null}
        onOpenChange={(open) => {
          if (!open) setDecisionState(null);
        }}
      />
    </div>
  );
}
