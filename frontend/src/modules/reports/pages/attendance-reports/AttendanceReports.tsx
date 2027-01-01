import * as React from 'react';
import { AlertTriangle, CalendarCheck, Clock, Download, UserCheck } from 'lucide-react';
import { StatCard } from '@/components/charts/StatCard';
import { DataTable, SearchInput, TableToolbar, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { formatPercentage } from '@/utils/formatters';
import {
  useAttendanceShortageReport,
  useAttendanceSummaryReport,
  useGenerateExport,
} from '../../hooks/useReports';
import type { AttendanceShortageItem, DatePreset } from '../../types/reports.types';

interface AttendanceReportsProps {
  apiConfigured: boolean;
}

export function AttendanceReports({ apiConfigured }: AttendanceReportsProps) {
  const [datePreset, setDatePreset] = React.useState<DatePreset>('current_academic_year');
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);

  const summaryQuery = useAttendanceSummaryReport(apiConfigured, { datePreset });
  const shortageQuery = useAttendanceShortageReport(apiConfigured, {
    datePreset,
    search: search.trim() || undefined,
    page,
    limit: 10,
  });
  const exportMutation = useGenerateExport();

  const summary = summaryQuery.data?.data;
  const lec = summary?.lecture;
  const threshold = shortageQuery.data?.data.thresholdPercent ?? summary?.thresholdPercent ?? 75;

  const columns: DataTableColumn<AttendanceShortageItem & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">{r.admissionNumber}</p>
        </div>
      ),
    },
    {
      key: 'batchName',
      header: 'Batch',
      render: (r) => <span className="text-[13px] text-text-secondary">{r.batchName}</span>,
    },
    {
      key: 'attended',
      header: 'Attended',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.attended}</span>,
    },
    {
      key: 'eligibleSessions',
      header: 'Eligible Sessions',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.eligibleSessions}</span>,
    },
    {
      key: 'attendancePercent',
      header: 'Attendance %',
      align: 'right',
      render: (r) => (
        <span className="font-semibold text-danger tabular-nums">
          {r.attendancePercent !== null ? formatPercentage(r.attendancePercent) : '—'}
        </span>
      ),
    },
  ];

  const rows = (shortageQuery.data?.data.items ?? []).map((item) => ({
    ...item,
    id: String(item.enrollmentId),
  }));
  const meta = shortageQuery.data?.meta;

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
              exportMutation.mutate({ reportKey: 'attendance', format: 'pdf', filters: { datePreset } })
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Attendance PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!apiConfigured || exportMutation.isPending}
            onClick={() =>
              exportMutation.mutate({
                reportKey: 'attendance-shortage',
                format: 'xlsx',
                filters: { datePreset },
              })
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Shortage XLSX
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Overall Lecture Attendance"
          value={
            lec?.attendancePercent !== null && lec?.attendancePercent !== undefined
              ? formatPercentage(lec.attendancePercent)
              : '—'
          }
          context={`${lec?.recordedSessions ?? 0} records`}
          icon={CalendarCheck}
          tone="green"
        />
        <StatCard
          label="Attended"
          value={lec?.attended ?? 0}
          context={`Leave: ${lec?.approvedLeave ?? 0}`}
          icon={UserCheck}
          tone="blue"
        />
        <StatCard
          label="Late Entries"
          value={lec?.late ?? 0}
          context="Counted as attended"
          icon={Clock}
          tone="orange"
        />
        <StatCard
          label={`Below ${threshold}% Threshold`}
          value={meta?.total ?? rows.length}
          context="Shortage students"
          icon={AlertTriangle}
          tone="red"
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        isLoading={shortageQuery.isLoading}
        emptyTitle="No attendance shortages"
        emptyDescription={`All students meet the ${threshold}% minimum attendance threshold.`}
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
                placeholder="Search shortage student..."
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
