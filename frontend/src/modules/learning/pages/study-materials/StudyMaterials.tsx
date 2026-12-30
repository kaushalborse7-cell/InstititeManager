import * as React from 'react';
import { ExternalLink, SlidersHorizontal } from 'lucide-react';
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
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import {
  getApiErrorMessage,
  getMaterialStatusMeta,
  isSafeHttpUrl,
  MATERIAL_TYPE_LABELS,
} from '../../components/shared/learningFormatters';
import { MaterialDetailsDrawer } from '../../components/study-materials/MaterialDetailsDrawer';
import { MaterialFormDrawer } from '../../components/study-materials/MaterialFormDrawer';
import { useMaterials } from '../../hooks/useLearning';
import type {
  ListMaterialsQuery,
  MaterialStatus,
  MaterialType,
  StudyMaterial,
} from '../../types/learning.types';
import styles from './StudyMaterials.module.css';

const PAGE_SIZE = 20;

interface StudyMaterialsProps {
  canWrite: boolean;
  apiConfigured: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}

export function StudyMaterials({
  canWrite,
  apiConfigured,
  createOpen,
  onCreateOpenChange,
}: StudyMaterialsProps) {
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<MaterialStatus | 'all'>('all');
  const [materialType, setMaterialType] = React.useState<MaterialType | 'all'>('all');
  const [subjectId, setSubjectId] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [courseId, setCourseId] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [filterOpen, setFilterOpen] = React.useState(false);
  const [draftType, setDraftType] = React.useState<MaterialType | 'all'>('all');
  const [draftSubject, setDraftSubject] = React.useState('');
  const [draftBatch, setDraftBatch] = React.useState('');
  const [draftCourse, setDraftCourse] = React.useState('');

  const [viewId, setViewId] = React.useState<number | null>(null);
  const [editing, setEditing] = React.useState<StudyMaterial | null>(null);

  const query = React.useMemo<ListMaterialsQuery>(() => {
    const parsePos = (raw: string) => {
      const n = raw.trim() ? Number(raw) : undefined;
      return n && Number.isInteger(n) && n > 0 ? n : undefined;
    };
    return {
      page,
      limit: PAGE_SIZE,
      search: search.trim() || undefined,
      status: status === 'all' ? undefined : status,
      materialType: materialType === 'all' ? undefined : materialType,
      subjectId: parsePos(subjectId),
      batchId: parsePos(batchId),
      courseId: parsePos(courseId),
    };
  }, [page, search, status, materialType, subjectId, batchId, courseId]);

  const materialsQuery = useMaterials(query, apiConfigured);

  const openFilters = () => {
    setDraftType(materialType);
    setDraftSubject(subjectId);
    setDraftBatch(batchId);
    setDraftCourse(courseId);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setMaterialType(draftType);
    setSubjectId(draftSubject);
    setBatchId(draftBatch);
    setCourseId(draftCourse);
    setPage(1);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setMaterialType('all');
    setSubjectId('');
    setBatchId('');
    setCourseId('');
    setDraftType('all');
    setDraftSubject('');
    setDraftBatch('');
    setDraftCourse('');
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
    if (materialType !== 'all') {
      list.push({
        key: 'materialType',
        label: 'Type',
        value: MATERIAL_TYPE_LABELS[materialType] ?? materialType,
        onRemove: () => {
          setMaterialType('all');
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
    if (courseId.trim()) {
      list.push({
        key: 'courseId',
        label: 'Course ID',
        value: `#${courseId}`,
        onRemove: () => {
          setCourseId('');
          setPage(1);
        },
      });
    }
    return list;
  }, [status, materialType, subjectId, batchId, courseId]);

  const items = materialsQuery.data?.data ?? [];
  const totalItems = materialsQuery.data?.meta.total ?? items.length;
  const totalPages = Math.max(1, materialsQuery.data?.meta.totalPages ?? Math.ceil(totalItems / PAGE_SIZE));

  type TableRow = Omit<StudyMaterial, 'id'> & { id: string; materialIdNum: number };
  const rows: TableRow[] = items.map((m) => ({ ...m, id: String(m.id), materialIdNum: m.id }));

  const columns: DataTableColumn<TableRow>[] = [
    {
      key: 'title',
      header: 'Material',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.title}</div>
          <div className={styles.cellSub}>
            {MATERIAL_TYPE_LABELS[row.material_type] ?? row.material_type} · {row.teacher_name}
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (row) => (
        <div>
          <div className={styles.cellPrimary}>{row.subject_name}</div>
          <div className={styles.cellSub}>{row.subject_code}</div>
        </div>
      ),
    },
    {
      key: 'published',
      header: 'Published',
      render: (row) => <span>{row.published_at ? formatShortDate(row.published_at) : '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = getMaterialStatusMeta(row.status);
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const linkUrl = isSafeHttpUrl(row.external_url)
          ? row.external_url
          : isSafeHttpUrl(row.file_url)
            ? row.file_url
            : null;
        return (
          <div className={styles.rowActions}>
            {linkUrl && (
              <Button variant="ghost" size="sm" asChild>
                <a href={linkUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open
                </a>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setViewId(row.materialIdNum)}>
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
              placeholder="Search materials..."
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
                setStatus(v as MaterialStatus | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by status" className={styles.statusSelect}>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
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

      {materialsQuery.isError ? (
        <ErrorState
          title="Could not load study materials"
          description={getApiErrorMessage(materialsQuery.error, 'Unable to fetch study materials.')}
          onRetry={() => void materialsQuery.refetch()}
        />
      ) : (
        <DataTable<TableRow>
          columns={columns}
          data={rows}
          isLoading={apiConfigured && materialsQuery.isLoading}
          emptyTitle={apiConfigured ? 'No study materials found' : 'Backend API URL not configured'}
          emptyDescription={
            apiConfigured
              ? 'No study materials matched your current filters.'
              : 'Configure VITE_API_BASE_URL to view study materials.'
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
        title="Material Filters"
        onApply={applyFilters}
        onReset={resetFilters}
      >
        <FormField id="mat-filter-type" label="Material Type">
          <Select value={draftType} onValueChange={(v) => setDraftType(v as MaterialType | 'all')}>
            <SelectTrigger id="mat-filter-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {Object.entries(MATERIAL_TYPE_LABELS).map(([val, label]) => (
                <SelectItem key={val} value={val}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField id="mat-filter-subject" label="Subject ID">
          <Input
            id="mat-filter-subject"
            type="number"
            min={1}
            step={1}
            value={draftSubject}
            onChange={(e) => setDraftSubject(e.target.value)}
          />
        </FormField>

        <FormField id="mat-filter-batch" label="Batch ID">
          <Input
            id="mat-filter-batch"
            type="number"
            min={1}
            step={1}
            value={draftBatch}
            onChange={(e) => setDraftBatch(e.target.value)}
          />
        </FormField>

        <FormField id="mat-filter-course" label="Course ID">
          <Input
            id="mat-filter-course"
            type="number"
            min={1}
            step={1}
            value={draftCourse}
            onChange={(e) => setDraftCourse(e.target.value)}
          />
        </FormField>
      </FilterDrawer>

      <MaterialDetailsDrawer
        materialId={viewId}
        open={viewId !== null}
        onOpenChange={(open) => {
          if (!open) setViewId(null);
        }}
        canWrite={canWrite}
        onEdit={(m) => {
          setViewId(null);
          setEditing(m);
          onCreateOpenChange(true);
        }}
      />

      <MaterialFormDrawer
        open={createOpen}
        onOpenChange={(open) => {
          onCreateOpenChange(open);
          if (!open) setEditing(null);
        }}
        editing={editing}
      />
    </div>
  );
}
