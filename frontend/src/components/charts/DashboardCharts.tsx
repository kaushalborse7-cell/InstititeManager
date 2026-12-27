import { BarChart3, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import {
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ATTENDANCE_THRESHOLDS } from '@/constants';
import type { AttendanceMixDatum, BatchAttendanceDatum } from '@/types/common';
import { formatPercentage } from '@/utils/formatters';
import { ProgressBar } from './ProgressIndicators';

function getThresholdColor(pct: number): string {
  if (pct >= ATTENDANCE_THRESHOLDS.excellent) return 'bg-success';
  if (pct >= ATTENDANCE_THRESHOLDS.good) return 'bg-info';
  return 'bg-warning';
}

export function HorizontalBarChart({
  data,
  emptyTitle = 'No attendance data yet',
  emptyDescription = 'Batch-wise attendance bars will appear once attendance is recorded.',
}: {
  data: BatchAttendanceDatum[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-full flex-col justify-between">
        <EmptyState
          compact
          icon={BarChart3}
          title={emptyTitle}
          description={emptyDescription}
          className="py-8"
        />
        <div className="flex flex-wrap items-center gap-3.5 border-t border-divider pt-3 text-[11px] text-text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            ≥95%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-info" aria-hidden="true" />
            90–94%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
            &lt;90%
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-3">
        {data.map((item) => (
          <div key={item.batchId} className="grid grid-cols-[minmax(80px,110px)_1fr_44px] items-center gap-3">
            <span className="truncate text-[13px] text-text-secondary" title={item.batchName}>
              {item.batchName}
            </span>
            <ProgressBar
              value={item.percentage}
              colorClassName={getThresholdColor(item.percentage)}
              heightClassName="h-2"
              label={`${item.batchName} attendance ${item.percentage}%`}
            />
            <span className="text-right text-[13px] font-medium text-text-primary tabular-nums">
              {formatPercentage(item.percentage)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3.5 border-t border-divider pt-3 text-[11px] text-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
          ≥95%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-info" aria-hidden="true" />
          90–94%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
          &lt;90%
        </span>
      </div>
    </div>
  );
}

export function AttendanceDonutChart({
  data,
  centerLabel = 'present',
  emptyDescription = 'Attendance breakdown will appear once daily logs are submitted.',
}: {
  data: AttendanceMixDatum | null;
  centerLabel?: string;
  emptyDescription?: string;
}) {
  const hasData = Boolean(data && data.total > 0);

  if (!hasData || !data) {
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex h-[156px] w-[156px] items-center justify-center rounded-full border-[14px] border-divider">
          <div className="flex flex-col items-center text-center">
            <span className="text-xl font-semibold text-text-primary tabular-nums">—</span>
            <span className="text-[11px] text-text-muted">{centerLabel}</span>
          </div>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 border-t border-divider pt-3 text-center text-xs">
          <div>
            <span className="inline-flex items-center gap-1 text-text-muted">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              Present
            </span>
            <p className="mt-0.5 font-semibold text-text-primary tabular-nums">—</p>
          </div>
          <div>
            <span className="inline-flex items-center gap-1 text-text-muted">
              <span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" />
              Absent
            </span>
            <p className="mt-0.5 font-semibold text-text-primary tabular-nums">—</p>
          </div>
          <div>
            <span className="inline-flex items-center gap-1 text-text-muted">
              <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
              Late
            </span>
            <p className="mt-0.5 font-semibold text-text-primary tabular-nums">—</p>
          </div>
        </div>
        <p className="inline-flex items-center gap-1.5 text-center text-[11px] text-text-muted">
          <PieChartIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {emptyDescription}
        </p>
      </div>
    );
  }

  const presentPct = Math.round((data.present / data.total) * 100);
  const chartData = [
    { name: 'Present', value: data.present, color: '#16A673' },
    { name: 'Absent', value: data.absent, color: '#DC3545' },
    { name: 'Late', value: data.late, color: '#D97706' },
  ];

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
      <div className="relative h-[160px] w-[160px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius={52}
              outerRadius={70}
              paddingAngle={2}
              strokeWidth={0}
            >
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: 8,
                border: '1px solid #E8ECEF',
                fontSize: 12,
                boxShadow: '0 8px 24px -4px rgba(16,24,40,0.08)',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[22px] font-semibold leading-tight text-text-primary tabular-nums">
            {presentPct}%
          </span>
          <span className="text-[11px] text-text-muted">{centerLabel}</span>
        </div>
      </div>
      <div className="w-full space-y-2.5 sm:max-w-[140px]">
        {chartData.map((item) => (
          <div key={item.name} className="flex items-center justify-between text-[13px]">
            <span className="inline-flex items-center gap-2 text-text-secondary">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              {item.name}
            </span>
            <span className="font-semibold text-text-primary tabular-nums">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface LineChartDatum {
  label: string;
  value: number;
}

export function LineChartCard({
  data,
  valueLabel = 'Score',
  emptyTitle = 'No trend data yet',
  emptyDescription = 'Trend visualizations will populate once historical records are available.',
}: {
  data: LineChartDatum[];
  valueLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (data.length === 0) {
    return (
      <EmptyState
        compact
        icon={TrendingUp}
        title={emptyTitle}
        description={emptyDescription}
        className="py-10"
      />
    );
  }

  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F4" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: '#68737D' }}
            axisLine={{ stroke: '#E8ECEF' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: '#68737D' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 8,
              border: '1px solid #E8ECEF',
              fontSize: 12,
              boxShadow: '0 8px 24px -4px rgba(16,24,40,0.08)',
            }}
          />
          <Line
            type="monotone"
            dataKey="value"
            name={valueLabel}
            stroke="#176B57"
            strokeWidth={2}
            dot={{ r: 3.5, fill: '#176B57' }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
