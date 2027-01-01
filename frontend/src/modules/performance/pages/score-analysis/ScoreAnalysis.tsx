import { BarChart3 } from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatCard } from '@/components/charts/StatCard';
import { InlineAlert } from '@/components/feedback/Alerts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Card } from '@/components/ui/Card';
import { formatPercentage } from '@/utils/formatters';
import { useBatchScoreAnalysis, useStudentScoreAnalysis } from '../../hooks/usePerformance';

interface ScoreAnalysisProps {
  apiConfigured: boolean;
  isStudent: boolean;
  studentId: number | null;
  batchId: number | null;
}

function fmtPct(val: number | null | undefined): string {
  return val === null || val === undefined ? '—' : formatPercentage(val);
}

export function ScoreAnalysis({
  apiConfigured,
  isStudent,
  studentId,
  batchId,
}: ScoreAnalysisProps) {
  const useStudentScope = isStudent || studentId !== null;
  const studentScore = useStudentScoreAnalysis(studentId, apiConfigured && useStudentScope);
  const batchScore = useBatchScoreAnalysis(batchId, apiConfigured && !useStudentScope && batchId !== null);

  const data = useStudentScope ? studentScore.data?.data : batchScore.data?.data;

  if (!useStudentScope && batchId === null) {
    return (
      <Card className="p-6">
        <EmptyState
          compact
          icon={BarChart3}
          title="Select a student or batch first"
          description="Choose a student in Student Analysis or a batch in Batch Analysis to view score distributions."
        />
      </Card>
    );
  }

  if (!data) {
    return (
      <Card className="p-6">
        <EmptyState
          compact
          icon={BarChart3}
          title="No score analysis available"
          description="Score distributions will populate once published exam results are available."
        />
      </Card>
    );
  }

  const buckets = data.scoreRangeDistribution ?? [];
  const maxBucket = Math.max(1, ...buckets.map((d) => d.count));

  return (
    <div className="space-y-5">
      {!data.gradingConfig.isConsistent && (
        <InlineAlert variant="warning" title="Grading configuration warning">
          {data.gradingConfig.warnings.join(' ')}
        </InlineAlert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Weighted %" value={fmtPct(data.weightedOverallPercent)} icon={BarChart3} tone="blue" />
        <StatCard label="Arithmetic Mean" value={fmtPct(data.arithmeticMeanPercent)} icon={BarChart3} tone="purple" />
        <StatCard label="Median %" value={fmtPct(data.medianPercent)} icon={BarChart3} tone="cyan" />
        <StatCard
          label="Range (Low – High)"
          value={`${fmtPct(data.lowestPercent)} – ${fmtPct(data.highestPercent)}`}
          icon={BarChart3}
          tone="green"
        />
      </div>

      <Card className="p-5">
        <h4 className="text-sm font-semibold text-text-primary">Score Distribution</h4>
        <p className="mt-0.5 text-xs text-text-muted">
          Total scored: {data.scoredCount} · Pass: {data.passCount} · Fail: {data.failCount} · Absent:{' '}
          {data.absentCount}
        </p>
        <div className="mt-4 space-y-3">
          {buckets.map((bucket) => (
            <div key={bucket.label} className="grid grid-cols-[110px_1fr_48px] items-center gap-3 text-xs">
              <span className="font-medium text-text-secondary">{bucket.label}</span>
              <ProgressBar
                value={Math.round((bucket.count / maxBucket) * 100)}
                heightClassName="h-2.5"
              />
              <span className="text-right font-semibold tabular-nums text-text-primary">
                {bucket.count}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
