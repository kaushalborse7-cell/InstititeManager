import * as React from 'react';
import { Award, CheckCircle2, Layers, Maximize2, Minimize2, Users, X } from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatCard } from '@/components/charts/StatCard';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Skeleton } from '@/components/feedback/Loading';
import { SideDrawer } from '@/components/modals/Overlays';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { formatPercentage } from '@/utils/formatters';
import {
  useBatchOverview,
  useBatchStudents,
  useBatchSubjects,
} from '../hooks/usePerformance';
import type { BatchStudentRankItem } from '../types/performance.types';

interface BatchInspectorDrawerProps {
  batchId: number | null;
  apiConfigured: boolean;
  onClose: () => void;
}

function fmtPct(val: number | null | undefined): string {
  return val === null || val === undefined ? '—' : formatPercentage(val);
}

export function BatchInspectorDrawer({
  batchId,
  apiConfigured,
  onClose,
}: BatchInspectorDrawerProps) {
  const [minimized, setMinimized] = React.useState(false);
  const [studentPage, setStudentPage] = React.useState(1);

  React.useEffect(() => {
    if (batchId !== null) {
      setMinimized(false);
      setStudentPage(1);
    }
  }, [batchId]);

  const enabled = apiConfigured && batchId !== null;
  const overviewQuery = useBatchOverview(batchId, enabled);
  const subjectsQuery = useBatchSubjects(batchId, enabled);
  const studentsQuery = useBatchStudents(batchId, enabled, { page: studentPage, limit: 10 });

  const overview = overviewQuery.data?.data;

  if (batchId === null) return null;

  if (minimized) {
    return (
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full border border-border bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-md">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-soft text-xs font-semibold text-purple">
          B{batchId}
        </div>
        <div className="pr-2">
          <p className="text-xs font-semibold text-text-primary">
            {overview?.batch.batchName ?? `Batch #${batchId}`}
          </p>
          <p className="text-[11px] text-text-muted tabular-nums">
            Exam {fmtPct(overview?.scores.weightedOverallPercent)} · Pass{' '}
            {fmtPct(overview?.scores.passPercent)}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setMinimized(false)}>
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          Expand
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const rankColumns: DataTableColumn<BatchStudentRankItem & { id: string }>[] = [
    {
      key: 'rank',
      header: 'Rank',
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {row.rank !== null ? `#${row.rank}` : '—'}
        </span>
      ),
    },
    {
      key: 'studentName',
      header: 'Student',
      render: (row) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{row.studentName}</p>
          <p className="text-xs text-text-muted">{row.admissionNumber}</p>
        </div>
      ),
    },
    {
      key: 'weightedPercent',
      header: 'Weighted %',
      align: 'right',
      render: (row) => <span className="font-semibold tabular-nums">{fmtPct(row.weightedPercent)}</span>,
    },
    {
      key: 'lectureAttendancePercent',
      header: 'Att. %',
      align: 'right',
      render: (row) => <span className="tabular-nums">{fmtPct(row.lectureAttendancePercent)}</span>,
    },
  ];

  const rankRows = (studentsQuery.data?.data ?? []).map((s) => ({
    ...s,
    id: String(s.enrollmentId),
  }));
  const rankMeta = studentsQuery.data?.meta;

  return (
    <SideDrawer
      open={batchId !== null && !minimized}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={overview?.batch.batchName ?? `Batch #${batchId}`}
      description={
        overview
          ? `${overview.batch.courseName} · ${overview.batch.academicYearName}`
          : 'Loading batch analytics...'
      }
      size="batch-summary"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={() => setMinimized(true)}>
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Minimize
          </Button>
          <Button variant="default" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {overviewQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : !overview ? (
        <InlineAlert variant="warning" title="No batch performance data">
          Unable to load analytics for this batch.
        </InlineAlert>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              label="Batch Exam Avg"
              value={fmtPct(overview.scores.weightedOverallPercent)}
              context={`Mean ${fmtPct(overview.scores.arithmeticMeanPercent)}`}
              icon={Award}
              tone="blue"
            />
            <StatCard
              label="Attendance"
              value={fmtPct(overview.attendance.lecture.attendancePercent)}
              context="Lecture sessions"
              icon={CheckCircle2}
              tone="green"
            />
            <StatCard
              label="Pass Rate"
              value={fmtPct(overview.scores.passPercent)}
              context={`${overview.scores.scoredCount} scored`}
              icon={Layers}
              tone="purple"
            />
            <StatCard
              label="Students"
              value={overview.studentCounts.eligible}
              context={`${overview.studentCounts.withResults} with results`}
              icon={Users}
              tone="cyan"
            />
          </div>

          <Tabs defaultValue="leaderboard" className="w-full">
            <TabsList variant="underline">
              <TabsTrigger value="leaderboard">Competition Leaderboard</TabsTrigger>
              <TabsTrigger value="subjects">Subject Breakdown</TabsTrigger>
            </TabsList>

            <TabsContent value="leaderboard" className="mt-4">
              <DataTable
                columns={rankColumns}
                data={rankRows}
                isLoading={studentsQuery.isLoading}
                emptyTitle="No ranked students yet"
                emptyDescription="Student rankings appear once exam marks are published."
                pagination={
                  rankMeta
                    ? {
                        page: rankMeta.page ?? studentPage,
                        totalPages: rankMeta.totalPages ?? 1,
                        totalItems: rankMeta.total ?? rankRows.length,
                        pageSize: rankMeta.limit ?? 10,
                        onPageChange: setStudentPage,
                      }
                    : undefined
                }
              />
            </TabsContent>

            <TabsContent value="subjects" className="mt-4 space-y-2.5">
              {(subjectsQuery.data?.data.subjects ?? []).map((sub) => (
                <Card key={sub.subjectId} className="p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-primary">
                      {sub.subjectName} ({sub.subjectCode})
                    </span>
                    <span className="tabular-nums text-text-secondary">
                      {fmtPct(sub.weightedPercent)} · Pass {sub.passCount}/{sub.passCount + sub.failCount}
                    </span>
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={sub.weightedPercent ?? 0} heightClassName="h-2" />
                  </div>
                </Card>
              ))}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </SideDrawer>
  );
}
