import * as React from 'react';
import { BarChart2 } from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DataTable, SearchInput, TableToolbar, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { formatPercentage } from '@/utils/formatters';
import { BatchInspectorDrawer } from '../../components/BatchInspectorDrawer';
import { usePerformanceBatches } from '../../hooks/usePerformance';
import type { BatchPerformanceListItem } from '../../types/performance.types';

interface BatchAnalysisProps {
  apiConfigured: boolean;
  selectedBatchId: number | null;
  onSelectBatchId: (batchId: number | null) => void;
}

function fmtPct(val: number | null | undefined): string {
  return val === null || val === undefined ? '—' : formatPercentage(val);
}

function toneForPct(val: number | null | undefined): 'success' | 'warning' | 'danger' | 'neutral' {
  if (val === null || val === undefined) return 'neutral';
  if (val >= 75) return 'success';
  if (val >= 50) return 'warning';
  return 'danger';
}

export function BatchAnalysis({
  apiConfigured,
  selectedBatchId,
  onSelectBatchId,
}: BatchAnalysisProps) {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);

  const batchesQuery = usePerformanceBatches(apiConfigured, {
    search: search.trim() || undefined,
    page,
    limit: 10,
  });

  const batchColumns: DataTableColumn<BatchPerformanceListItem & { id: string }>[] = [
    {
      key: 'batchName',
      header: 'Batch',
      render: (row) => (
        <button
          type="button"
          onClick={() => onSelectBatchId(row.batchId)}
          className="text-left hover:underline"
        >
          <p className="text-[13px] font-semibold text-text-primary">{row.batchName}</p>
          <p className="text-xs text-text-muted">
            {row.courseName} · {row.academicYearName}
          </p>
        </button>
      ),
    },
    {
      key: 'eligibleStudents',
      header: 'Students',
      align: 'right',
      render: (row) => <span className="font-medium tabular-nums">{row.eligibleStudents}</span>,
    },
    {
      key: 'batchWeightedPercent',
      header: 'Exam Average',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-2">
          <div className="hidden w-16 sm:block">
            <ProgressBar value={row.batchWeightedPercent ?? 0} heightClassName="h-1.5" />
          </div>
          <StatusBadge
            label={fmtPct(row.batchWeightedPercent)}
            tone={toneForPct(row.batchWeightedPercent)}
          />
        </div>
      ),
    },
    {
      key: 'lectureAttendancePercent',
      header: 'Attendance',
      align: 'right',
      render: (row) => (
        <StatusBadge
          label={fmtPct(row.lectureAttendancePercent)}
          tone={toneForPct(row.lectureAttendancePercent)}
        />
      ),
    },
    {
      key: 'passPercent',
      header: 'Pass Rate',
      align: 'right',
      render: (row) => (
        <StatusBadge label={fmtPct(row.passPercent)} tone={toneForPct(row.passPercent)} />
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          variant={selectedBatchId === row.batchId ? 'default' : 'outline'}
          size="sm"
          onClick={() => onSelectBatchId(row.batchId)}
        >
          <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
          Analyze
        </Button>
      ),
    },
  ];

  const batchRows = (batchesQuery.data?.data ?? []).map((b) => ({ ...b, id: String(b.batchId) }));
  const batchMeta = batchesQuery.data?.meta;

  return (
    <>
      <DataTable
        columns={batchColumns}
        data={batchRows}
        isLoading={batchesQuery.isLoading}
        emptyTitle="No batches found"
        emptyDescription="Assigned batches will appear here once configured."
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                onClear={() => {
                  setSearch('');
                  setPage(1);
                }}
                placeholder="Search batch..."
              />
            }
          />
        }
        pagination={
          batchMeta
            ? {
                page: batchMeta.page ?? page,
                totalPages: batchMeta.totalPages ?? 1,
                totalItems: batchMeta.total ?? batchRows.length,
                pageSize: batchMeta.limit ?? 10,
                onPageChange: setPage,
              }
            : undefined
        }
      />

      <BatchInspectorDrawer
        batchId={selectedBatchId}
        apiConfigured={apiConfigured}
        onClose={() => onSelectBatchId(null)}
      />
    </>
  );
}
