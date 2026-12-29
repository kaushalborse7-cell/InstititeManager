import * as React from 'react';
import { Layers, SlidersHorizontal, Users } from 'lucide-react';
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
import { BatchSummaryDrawer } from '../../components/attendance-register/BatchSummaryDrawer';
import { CorrectRecordDialog } from '../../components/attendance-register/CorrectRecordDialog';
import { LateEntryDialog } from '../../components/attendance-register/LateEntryDialog';
import { StudentSummaryDrawer } from '../../components/attendance-register/StudentSummaryDrawer';
import {
  getApiErrorMessage,
  getMarkStatusMeta,
  MARK_STATUS_OPTIONS,
} from '../../components/shared/attendanceFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { useAttendanceRegister, useAttendanceRules } from '../../hooks/useAttendance';
import type {
  AttendanceMarkStatus,
  RegisterQuery,
  RegisterRecord,
  SessionType,
} from '../../types/attendance.types';
import styles from './AttendanceRegister.module.css';

const PAGE_SIZE = 20;

interface AttendanceRegisterProps {
  canWrite: boolean;
  isStudent: boolean;
  apiConfigured: boolean;
}

export function AttendanceRegister({
  canWrite,
  isStudent,
  apiConfigured,
}: AttendanceRegisterProps) {
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [subjectId, setSubjectId] = React.useState('');
  const [studentId, setStudentId] = React.useState('');
  const [status, setStatus] = React.useState<AttendanceMarkStatus | 'all'>('all');
  const [type, setType] = React.useState<SessionType | 'all'>('all');
  const [page, setPage] = React.useState(1);

  const [filterDrawerOpen, setFilterDrawerOpen] = React.useState(false);
  const [draftDateFrom, setDraftDateFrom] = React.useState('');
  const [draftDateTo, setDraftDateTo] = React.useState('');
  const [draftBatchId, setDraftBatchId] = React.useState('');
  const [draftSubjectId, setDraftSubjectId] = React.useState('');
  const [draftStudentId, setDraftStudentId] = React.useState('');
  const [draftType, setDraftType] = React.useState<SessionType | 'all'>('all');

  const [studentSummaryOpen, setStudentSummaryOpen] = React.useState(false);
  const [batchSummaryOpen, setBatchSummaryOpen] = React.useState(false);
  const [correctTarget, setCorrectTarget] = React.useState<RegisterRecord | null>(null);
  const [lateTarget, setLateTarget] = React.useState<RegisterRecord | null>(null);

  const openFilterDrawer = () => {
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setDraftBatchId(batchId);
    setDraftSubjectId(subjectId);
    setDraftStudentId(studentId);
    setDraftType(type);
    setFilterDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setBatchId(draftBatchId);
    setSubjectId(draftSubjectId);
    setStudentId(draftStudentId);
    setType(draftType);
    setPage(1);
    setFilterDrawerOpen(false);
  };

  const handleReset = () => {
    setDateFrom('');
    setDateTo('');
    setBatchId('');
    setSubjectId('');
    setStudentId('');
    setStatus('all');
    setType('all');
    setDraftDateFrom('');
    setDraftDateTo('');
    setDraftBatchId('');
    setDraftSubjectId('');
    setDraftStudentId('');
    setDraftType('all');
    setPage(1);
    setFilterDrawerOpen(false);
  };

  const query = React.useMemo<RegisterQuery>(() => {
    const parsePos = (raw: string) => {
      const n = raw.trim() ? Number(raw) : undefined;
      return n && Number.isInteger(n) && n > 0 ? n : undefined;
    };
    return {
      dateFrom: dateFrom.trim() || undefined,
      dateTo: dateTo.trim() || undefined,
      batchId: parsePos(batchId),
      subjectId: parsePos(subjectId),
      studentId: isStudent ? undefined : parsePos(studentId),
      status: status === 'all' ? undefined : status,
      type: type === 'all' ? undefined : type,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    };
  }, [dateFrom, dateTo, batchId, subjectId, studentId, isStudent, status, type, page]);

  const registerQuery = useAttendanceRegister(query, apiConfigured);
  const rulesQuery = useAttendanceRules(undefined, apiConfigured);
  const minimumPercent = rulesQuery.data?.data.minimumAttendancePercent ?? 75;

  const chips = React.useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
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
  }, [dateFrom, dateTo, status, batchId, subjectId, studentId, isStudent, type]);

  const payload = registerQuery.data?.data;
  const items = payload?.items ?? [];
  const totalItems = registerQuery.data?.meta.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

  type TableRow = RegisterRecord & { id: string };
  const tableRows: TableRow[] = items.map((r) => ({ ...r, id: String(r.record_id) }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'date',
      header: 'Date / Session',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>
            {formatShortDate(row.attendance_date ?? row.starts_at)}
          </div>
          <div className={styles.cellSub}>
            Session #{row.session_id} · {row.session_type}
          </div>
        </div>
      ),
    },
    {
      key: 'student',
      header: 'Student',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.student_name}</div>
          <div className={styles.cellSub}>
            {row.admission_number} · #{row.student_id}
          </div>
        </div>
      ),
    },
    {
      key: 'batch',
      header: 'Batch / Subject',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.batch_name}</div>
          <div className={styles.cellSub}>{row.subject_name ?? 'Daily Register'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = getMarkStatusMeta(row.status);
        return (
          <div>
            <StatusBadge label={meta.label} tone={meta.tone} />
            <div className={styles.cellSub}>v{row.version}</div>
          </div>
        );
      },
    },
    {
      key: 'arrival',
      header: 'Arrival',
      render: (row) => (
        <span className="tabular-nums">
          {row.arrival_at ? formatTimeInInstituteTZ(row.arrival_at) : '—'}
        </span>
      ),
    },
    {
      key: 'remarks',
      header: 'Remarks',
      render: (row) => <span>{row.remarks || '—'}</span>,
    },
  ];

  if (canWrite) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className={styles.rowActions}>
          <Button variant="outline" size="sm" onClick={() => setCorrectTarget(row)}>
            Correct
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setLateTarget(row)}>
            Mark Late
          </Button>
        </div>
      ),
    });
  }

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <div className={styles.primaryFilters}>
            <Input
              id="reg-date-from"
              type="date"
              aria-label="From date"
              className={styles.dateInput}
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />

            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as AttendanceMarkStatus | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger
                id="reg-status"
                aria-label="Filter by status"
                className={styles.statusSelect}
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {MARK_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className={styles.toolbarActions}>
            <Button variant="outline" size="sm" onClick={openFilterDrawer}>
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Filters{chips.length > 0 ? ` (${chips.length})` : ''}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!apiConfigured || !payload}
              onClick={() => setStudentSummaryOpen(true)}
            >
              <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Student Summary
            </Button>
            {!isStudent && (
              <Button
                variant="secondary"
                size="sm"
                disabled={!apiConfigured || !payload}
                onClick={() => setBatchSummaryOpen(true)}
              >
                <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Batch Summary
              </Button>
            )}
          </div>
        </div>

        <FilterChips chips={chips} onClearAll={handleReset} />
      </div>

      {registerQuery.isError ? (
        <ErrorState
          title="Could not load attendance register"
          description={getApiErrorMessage(
            registerQuery.error,
            'Unable to fetch attendance records from the backend.',
          )}
          onRetry={() => void registerQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={tableRows}
          isLoading={apiConfigured && registerQuery.isLoading}
          emptyTitle={
            apiConfigured ? 'No attendance records found' : 'Backend API URL not configured'
          }
          emptyDescription={
            apiConfigured
              ? 'No register records match the selected filters.'
              : 'Configure VITE_API_BASE_URL to view attendance records.'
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
        title="Register Filters"
        onApply={applyDrawerFilters}
        onReset={handleReset}
      >
        <div className={styles.dateRangeGrid}>
          <FormField id="drawer-reg-from" label="From Date">
            <Input
              id="drawer-reg-from"
              type="date"
              value={draftDateFrom}
              onChange={(e) => setDraftDateFrom(e.target.value)}
            />
          </FormField>

          <FormField id="drawer-reg-to" label="To Date">
            <Input
              id="drawer-reg-to"
              type="date"
              value={draftDateTo}
              onChange={(e) => setDraftDateTo(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="drawer-reg-batch" label="Batch ID">
          <Input
            id="drawer-reg-batch"
            type="number"
            min={1}
            step={1}
            placeholder="All batches"
            value={draftBatchId}
            onChange={(e) => setDraftBatchId(e.target.value)}
          />
        </FormField>

        <FormField id="drawer-reg-subject" label="Subject ID">
          <Input
            id="drawer-reg-subject"
            type="number"
            min={1}
            step={1}
            placeholder="All subjects"
            value={draftSubjectId}
            onChange={(e) => setDraftSubjectId(e.target.value)}
          />
        </FormField>

        {!isStudent && (
          <FormField id="drawer-reg-student" label="Student ID">
            <Input
              id="drawer-reg-student"
              type="number"
              min={1}
              step={1}
              placeholder="All students"
              value={draftStudentId}
              onChange={(e) => setDraftStudentId(e.target.value)}
            />
          </FormField>
        )}

        <FormField id="drawer-reg-type" label="Session Type">
          <Select
            value={draftType}
            onValueChange={(value) => setDraftType(value as SessionType | 'all')}
          >
            <SelectTrigger id="drawer-reg-type">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="lecture">Lecture</SelectItem>
              <SelectItem value="daily">Daily</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      </FilterDrawer>

      <StudentSummaryDrawer
        open={studentSummaryOpen}
        onOpenChange={setStudentSummaryOpen}
        students={payload?.summary.students ?? []}
        minimumPercent={minimumPercent}
      />

      {!isStudent && (
        <BatchSummaryDrawer
          open={batchSummaryOpen}
          onOpenChange={setBatchSummaryOpen}
          batches={payload?.summary.batches ?? []}
          minimumPercent={minimumPercent}
        />
      )}

      <CorrectRecordDialog
        record={correctTarget}
        open={correctTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCorrectTarget(null);
        }}
      />

      <LateEntryDialog
        open={lateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setLateTarget(null);
        }}
        defaultRecordId={lateTarget?.record_id}
        studentLabel={
          lateTarget
            ? `${lateTarget.student_name} (${lateTarget.admission_number}) · Record #${lateTarget.record_id}`
            : undefined
        }
      />
    </div>
  );
}
