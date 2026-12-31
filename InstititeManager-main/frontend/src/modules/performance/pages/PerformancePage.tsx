import { ChartCard } from '@/components/charts/ChartCard';
import { LineChartCard } from '@/components/charts/DashboardCharts';
import { ModulePageShell } from '@/components/common/ModulePageShell';

const perfCols = [
  { key: 'name', header: 'Name' },
  { key: 'batch', header: 'Batch' },
  { key: 'avgScore', header: 'Avg Score', align: 'right' as const },
  { key: 'attendance', header: 'Attendance', align: 'right' as const },
  { key: 'trend', header: 'Trend' },
];

export function PerformancePage({ title = 'Performance Analysis' }: { title?: string }) {
  return (
    <ModulePageShell
      moduleCode="Module 10 — Performance"
      title={title}
      description="Analyze student progress, batch comparisons, subject scores, and attendance trends."
      primaryActionLabel="View Analysis"
      searchPlaceholder="Search student, batch, or subject..."
      tabs={[
        {
          id: 'student',
          label: 'Student Analysis',
          columns: perfCols,
          emptyTitle: 'No student analysis available',
          emptyDescription: 'Individual progress insights will appear once exams and attendance are recorded.',
        },
        {
          id: 'batch',
          label: 'Batch Analysis',
          columns: perfCols,
          emptyTitle: 'No batch performance data',
          emptyDescription: 'Batch-wise averages and comparisons will appear here.',
        },
        {
          id: 'subject',
          label: 'Subject Analysis',
          columns: perfCols,
          emptyTitle: 'No subject analysis data',
          emptyDescription: 'Subject-level score distributions will appear here.',
        },
        {
          id: 'trends',
          label: 'Attendance Trends',
          columns: perfCols,
          emptyTitle: '',
          emptyDescription: '',
          customContent: (
            <ChartCard
              title="Attendance Trends"
              description="Time-series trend container ready for live API data"
            >
              <LineChartCard data={[]} />
            </ChartCard>
          ),
        },
      ]}
    />
  );
}
