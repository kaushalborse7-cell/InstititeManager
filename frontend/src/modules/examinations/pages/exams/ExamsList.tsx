import * as React from 'react';
import { Award, Eye, SlidersHorizontal, Tags, Users } from 'lucide-react';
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
import { CandidatesDrawer } from '../../components/exams/CandidatesDrawer';
import { ExamDetailsDrawer } from '../../components/exams/ExamDetailsDrawer';
import { ExamFormDrawer } from '../../components/exams/ExamFormDrawer';
import { ExamTypesDrawer } from '../../components/exams/ExamTypesDrawer';
import { ScheduleSubjectDrawer } from '../../components/exams/ScheduleSubjectDrawer';
import {
  getApiErrorMessage,
  getExamStatusMeta,
  getWorkflowStateMeta,
} from '../../components/shared/examFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { useExams } from '../../hooks/useExaminations';
import type {
  Examination,
  ExamStatus,
  ExamSubject,
  ExamWorkflowState,
  ListExamsQuery,
} from '../../types/examinations.types';
import styles from './ExamsList.module.css';

const PAGE_SIZE = 20;

interface ExamsListProps {
  isAdmin: boolean;
  canManage: boolean;
  apiConfigured: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
  onOpenResults: (examId: number) => void;
}

export function ExamsList({
  isAdmin,
  canManage,
  apiConfigured,
  createOpen,
  onCreateOpenChange,
  onOpenResults,
}: ExamsListProps) {
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<ExamStatus | 'all'>('all');
  const [workflowState, setWorkflowState] = React.useState<ExamWorkflowState | 'all'>('all');
  const [batchId, setBatchId] = React.useState('');
  const [examTypeId, setExamTypeId] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [filterOpen, setFilterOpen] = React.useState(false);
  const [draftWorkflow, setDraftWorkflow] = React.useState<ExamWorkflowState | 'all'>('all');
  const [draftBatch, setDraftBatch] = React.useState('');
  const [draftType, setDraftType] = React.useState('');

  const [typesOpen, setTypesOpen] = React.useState(false);
  const [editingExam, setEditingExam] = React.useState<Examination | null>(null);
  const [detailsExamId, setDetailsExamId] = React.useState<number | null>(null);
  const [scheduleTarget, setScheduleTarget] = React.useState<{
    examId: number;
    subject: ExamSubject | null;
  } | null>(null);
  const [candidatesTarget, setCandidatesTarget] = React.useState<Examination | null>(null);

  const query = React.useMemo<ListExamsQuery>(() => {
    const parsePos = (raw: string) => {
      const n = raw.trim() ? Number(raw) : undefined;
      return n && Number.isInteger(n) && n > 0 ? n : undefined;
    };
    return {
      page,
      limit: PAGE_SIZE,
      search: search.trim() || undefined,
      status: status === 'all' ? undefined : status,
      workflowState: workflowState === 'all' ? undefined : workflowState,
      batchId: parsePos(batchId),
      examTypeId: parsePos(examTypeId),
    };
  }, [page, search, status, workflowState, batchId, examTypeId]);

  const examsQuery = useExams(query, apiConfigured);

  const openFilters = () => {
    setDraftWorkflow(workflowState);
    setDraftBatch(batchId);
    setDraftType(examTypeId);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setWorkflowState(draftWorkflow);
    setBatchId(draftBatch);
    setExamTypeId(draftType);
    setPage(1);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setWorkflowState('all');
    setBatchId('');
    setExamTypeId('');
    setDraftWorkflow('all');
    setDraftBatch('');
    setDraftType('');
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
    if (workflowState !== 'all') {
      list.push({
        key: 'workflow',
        label: 'Workflow',
        value: workflowState,
        onRemove: () => {
          setWorkflowState('all');
          setPage(1);
        },
      });
    }
    if (batchId.trim()) {
      list.push({
        key: 'batchId',
        label: 'Batch ID',
        value: batchId.trim(),
        onRemove: () => {
          setBatchId('');
          setPage(1);
        },
      });
    }
    if (examTypeId.trim()) {
      list.push({
        key: 'examTypeId',
        label: 'Type ID',
        value: examTypeId.trim(),
        onRemove: () => {
          setExamTypeId('');
          setPage(1);
        },
      });
    }
    return list;
  }, [status, workflowState, batchId, examTypeId]);

  type ExamRow = Omit<Examination, 'id'> & { id: string; rawId: number; raw: Examination };
  const columns: DataTableColumn<ExamRow>[] = [
    {
      key: 'title',
      header: 'Examination',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.title}</div>
          <div className={styles.cellSub}>
            {row.exam_type_name} · Exam #{row.rawId}
          </div>
        </div>
      ),
    },
    {
      key: 'batch',
      header: 'Batch',
      render: (row) => (
        <div>
          <div>{row.batch_name}</div>
          <div className={styles.cellSub}>Batch #{row.batch_id}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = getExamStatusMeta(row.status);
        return <StatusBadge tone={meta.tone} label={meta.label} />;
      },
    },
    {
      key: 'workflow',
      header: 'Workflow',
      render: (row) => {
        const meta = getWorkflowStateMeta(row.workflow_state);
        return (
          <div className={styles.workflowCell}>
            <StatusBadge tone={meta.tone} label={meta.label} />
            {row.is_locked && <span className={styles.cellSub}>Locked</span>}
          </div>
        );
      },
    },
    {
      key: 'rounding',
      header: 'Rounding',
      render: (row) => <span className={styles.capText}>{row.rounding_mode}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className={styles.rowActions}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDetailsExamId(row.rawId)}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            View
          </Button>
          {canManage && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCandidatesTarget(row.raw)}
              title="Manage candidates"
              aria-label={`Candidates for ${row.title}`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenResults(row.rawId)}
            title="View results"
            aria-label={`Results for ${row.title}`}
          >
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const rawRows = React.useMemo(() => examsQuery.data?.data ?? [], [examsQuery.data?.data]);
  const rows = React.useMemo(
    () => rawRows.map((item) => ({ ...item, id: String(item.id), rawId: item.id, raw: item })),
    [rawRows],
  );
  const meta = examsQuery.data?.meta;
  const totalCount = meta?.total ?? rawRows.length;
  const totalPages = meta?.totalPages ?? Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const advancedCount =
    (workflowState !== 'all' ? 1 : 0) + (batchId.trim() ? 1 : 0) + (examTypeId.trim() ? 1 : 0);

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <div className={styles.primaryFilters}>
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search examinations..."
            />
            <div className={styles.statusSelect}>
              <Select
                value={status}
                onValueChange={(v) => {
                  setStatus(v as ExamStatus | 'all');
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by exam status">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className={styles.toolbarActions}>
            <Button type="button" variant="outline" size="sm" onClick={() => setTypesOpen(true)}>
              <Tags className="h-3.5 w-3.5" aria-hidden="true" />
              Exam Types
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={openFilters}>
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters{advancedCount > 0 ? ` (${advancedCount})` : ''}
            </Button>
          </div>
        </div>
        <FilterChips chips={chips} onClearAll={resetFilters} />
      </div>

      {examsQuery.isError ? (
        <ErrorState
          title="Unable to load examinations"
          description={getApiErrorMessage(examsQuery.error, 'Could not fetch examinations.')}
          onRetry={() => void examsQuery.refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          isLoading={examsQuery.isLoading}
          emptyTitle="No examinations found"
          emptyDescription={
            chips.length > 0 || search.trim()
              ? 'No examinations match your active filters.'
              : 'Create an examination to schedule subjects, manage candidates, and record marks.'
          }
          pagination={{
            page,
            pageSize: PAGE_SIZE,
            totalItems: totalCount,
            totalPages,
            onPageChange: (next) => {
              if (next >= 1 && next <= totalPages) setPage(next);
            },
          }}
        />
      )}

      <FilterDrawer
        open={filterOpen}
        onOpenChange={setFilterOpen}
        onApply={applyFilters}
        onReset={resetFilters}
      >
        <FormField label="Workflow State" id="ef-workflow">
          <Select
            value={draftWorkflow}
            onValueChange={(v) => setDraftWorkflow(v as ExamWorkflowState | 'all')}
          >
            <SelectTrigger id="ef-workflow">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All States</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="verified">Verified</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="locked">Locked</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField label="Batch ID" id="ef-batch-id">
          <Input
            id="ef-batch-id"
            type="number"
            min={1}
            step={1}
            value={draftBatch}
            onChange={(e) => setDraftBatch(e.target.value)}
            placeholder="Numeric Batch ID"
          />
        </FormField>

        <FormField label="Exam Type ID" id="ef-type-id">
          <Input
            id="ef-type-id"
            type="number"
            min={1}
            step={1}
            value={draftType}
            onChange={(e) => setDraftType(e.target.value)}
            placeholder="Numeric Exam Type ID"
          />
        </FormField>
      </FilterDrawer>

      <ExamTypesDrawer
        open={typesOpen}
        onOpenChange={setTypesOpen}
        isAdmin={isAdmin}
        apiConfigured={apiConfigured}
      />

      <ExamFormDrawer
        open={createOpen || Boolean(editingExam)}
        onOpenChange={(open) => {
          if (!open) {
            onCreateOpenChange(false);
            setEditingExam(null);
          }
        }}
        editing={editingExam}
        apiConfigured={apiConfigured}
      />

      <ExamDetailsDrawer
        open={detailsExamId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailsExamId(null);
        }}
        examId={detailsExamId}
        isAdmin={isAdmin}
        canManage={canManage}
        apiConfigured={apiConfigured}
        onEditExam={(exam) => {
          setDetailsExamId(null);
          setEditingExam(exam);
        }}
        onScheduleSubject={(id, subj) => setScheduleTarget({ examId: id, subject: subj })}
        onOpenCandidates={(exam) => setCandidatesTarget(exam)}
      />

      {scheduleTarget && (
        <ScheduleSubjectDrawer
          open={Boolean(scheduleTarget)}
          onOpenChange={(open) => {
            if (!open) setScheduleTarget(null);
          }}
          examId={scheduleTarget.examId}
          editing={scheduleTarget.subject}
          apiConfigured={apiConfigured}
        />
      )}

      <CandidatesDrawer
        open={Boolean(candidatesTarget)}
        onOpenChange={(open) => {
          if (!open) setCandidatesTarget(null);
        }}
        examId={candidatesTarget?.id ?? null}
        examTitle={candidatesTarget?.title}
        isAdmin={isAdmin}
        canManage={canManage}
        apiConfigured={apiConfigured}
      />
    </div>
  );
}
