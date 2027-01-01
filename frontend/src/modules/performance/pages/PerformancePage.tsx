import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, CheckCircle2, Layers, Users } from 'lucide-react';
import { StatCard } from '@/components/charts/StatCard';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { APP_CONFIG } from '@/config/app';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';
import { formatPercentage } from '@/utils/formatters';
import {
  useMyPerformance,
  usePerformanceBatches,
  usePerformanceStudents,
} from '../hooks/usePerformance';
import { AttendanceTrends } from './attendance-trends/AttendanceTrends';
import { BatchAnalysis } from './batch-analysis/BatchAnalysis';
import { ScoreAnalysis } from './score-analysis/ScoreAnalysis';
import { StudentAnalysis } from './student-analysis/StudentAnalysis';
import styles from './PerformancePage.module.css';

type PerformanceTab = 'student' | 'batch' | 'score' | 'trends';

const VALID_TABS: readonly PerformanceTab[] = ['student', 'batch', 'score', 'trends'];

function parseTab(raw: string | null, isStudent: boolean): PerformanceTab {
  if (raw && (VALID_TABS as readonly string[]).includes(raw)) {
    if (isStudent && raw === 'batch') return 'student';
    return raw as PerformanceTab;
  }
  return 'student';
}

export function PerformancePage({ title = 'Performance Analysis' }: { title?: string }) {
  useDocumentTitle(title);

  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'STUDENT';
  const isStudent = role === 'STUDENT';
  const canViewBatches = role === 'ADMIN' || role === 'TEACHER';
  const apiConfigured = APP_CONFIG.isApiConfigured;

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'), isStudent);

  const [selectedStudentId, setSelectedStudentId] = React.useState<number | null>(null);
  const [selectedBatchId, setSelectedBatchId] = React.useState<number | null>(null);

  const myPerf = useMyPerformance(apiConfigured && isStudent);
  const studentsSummary = usePerformanceStudents(apiConfigured && canViewBatches, { limit: 100 });
  const batchesSummary = usePerformanceBatches(apiConfigured && canViewBatches, { limit: 50 });

  const effectiveStudentId = isStudent
    ? (myPerf.data?.data.student?.studentId ?? null)
    : selectedStudentId;

  const batchList = batchesSummary.data?.data ?? [];
  const scoredBatches = batchList.filter((b) => b.batchWeightedPercent !== null);
  const avgExam =
    scoredBatches.length > 0
      ? scoredBatches.reduce((sum, b) => sum + (b.batchWeightedPercent ?? 0), 0) /
        scoredBatches.length
      : null;
  const attBatches = batchList.filter((b) => b.lectureAttendancePercent !== null);
  const avgAtt =
    attBatches.length > 0
      ? attBatches.reduce((sum, b) => sum + (b.lectureAttendancePercent ?? 0), 0) /
        attBatches.length
      : null;

  const handleTabChange = (nextTab: string) => {
    const parsed = parseTab(nextTab, isStudent);
    const next = new URLSearchParams(searchParams);
    next.set('tab', parsed);
    setSearchParams(next, { replace: true });
  };

  return (
    <PageContainer>
      <div>
        <div className={styles.metaRow}>
          <p className={styles.moduleTag}>Module 10 — Performance</p>
        </div>
        <PageHeader
          title={title}
          description="Executive analytics for student progress, cohort rankings, subject mastery, and attendance trends."
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL</code> (for example, <code>http://127.0.0.1:8787</code>) in
          your frontend environment to connect to the live Performance Analysis backend.
        </InlineAlert>
      )}

      {canViewBatches && apiConfigured && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Tracked Students"
            value={studentsSummary.data?.meta.total ?? '—'}
            context="Active enrollments"
            icon={Users}
            tone="blue"
          />
          <StatCard
            label="Active Cohorts"
            value={batchesSummary.data?.meta.total ?? batchList.length}
            context="Authorized batches"
            icon={Layers}
            tone="purple"
          />
          <StatCard
            label="Cohort Exam Avg"
            value={avgExam !== null ? formatPercentage(avgExam) : '—'}
            context="Published results"
            icon={Award}
            tone="cyan"
          />
          <StatCard
            label="Cohort Attendance"
            value={avgAtt !== null ? formatPercentage(avgAtt) : '—'}
            context="Lecture sessions"
            icon={CheckCircle2}
            tone="green"
          />
        </div>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className={styles.tabBar}>
          <TabsList variant="underline">
            <TabsTrigger value="student">Student Analysis</TabsTrigger>
            {canViewBatches && <TabsTrigger value="batch">Batch Analysis</TabsTrigger>}
            <TabsTrigger value="score">Score Analysis</TabsTrigger>
            <TabsTrigger value="trends">Attendance Trends</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="student">
          <StudentAnalysis
            isStudent={isStudent}
            apiConfigured={apiConfigured}
            selectedStudentId={selectedStudentId}
            onSelectStudentId={setSelectedStudentId}
          />
        </TabsContent>

        {canViewBatches && (
          <TabsContent value="batch">
            <BatchAnalysis
              apiConfigured={apiConfigured}
              selectedBatchId={selectedBatchId}
              onSelectBatchId={setSelectedBatchId}
            />
          </TabsContent>
        )}

        <TabsContent value="score">
          <ScoreAnalysis
            apiConfigured={apiConfigured}
            isStudent={isStudent}
            studentId={effectiveStudentId}
            batchId={selectedBatchId}
          />
        </TabsContent>

        <TabsContent value="trends">
          <AttendanceTrends
            apiConfigured={apiConfigured}
            isStudent={isStudent}
            studentId={effectiveStudentId}
            batchId={selectedBatchId}
          />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
