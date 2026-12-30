import * as React from 'react';
import { SlidersHorizontal } from 'lucide-react';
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
import { AssignmentDetailsDrawer } from '../../components/homework/AssignmentDetailsDrawer';
import { AssignmentFormDrawer } from '../../components/homework/AssignmentFormDrawer';
import { SubmissionFormDrawer } from '../../components/homework/SubmissionFormDrawer';
import { SubmissionsDrawer } from '../../components/homework/SubmissionsDrawer';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import {
  getApiErrorMessage,
  getAssignmentStatusMeta,
} from '../../components/shared/learningFormatters';
import { useAssignments } from '../../hooks/useLearning';
import type {
  Assignment,
  EffectiveAssignmentStatus,
  ListAssignmentsQuery,
} from '../../types/learning.types';
import styles from './Homework.module.css';

const PAGE_SIZE = 20;

interface HomeworkProps {
  canWrite: boolean;
  isStudent: boolean;
  apiConfigured: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}

export function Homework({
  canWrite,
  isStudent,
  apiConfigured,
  createOpen,
  onCreateOpenChange,
}: HomeworkProps) {
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<EffectiveAssignmentStatus | 'all'>('all');
  const [batchId, setBatchId] = React.useState('');
  const [subjectId, setSubjectId] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [filterOpen, setFilterOpen] = React.useState(false);
  const [draftBatch, setDraftBatch] = React.useState('');
  const [draftSubject, setDraftSubject] = React.useState('');

  const [viewId, setViewId] = React.useState<number | null>(null);
  const [editing, setEditing] = React.useState<Assignment | null>(null);
  const [submissionsTarget, setSubmissionsTarget] = React.useState<Assignment | null>(null);
  const [submitTarget, setSubmitTarget] = React.useState<Assignment | null>(null);

  const query = React.useMemo<ListAssignmentsQuery>(() => {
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
    };
  }, [page, search, status, batchId, subjectId]);

  const assignmentsQuery = useAssignments(query, apiConfigured);

  const openFilters = () => {
    setDraftBatch(batchId);
    setDraftSubject(subjectId);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setBatchId(draftBatch);
    setSubjectId(draftSubject);
    setPage(1);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setBatchId('');
    setSubjectId('');
    setDraftBatch('');
    setDraftSubject('');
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
    return list;
  }, [status, batchId, subjectId]);

  const items = assignmentsQuery.data?.data ?? [];
  const totalItems = assignmentsQuery.data?.meta.total ?? items.length;
  const totalPages = Math.max(
    1,
    assignmentsQuery.data?.meta.totalPages ?? Math.ceil(totalItems / PAGE_SIZE),
  );

  type TableRow = Omit<Assignment, 'id'> & { id: string; assignmentIdNum: number };
  const rows: TableRow[] = items.map((a) => ({ ...a, id: String(a.id), assignmentIdNum: a.id }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'title',
      header: 'Assignment',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.title}</div>
          <div className={styles.cellSub}>
            {row.batch_name} · {row.subject_name}
          </div>
        </div>
      ),
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (row) => <span className="tabular-nums">{formatShortDate(row.due_at)}</span>,
    },
    {
      key: 'marks',
      header: 'Marks',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">{row.is_ungraded ? 'Ungraded' : row.max_marks}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = getAssignmentStatusMeta(row.effective_status);
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const obj: Assignment = { ...row, id: row.assignmentIdNum };
        return (
          <div className={styles.rowActions}>
            {canWrite && (
              <Button variant="secondary" size="sm" onClick={() => setSubmissionsTarget(obj)}>
                Submissions
              </Button>
            )}
            {isStudent && row.effective_status === 'published' && (
              <Button variant="secondary" size="sm" onClick={() => setSubmitTarget(obj)}>
                Submit
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setViewId(row.assignmentIdNum)}>
              View
            </Button>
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
            <SearchInput
              placeholder="Search homework..."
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
                setStatus(v as EffectiveAssignmentStatus | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by status" className={styles.statusSelect}>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={styles.toolbarActions}>
            <Button variant="outline" size="sm" onClick={openFilters}>
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Filters{chips.length > 0 ? ` (${chips.length})` : ''}
            </Button>
          </div>
        </div>
        <FilterChips chips={chips} onClearAll={resetFilters} />
      </div>

      {assignmentsQuery.isError ? (
        <ErrorState
          title="Could not load homework assignments"
          description={getApiErrorMessage(assignmentsQuery.error, 'Unable to fetch assignments.')}
          onRetry={() => void assignmentsQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={rows}
          isLoading={apiConfigured && assignmentsQuery.isLoading}
          emptyTitle={apiConfigured ? 'No assignments found' : 'Backend API URL not configured'}
          emptyDescription={
            apiConfigured
              ? 'No homework assignments matched your filters.'
              : 'Configure VITE_API_BASE_URL to view homework.'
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
        title="Homework Filters"
        onApply={applyFilters}
        onReset={resetFilters}
      >
        <FormField id="hw-filter-batch" label="Batch ID">
          <Input
            id="hw-filter-batch"
            type="number"
            min={1}
            step={1}
            value={draftBatch}
            onChange={(e) => setDraftBatch(e.target.value)}
          />
        </FormField>

        <FormField id="hw-filter-subject" label="Subject ID">
          <Input
            id="hw-filter-subject"
            type="number"
            min={1}
            step={1}
            value={draftSubject}
            onChange={(e) => setDraftSubject(e.target.value)}
          />
        </FormField>
      </FilterDrawer>

      <AssignmentDetailsDrawer
        assignmentId={viewId}
        open={viewId !== null}
        onOpenChange={(open) => {
          if (!open) setViewId(null);
        }}
        canWrite={canWrite}
        isStudent={isStudent}
        onEdit={(a) => {
          setViewId(null);
          setEditing(a);
          onCreateOpenChange(true);
        }}
        onOpenSubmissions={(a) => {
          setViewId(null);
          setSubmissionsTarget(a);
        }}
        onSubmitWork={(a) => {
          setViewId(null);
          setSubmitTarget(a);
        }}
      />

      <AssignmentFormDrawer
        open={createOpen}
        onOpenChange={(open) => {
          onCreateOpenChange(open);
          if (!open) setEditing(null);
        }}
        editing={editing}
      />

      <SubmissionsDrawer
        assignment={submissionsTarget}
        open={submissionsTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSubmissionsTarget(null);
        }}
      />

      <SubmissionFormDrawer
        open={submitTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSubmitTarget(null);
        }}
        assignmentId={submitTarget?.id ?? null}
        assignmentTitle={submitTarget?.title}
      />
    </div>
  );
}
