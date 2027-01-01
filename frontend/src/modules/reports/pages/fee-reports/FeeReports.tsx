import * as React from 'react';
import { AlertCircle, Download, IndianRupee, Receipt, Wallet } from 'lucide-react';
import { StatCard } from '@/components/charts/StatCard';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { DataTable, SearchInput, TableToolbar, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { formatCurrencyINR } from '@/utils/formatters';

function formatCurrencyPaise(paise: number): string {
  return formatCurrencyINR(paise / 100);
}
import {
  useFeeCollections,
  useFeeCollectionsSummary,
  useFeeOutstandingAging,
  useFeeOutstandingSummary,
  useGenerateExport,
} from '../../hooks/useReports';
import type { DatePreset, FeeCollectionItem } from '../../types/reports.types';

interface FeeReportsProps {
  apiConfigured: boolean;
}

export function FeeReports({ apiConfigured }: FeeReportsProps) {
  const [datePreset, setDatePreset] = React.useState<DatePreset>('current_academic_year');
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);

  const filter = { datePreset, search: search.trim() || undefined, page, limit: 10 };
  const summaryQuery = useFeeCollectionsSummary(apiConfigured, { datePreset });
  const listQuery = useFeeCollections(apiConfigured, filter);
  const outstandingSummary = useFeeOutstandingSummary(apiConfigured);
  const agingQuery = useFeeOutstandingAging(apiConfigured);
  const exportMutation = useGenerateExport();

  const feeSummary = summaryQuery.data?.data;
  const outSummary = outstandingSummary.data?.data;
  const agingBuckets = agingQuery.data?.data.buckets ?? [];
  const maxAging = Math.max(1, ...agingBuckets.map((b) => b.amountPaise));

  const columns: DataTableColumn<FeeCollectionItem & { id: string }>[] = [
    {
      key: 'receiptNumber',
      header: 'Receipt',
      render: (r) => <span className="font-mono text-xs">{r.receiptNumber ?? `#${r.paymentId}`}</span>,
    },
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">
            {r.admissionNumber} · {r.batchName}
          </p>
        </div>
      ),
    },
    {
      key: 'paymentDate',
      header: 'Date',
      render: (r) => <span className="text-xs text-text-secondary tabular-nums">{r.paymentDate}</span>,
    },
    {
      key: 'method',
      header: 'Method',
      render: (r) => <span className="text-xs uppercase text-text-secondary">{r.method}</span>,
    },
    {
      key: 'netPaise',
      header: 'Net Amount',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">{formatCurrencyPaise(r.netPaise)}</span>
      ),
    },
  ];

  const rows = (listQuery.data?.data.items ?? []).map((item) => ({
    ...item,
    id: String(item.paymentId),
  }));
  const meta = listQuery.data?.meta;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-56">
          <Select value={datePreset} onValueChange={(v) => setDatePreset(v as DatePreset)}>
            <SelectTrigger>
              <SelectValue placeholder="Period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="current_week">Current Week</SelectItem>
              <SelectItem value="current_month">Current Month</SelectItem>
              <SelectItem value="previous_month">Previous Month</SelectItem>
              <SelectItem value="current_academic_year">Academic Year</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!apiConfigured || exportMutation.isPending}
            onClick={() =>
              exportMutation.mutate({
                reportKey: 'fee-collection',
                format: 'pdf',
                filters: { datePreset },
              })
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!apiConfigured || exportMutation.isPending}
            onClick={() =>
              exportMutation.mutate({
                reportKey: 'fee-collection',
                format: 'xlsx',
                filters: { datePreset },
              })
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net Collections"
          value={feeSummary ? formatCurrencyPaise(feeSummary.netCollectionPaise) : '—'}
          context={`${feeSummary?.confirmedPaymentsCount ?? 0} payments`}
          icon={IndianRupee}
          tone="green"
        />
        <StatCard
          label="Gross Confirmed"
          value={feeSummary ? formatCurrencyPaise(feeSummary.grossCollectionPaise) : '—'}
          context={`Refunds: ${feeSummary ? formatCurrencyPaise(feeSummary.refundPaise) : '—'}`}
          icon={Receipt}
          tone="blue"
        />
        <StatCard
          label="Total Outstanding"
          value={outSummary ? formatCurrencyPaise(outSummary.totalOutstandingPaise) : '—'}
          context={`${outSummary?.studentsWithOutstanding ?? 0} students`}
          icon={Wallet}
          tone="orange"
        />
        <StatCard
          label="Overdue Balance"
          value={outSummary ? formatCurrencyPaise(outSummary.totalOverduePaise) : '—'}
          context="Past due date"
          icon={AlertCircle}
          tone="red"
        />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-text-primary">Outstanding Fee Aging</h4>
            <p className="text-xs text-text-muted">Overdue &amp; upcoming installment buckets</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!apiConfigured || exportMutation.isPending}
            onClick={() =>
              exportMutation.mutate({ reportKey: 'fee-outstanding', format: 'xlsx', filters: {} })
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Outstanding XLSX
          </Button>
        </div>
        <div className="mt-4 space-y-3">
          {agingBuckets.length === 0 ? (
            <p className="text-xs text-text-muted">No overdue aging buckets available.</p>
          ) : (
            agingBuckets.map((b) => (
              <div key={b.key} className="grid grid-cols-[170px_1fr_110px] items-center gap-3 text-xs">
                <span className="font-medium text-text-secondary">{b.label}</span>
                <ProgressBar
                  value={Math.round((b.amountPaise / maxAging) * 100)}
                  heightClassName="h-2"
                />
                <span className="text-right font-semibold tabular-nums text-text-primary">
                  {formatCurrencyPaise(b.amountPaise)}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={rows}
        isLoading={listQuery.isLoading}
        emptyTitle="No fee transactions"
        emptyDescription="Confirmed fee receipts will appear here."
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
                placeholder="Search student or receipt..."
              />
            }
          />
        }
        pagination={
          meta
            ? {
                page: meta.page ?? page,
                totalPages: meta.totalPages ?? 1,
                totalItems: meta.total ?? rows.length,
                pageSize: meta.limit ?? 10,
                onPageChange: setPage,
              }
            : undefined
        }
      />
    </div>
  );
}
