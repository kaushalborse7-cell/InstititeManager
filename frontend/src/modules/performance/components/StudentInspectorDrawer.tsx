import * as React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Maximize2,
  Minimize2,
  Minus,
  X,
} from 'lucide-react';
import { ChartCard } from '@/components/charts/ChartCard';
import { LineChartCard } from '@/components/charts/DashboardCharts';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatCard } from '@/components/charts/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Skeleton } from '@/components/feedback/Loading';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { formatPercentage } from '@/utils/formatters';
import {
  useStudentAttendanceTrends,
  useStudentComparisons,
  useStudentOverview,
  useStudentScoreAnalysis,
  useStudentSubjects,
} from '../hooks/usePerformance';

interface StudentInspectorDrawerProps {
  studentId: number | null;
  apiConfigured: boolean;
  onClose: () => void;
}

function fmtPct(val: number | null | undefined): string {
  return val === null || val === undefined ? '—' : formatPercentage(val);
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function StudentInspectorDrawer({
  studentId,
  apiConfigured,
  onClose,
}: StudentInspectorDrawerProps) {
  const [minimized, setMinimized] = React.useState(false);

  React.useEffect(() => {
    if (studentId !== null) {
      setMinimized(false);
    }
  }, [studentId]);

  const enabled = apiConfigured && studentId !== null;
  const overviewQuery = useStudentOverview(studentId, enabled);
  const subjectsQuery = useStudentSubjects(studentId, enabled);
  const comparisonsQuery = useStudentComparisons(studentId, enabled);
  const scoreQuery = useStudentScoreAnalysis(studentId, enabled);
  const trendsQuery = useStudentAttendanceTrends(studentId, enabled, {
    period: 'monthly',
    attendanceMode: 'separate',
  });

  const overview = overviewQuery.data?.data;
  const subjectsData = subjectsQuery.data?.data;
  const comparisons = comparisonsQuery.data?.data.comparisons ?? [];
  const scoreData = scoreQuery.data?.data;
  const lectureTrend = (trendsQuery.data?.data.lecture?.trends ?? [])
    .filter((pt) => pt.attendancePercent !== null)
    .map((pt) => ({ label: pt.periodKey, value: pt.attendancePercent ?? 0 }));

  if (studentId === null) return null;

  if (minimized) {
    return (
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full border border-border bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-md">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-info-soft text-xs font-semibold text-info">
          {overview?.student ? getInitials(overview.student.studentName) : 'ST'}
        </div>
        <div className="pr-2">
          <p className="text-xs font-semibold text-text-primary">
            {overview?.student?.studentName ?? `Student #${studentId}`}
          </p>
          <p className="text-[11px] text-text-muted tabular-nums">
            Exam {fmtPct(overview?.examinations.overallWeightedPercent)} · Att{' '}
            {fmtPct(overview?.attendance.lecture.attendancePercent)}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMinimized(false)}
          aria-label="Restore student sidebar"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          Expand
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label="Close student sidebar"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const studentName = overview?.student?.studentName ?? `Student #${studentId}`;
  const subtitle = overview?.student
    ? `${overview.student.admissionNumber} · ${overview.student.batchName} (${overview.student.academicYearName})`
    : 'Loading student performance profile...';

  return (
    <SideDrawer
      open={studentId !== null && !minimized}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={studentName}
      description={subtitle}
      size="summary"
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
      ) : !overview || !overview.student ? (
        <InlineAlert variant="warning" title="No student performance data">
          Unable to load performance details for this student.
        </InlineAlert>
      ) : (
        <div className="space-y-5">
          {overview.gradingConfig && !overview.gradingConfig.isConsistent && (
            <InlineAlert variant="warning" title="Grading configuration warning">
              {overview.gradingConfig.warnings.join(' ')}
            </InlineAlert>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              label="Weighted Exam"
              value={fmtPct(overview.examinations.overallWeightedPercent)}
              context={`Mean ${fmtPct(overview.examinations.overallArithmeticMeanPercent)}`}
              icon={Award}
              tone="blue"
            />
            <StatCard
              label="Lecture Att."
              value={fmtPct(overview.attendance.lecture.attendancePercent)}
              context={`${overview.attendance.lecture.attended}/${overview.attendance.lecture.eligibleSessions} sess.`}
              icon={CheckCircle2}
              tone="green"
            />
            <StatCard
              label="Homework"
              value={fmtPct(overview.homework.completionPercent)}
              context={`${overview.homework.submitted}/${overview.homework.assigned} done`}
              icon={ClipboardCheck}
              tone="purple"
            />
            <StatCard
              label="Active Goals"
              value={overview.activeGoals.length}
              context={`${overview.examinations.attempted} exams`}
              icon={BookOpen}
              tone="cyan"
            />
          </div>

          <Tabs defaultValue="subjects" className="w-full">
            <TabsList variant="underline">
              <TabsTrigger value="subjects">Subject Mastery</TabsTrigger>
              <TabsTrigger value="comparisons">Exam Progression</TabsTrigger>
              <TabsTrigger value="trends">Distribution &amp; Trends</TabsTrigger>
            </TabsList>

            <TabsContent value="subjects" className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {subjectsData?.strongestSubject && (
                  <StatusBadge
                    label={`Strongest: ${subjectsData.strongestSubject.subjectName} (${fmtPct(subjectsData.strongestSubject.weightedPercent)})`}
                    tone="success"
                  />
                )}
                {subjectsData?.weakestSubject && (
                  <StatusBadge
                    label={`Needs Focus: ${subjectsData.weakestSubject.subjectName} (${fmtPct(subjectsData.weakestSubject.weightedPercent)})`}
                    tone="warning"
                  />
                )}
              </div>

              {(subjectsData?.subjects ?? overview.subjects).length === 0 ? (
                <Card className="p-5 text-center text-xs text-text-muted">
                  No published subject results available yet.
                </Card>
              ) : (
                <div className="space-y-2.5">
                  {(subjectsData?.subjects ?? overview.subjects).map((sub) => (
                    <Card key={sub.subjectId} className="p-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-semibold text-text-primary">
                            {sub.subjectName}
                          </span>
                          <span className="ml-1.5 text-text-muted">({sub.subjectCode})</span>
                        </div>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span className="font-semibold text-text-primary">
                            {fmtPct(sub.weightedPercent)}
                          </span>
                          <span className="text-text-muted">
                            · Att {fmtPct(sub.lectureAttendance?.attendancePercent)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2">
                        <ProgressBar value={sub.weightedPercent ?? 0} heightClassName="h-2" />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-text-muted">
                        <span>
                          Marks: {sub.marksObtained}/{sub.maxEligibleMarks}
                        </span>
                        <span>
                          Pass {sub.passCount} · Fail {sub.failCount}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="comparisons" className="mt-4 space-y-2.5">
              {comparisons.length === 0 ? (
                <Card className="p-5 text-center text-xs text-text-muted">
                  No published exam comparisons available yet.
                </Card>
              ) : (
                comparisons.map((cmp, idx) => {
                  const delta = cmp.percentagePointChange;
                  const DeltaIcon =
                    delta !== null && delta > 0
                      ? ArrowUpRight
                      : delta !== null && delta < 0
                        ? ArrowDownRight
                        : Minus;
                  return (
                    <Card
                      key={cmp.currentExam?.examId ?? idx}
                      className="flex items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <p className="text-[13px] font-semibold text-text-primary">
                          {cmp.currentExam?.title ?? 'Exam'}
                        </p>
                        <p className="text-xs text-text-muted">
                          {cmp.currentExam?.date ?? ''}
                          {cmp.previousExam ? ` · Compared to ${cmp.previousExam.title}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums text-text-primary">
                          {fmtPct(cmp.currentExam?.percentage)}
                        </p>
                        <span className="inline-flex items-center gap-0.5 text-xs text-text-secondary tabular-nums">
                          <DeltaIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {delta !== null ? `${delta >= 0 ? '+' : ''}${delta} pp` : cmp.direction}
                        </span>
                      </div>
                    </Card>
                  );
                })
              )}
            </TabsContent>

            <TabsContent value="trends" className="mt-4 space-y-4">
              {scoreData && (
                <Card className="p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Score Range Distribution
                  </h4>
                  <div className="mt-3 space-y-2.5">
                    {scoreData.scoreRangeDistribution.map((b) => {
                      const maxC = Math.max(
                        1,
                        ...scoreData.scoreRangeDistribution.map((x) => x.count),
                      );
                      return (
                        <div
                          key={b.label}
                          className="grid grid-cols-[100px_1fr_32px] items-center gap-2 text-xs"
                        >
                          <span className="text-text-secondary">{b.label}</span>
                          <ProgressBar
                            value={Math.round((b.count / maxC) * 100)}
                            heightClassName="h-2"
                          />
                          <span className="text-right font-semibold tabular-nums">{b.count}</span>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}

              <ChartCard
                title="Monthly Lecture Attendance"
                description="Attendance percentage across submitted lecture sessions"
              >
                <LineChartCard data={lectureTrend} valueLabel="Lecture %" />
              </ChartCard>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </SideDrawer>
  );
}
