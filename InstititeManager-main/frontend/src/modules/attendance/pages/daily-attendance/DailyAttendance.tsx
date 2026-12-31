import * as React from 'react';
import { SlidersHorizontal } from 'lucide-react';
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
import { formatShortDate, formatTimeInInstituteTZ } from '@/utils/formatters';
import { CreateSessionDialog } from '../../components/daily-attendance/CreateSessionDialog';
import { SessionRosterPanel } from '../../components/daily-attendance/SessionRosterPanel';
import {
  getApiErrorMessage,
  getSessionStatusMeta,
} from '../../components/shared/attendanceFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { useAttendanceSessions } from '../../hooks/useAttendance';
import type {
  AttendanceSession,
  ListSessionsQuery,
  SessionStatusFilter,
  SessionType,
} from '../../types/attendance.types';
import styles from './DailyAttendance.module.css';

const PAGE_SIZE = 20;

interface DailyAttendanceProps {
  canWrite: boolean;
  apiConfigured: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}

export function DailyAttendance({
  canWrite,
  apiConfigured,
  createOpen,
  onCreateOpenChange,
}: DailyAttendanceProps) {
  const [date, setDate] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [subjectId, setSubjectId] = React.useState('');
  const [status, setStatus] = React.useState<SessionStatusFilter | 'all'>('all');
  const [type, setType] = React.useState<SessionType | 'all'>('all');
  const [page, setPage] = React.useState(1);
  const [selectedSessionId, setSelectedSessionId] = React.useState<number | null>(null);

  const [filterDrawerOpen, setFilterDrawerOpen] = React.useState(false);
  const [draftBatchId, setDraftBatchId] = React.useState('');
  const [draftSubjectId, setDraftSubjectId] = React.useState('');
  const [draftType, setDraftType] = React.useState<SessionType | 'all'>('all');

  const openFilterDrawer = () => {
    setDraftBatchId(batchId);
    setDraftSubjectId(subjectId);
    setDraftType(type);
    setFilterDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setBatchId(draftBatchId);
    setSubjectId(draftSubjectId);
    setType(draftType);
    setPage(1);
    setFilterDrawerOpen(false);
  };

  const handleResetFilters = () => {
    setDate('');
    setBatchId('');
    setSubjectId('');
    setStatus('all');
    setType('all');
    setDraftBatchId('');
    setDraftSubjectId('');
    setDraftType('all');
    setPage(1);
    setFilterDrawerOpen(false);
  };

  const query = React.useMemo<ListSessionsQuery>(() => {
    const parsedBatch = batchId.trim() ? Number(batchId) : undefined;
    const parsedSubject = subjectId.trim() ? Number(subjectId) : undefined;
    return {
      date: date.trim() || undefined,
      batchId:
        parsedBatch && Number.isInteger(parsedBatch) && parsedBatch > 0 ? parsedBatch : undefined,
      subjectId:
        parsedSubject && Number.isInteger(parsedSubject) && parsedSubject > 0
          ? parsedSubject
          : undefined,
      status: status === 'all' ? undefined : status,
      type: type === 'all' ? undefined : type,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    };
  }, [date, batchId, subjectId, status, type, page]);

  const sessionsQuery = useAttendanceSessions(query, apiConfigured && selectedSessionId === null);

  const chips = React.useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (date.trim()) {
      list.push({
        key: 'date',
        label: 'Date',
        value: date,
        onRemove: () => {
          setDate('');
          setPage(1);
        },
      });
    }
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
    if (subjectId.trim()) {
      list.push({
        key: 'subjectId',
        label: 'Subject ID',
        value: `#${subjectId}`,
        onRemove: () => {
          setSubjectId('');
          setPage(1);
        },
      });
    }
    if (type !== 'all') {
      list.push({
        key: 'type',
        label: 'Type',
        value: type,
        onRemove: () => {
          setType('all');
          setPage(1);
        },
      });
    }
    return list;
  }, [date, status, batchId, subjectId, type]);

  if (selectedSessionId !== null) {
    return (
      <div className={styles.container}>
        <SessionRosterPanel
          sessionId={selectedSessionId}
          canWrite={canWrite}
          onBack={() => setSelectedSessionId(null)}
        />
        <CreateSessionDialog
          open={createOpen}
          onOpenChange={onCreateOpenChange}
          onCreated={(session) => setSelectedSessionId(session.id)}
        />
      </div>
    );
  }

  const rawItems = sessionsQuery.data?.data ?? [];
  const totalItems = sessionsQuery.data?.meta.total ?? rawItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

  type TableRow = Omit<AttendanceSession, 'id'> & { id: string; sessionIdNum: number };
  const tableRows: TableRow[] = rawItems.map((session) => ({
    ...session,
    id: String(session.id),
    sessionIdNum: session.id,
  }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'id',
      header: 'Session',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>#{row.sessionIdNum}</div>
          <div className={styles.cellSub}>v{row.version}</div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date / Time',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>
            {formatShortDate(row.local_date ?? row.attendance_date ?? row.starts_at)}
          </div>
          <div className={styles.cellSub}>
            {row.starts_at ? formatTimeInInstituteTZ(row.starts_at) : 'Daily register'}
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
      key: 'subject',
      header: 'Subject / Type',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.subject_name ?? 'Daily Register'}</div>
          <div className={styles.cellSub}>
            {row.session_type === 'lecture'
              ? `Lecture${row.lecture_id ? ` #${row.lecture_id}` : ''}`
              : 'Standalone daily'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = getSessionStatusMeta(row.status);
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelectedSessionId(row.sessionIdNum)}
        >
          {canWrite && row.status === 'draft' ? 'Mark Roster' : 'View Roster'}
        </Button>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <div className={styles.primaryFilters}>
            <Input
              id="sessions-date"
              type="date"
              aria-label="Filter by date"
              className={styles.dateInput}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPage(1);
              }}
            />

            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as SessionStatusFilter | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger
                id="sessions-status"
                aria-label="Filter by status"
                className={styles.statusSelect}
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="finalized">Finalized</SelectItem>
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

        <FilterChips chips={chips} onClearAll={handleResetFilters} />
      </div>

      {sessionsQuery.isError ? (
        <ErrorState
          title="Could not load attendance sessions"
          description={getApiErrorMessage(
            sessionsQuery.error,
            'Unable to fetch attendance sessions from the backend.',
          )}
          onRetry={() => void sessionsQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={tableRows}
          isLoading={apiConfigured && sessionsQuery.isLoading}
          emptyTitle={
            apiConfigured ? 'No attendance sessions found' : 'Backend API URL not configured'
          }
          emptyDescription={
            apiConfigured
              ? 'No sessions matched your current filters. Try adjusting filters or create a new session.'
              : 'Configure VITE_API_BASE_URL to load attendance sessions from the backend.'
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
        title="Session Filters"
        onApply={applyDrawerFilters}
        onReset={handleResetFilters}
      >
        <FormField id="drawer-sessions-batch" label="Batch ID">
          <Input
            id="drawer-sessions-batch"
            type="number"
            min={1}
            step={1}
            placeholder="All batches"
            value={draftBatchId}
            onChange={(e) => setDraftBatchId(e.target.value)}
          />
        </FormField>

        <FormField id="drawer-sessions-subject" label="Subject ID">
          <Input
            id="drawer-sessions-subject"
            type="number"
            min={1}
            step={1}
            placeholder="All subjects"
            value={draftSubjectId}
            onChange={(e) => setDraftSubjectId(e.target.value)}
          />
        </FormField>

        <FormField id="drawer-sessions-type" label="Session Type">
          <Select
            value={draftType}
            onValueChange={(value) => setDraftType(value as SessionType | 'all')}
          >
            <SelectTrigger id="drawer-sessions-type">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="lecture">Lecture</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      </FilterDrawer>

      <CreateSessionDialog
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        onCreated={(session) => setSelectedSessionId(session.id)}
      />
    </div>
  );
}
