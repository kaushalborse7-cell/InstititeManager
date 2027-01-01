import * as React from 'react';
import { TrendingUp } from 'lucide-react';
import { ChartCard } from '@/components/charts/ChartCard';
import { LineChartCard } from '@/components/charts/DashboardCharts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Card } from '@/components/ui/Card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { useBatchAttendanceTrends, useStudentAttendanceTrends } from '../../hooks/usePerformance';
import type { AttendanceMode, AttendanceTrendPeriod } from '../../types/performance.types';

interface AttendanceTrendsProps {
  apiConfigured: boolean;
  isStudent: boolean;
  studentId: number | null;
  batchId: number | null;
}

export function AttendanceTrends({
  apiConfigured,
  isStudent,
  studentId,
  batchId,
}: AttendanceTrendsProps) {
  const [period, setPeriod] = React.useState<AttendanceTrendPeriod>('monthly');
  const [mode, setMode] = React.useState<AttendanceMode>('separate');

  const useStudentScope = isStudent || studentId !== null;
  const studentTrends = useStudentAttendanceTrends(
    studentId,
    apiConfigured && useStudentScope,
    { period, attendanceMode: mode },
  );
  const batchTrends = useBatchAttendanceTrends(
    batchId,
    apiConfigured && !useStudentScope && batchId !== null,
    { period, attendanceMode: mode },
  );

  const data = useStudentScope ? studentTrends.data?.data : batchTrends.data?.data;

  if (!useStudentScope && batchId === null) {
    return (
      <Card className="p-6">
        <EmptyState
          compact
          icon={TrendingUp}
          title="Select a student or batch first"
          description="Choose a student in Student Analysis or a batch in Batch Analysis to view attendance trends."
        />
      </Card>
    );
  }

  const lectureData = (data?.lecture?.trends ?? [])
    .filter((pt) => pt.attendancePercent !== null)
    .map((pt) => ({ label: pt.periodKey, value: pt.attendancePercent ?? 0 }));

  const dailyData = (data?.daily?.trends ?? [])
    .filter((pt) => pt.attendancePercent !== null)
    .map((pt) => ({ label: pt.periodKey, value: pt.attendancePercent ?? 0 }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-40">
          <Select value={period} onValueChange={(v) => setPeriod(v as AttendanceTrendPeriod)}>
            <SelectTrigger>
              <SelectValue placeholder="Period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-48">
          <Select value={mode} onValueChange={(v) => setMode(v as AttendanceMode)}>
            <SelectTrigger>
              <SelectValue placeholder="Attendance Mode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="separate">Lecture &amp; Daily Separate</SelectItem>
              <SelectItem value="lecture">Lecture Only</SelectItem>
              <SelectItem value="daily">Daily Register Only</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {mode !== 'daily' && (
          <ChartCard
            title="Lecture Attendance Trend"
            description="Percentage of attended lecture sessions (late counted as attended)"
          >
            <LineChartCard data={lectureData} valueLabel="Lecture %" />
          </ChartCard>
        )}
        {mode !== 'lecture' && (
          <ChartCard
            title="Daily Register Trend"
            description="Standalone daily register sessions (kept separate from lecture denominator)"
          >
            <LineChartCard data={dailyData} valueLabel="Daily %" />
          </ChartCard>
        )}
      </div>
    </div>
  );
}
