import * as React from 'react';
import { Plus, SlidersHorizontal } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FormField } from '@/components/forms/FormField';
import { DataTable, SearchInput, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { formatShortDate } from '@/utils/formatters';
import { CreateDoubtDrawer } from '../../components/doubts/CreateDoubtDrawer';
import { DoubtThreadDrawer } from '../../components/doubts/DoubtThreadDrawer';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import {
  getApiErrorMessage,
  getDoubtStatusMeta,
} from '../../components/shared/learningFormatters';
import { useDoubts } from '../../hooks/useLearning';
import type { Doubt, DoubtLifecycleStatus, ListDoubtsQuery } from '../../types/learning.types';
import styles from './Doubts.module.css';

const PAGE_SIZE = 20;

export function Doubts({
  isStudent,
  apiConfigured,
}: {
  isStudent: boolean;
  apiConfigured: boolean;
}) {
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<DoubtLifecycleStatus | 'all'>('all');
  const [batchId, setBatchId] = React.useState('');
  const [subjectId, setSubjectId] = React.useState('');
  const [studentId, setStudentId] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [filterOpen, setFilterOpen] = React.useState(false);
  const [draftBatch, setDraftBatch] = React.useState('');
  const [draftSubject, setDraftSubject] = React.useState('');
  const [draftStudent, setDraftStudent] = React.useState('');

  const [createOpen, setCreateOpen] = React.useState(false);
  const [threadId, setThreadId] = React.useState<number | null>(null);

  const query = React.useMemo<ListDoubtsQuery>(() => {
    const parsePos = (raw: string) => {
      const n = raw.trim() ? Number(raw) : undefined;
      return n && Number.isInteger(n) && n > 0 ? n : undefined;
    };
    return {
      page,
      limit: PAGE_SIZE,
      search: search.trim() || undefined,
      status: status === 'all' ? undefined : status,
      batchId: parsePos(batchId),
      subjectId: parsePos(subjectId),
      studentId: isStudent ? undefined : parsePos(studentId),
    };
  }, [page, search, status, batchId, subjectId, studentId, isStudent]);

  const doubtsQuery = useDoubts(query, apiConfigured);

  const openFilters = () => {
    setDraftBatch(batchId);
    setDraftSubject(subjectId);
    setDraftStudent(studentId);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setBatchId(draftBatch);
    setSubjectId(draftSubject);
    setStudentId(draftStudent);
    setPage(1);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setBatchId('');
    setSubjectId('');
    setStudentId('');
    setDraftBatch('');
    setDraftSubject('');
    setDraftStudent('');
    setPage(1);
    setFilterOpen(false);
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
    return list;
  }, [status, batchId, subjectId, studentId, isStudent]);

  const items = doubtsQuery.data?.data ?? [];
  const totalItems = doubtsQuery.data?.meta.total ?? items.length;
  const totalPages = Math.max(
    1,
    doubtsQuery.data?.meta.totalPages ?? Math.ceil(totalItems / PAGE_SIZE),
  );

  type TableRow = Omit<Doubt, 'id'> & { id: string; doubtIdNum: number };
  const rows: TableRow[] = items.map((d) => ({ ...d, id: String(d.id), doubtIdNum: d.id }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'question',
      header: 'Question',
      className: styles.questionCell,
      render: (row) => (
        <div>
          <div className="font-medium text-text-primary">{row.question}</div>
          <div className="text-xs text-text-muted">
            {row.student_name} · #{row.doubtIdNum}
          </div>
        </div>
      ),
    },
    {
      key: 'batch',
      header: 'Batch / Subject',
      render: (row) => (
        <div>
          <div className="font-medium text-text-primary">{row.batch_name}</div>
          <div className="text-xs text-text-muted">{row.subject_name}</div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Posted',
      render: (row) => <span className="tabular-nums">{formatShortDate(row.created_at)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = getDoubtStatusMeta(row.lifecycle_status);
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <Button variant="outline" size="sm" onClick={() => setThreadId(row.doubtIdNum)}>
          Open Thread
        </Button>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <div className={styles.primaryFilters}>
            <SearchInput
              placeholder="Search doubts..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              onClear={() => {
                setSearch('');
                setPage(1);
              }}
            />

            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v as DoubtLifecycleStatus | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by doubt status" className={styles.statusSelect}>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="reopened">Reopened</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={styles.toolbarActions}>
            <Button variant="outline" size="sm" onClick={openFilters}>
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Filters{chips.length > 0 ? ` (${chips.length})` : ''}
            </Button>
            {isStudent && (
              <Button size="sm" disabled={!apiConfigured} onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Ask Doubt
              </Button>
            )}
          </div>
        </div>
        <FilterChips chips={chips} onClearAll={resetFilters} />
      </div>

      {doubtsQuery.isError ? (
        <ErrorState
          title="Could not load doubts"
          description={getApiErrorMessage(doubtsQuery.error, 'Unable to fetch doubt threads.')}
          onRetry={() => void doubtsQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={rows}
          isLoading={apiConfigured && doubtsQuery.isLoading}
          emptyTitle={apiConfigured ? 'No doubts found' : 'Backend API URL not configured'}
          emptyDescription={
            apiConfigured
              ? 'No doubt threads matched your current filters.'
              : 'Configure VITE_API_BASE_URL to view doubt threads.'
          }
          pagination={
            totalItems > 0
              ? { page, totalPages, totalItems, pageSize: PAGE_SIZE, onPageChange: setPage }
              : undefined
          }
        />
      )}

      <FilterDrawer
        open={filterOpen}
        onOpenChange={setFilterOpen}
        title="Doubt Filters"
        onApply={applyFilters}
        onReset={resetFilters}
      >
        <FormField id="doubt-filter-batch" label="Batch ID">
          <Input
            id="doubt-filter-batch"
            type="number"
            min={1}
            step={1}
            value={draftBatch}
            onChange={(e) => setDraftBatch(e.target.value)}
          />
        </FormField>

        <FormField id="doubt-filter-subject" label="Subject ID">
          <Input
            id="doubt-filter-subject"
            type="number"
            min={1}
            step={1}
            value={draftSubject}
            onChange={(e) => setDraftSubject(e.target.value)}
          />
        </FormField>

        {!isStudent && (
          <FormField id="doubt-filter-student" label="Student ID">
            <Input
              id="doubt-filter-student"
              type="number"
              min={1}
              step={1}
              value={draftStudent}
              onChange={(e) => setDraftStudent(e.target.value)}
            />
          </FormField>
        )}
      </FilterDrawer>

      <CreateDoubtDrawer open={createOpen} onOpenChange={setCreateOpen} />
      <DoubtThreadDrawer
        doubtId={threadId}
        open={threadId !== null}
        onOpenChange={(open) => {
          if (!open) setThreadId(null);
        }}
      />
    </div>
  );
}
