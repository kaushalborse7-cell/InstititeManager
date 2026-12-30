import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Button } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { APP_CONFIG } from '@/config/app';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';
import { ExamsList } from './exams/ExamsList';
import { GradingRules } from './grading-rules/GradingRules';
import { MarksEntry } from './marks-entry/MarksEntry';
import { QuestionPapers } from './question-papers/QuestionPapers';
import { Results } from './results/Results';
import styles from './ExaminationsPage.module.css';

type ExamTab = 'exams' | 'papers' | 'marks' | 'results' | 'grading';

const VALID_TABS: readonly ExamTab[] = ['exams', 'papers', 'marks', 'results', 'grading'];

function labelToTab(label?: string): ExamTab {
  const lower = (label ?? '').toLowerCase();
  if (lower.includes('paper') || lower.includes('question')) return 'papers';
  if (lower.includes('mark')) return 'marks';
  if (lower.includes('result') || lower.includes('report')) return 'results';
  if (lower.includes('grad')) return 'grading';
  return 'exams';
}

export function ExaminationsPage({
  title = 'Examination Management',
  defaultTabLabel,
}: {
  title?: string;
  defaultTabLabel?: string;
}) {
  useDocumentTitle(title);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: ExamTab =
    rawTab && (VALID_TABS as readonly string[]).includes(rawTab)
      ? (rawTab as ExamTab)
      : labelToTab(defaultTabLabel);

  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'STUDENT';
  const isAdmin = role === 'ADMIN';
  const canWrite = role === 'ADMIN' || role === 'TEACHER';
  const apiConfigured = APP_CONFIG.isApiConfigured;

  const [createExamOpen, setCreateExamOpen] = React.useState(false);
  const [selectedResultsExamId, setSelectedResultsExamId] = React.useState<number | null>(null);

  const handleTabChange = (nextTab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const handleOpenResults = (examId: number) => {
    setSelectedResultsExamId(examId);
    handleTabChange('results');
  };

  return (
    <PageContainer>
      <div>
        <p className={styles.moduleTag}>Module 09 — Examinations</p>
        <PageHeader
          title={title}
          description="Schedule examinations, manage question papers and candidates, enter marks, publish results, and configure grading rules."
          actions={
            isAdmin && activeTab === 'exams' ? (
              <Button disabled={!apiConfigured} onClick={() => setCreateExamOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Examination
              </Button>
            ) : undefined
          }
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL</code> in your frontend environment to connect to the live
          Examination Management backend.
        </InlineAlert>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className={styles.tabBar}>
          <TabsList variant="underline">
            <TabsTrigger value="exams">Examinations</TabsTrigger>
            <TabsTrigger value="papers">Question Papers</TabsTrigger>
            {canWrite && <TabsTrigger value="marks">Marks Entry</TabsTrigger>}
            <TabsTrigger value="results">Results</TabsTrigger>
            <TabsTrigger value="grading">Grading Rules</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="exams">
          <ExamsList
            isAdmin={isAdmin}
            canManage={canWrite}
            apiConfigured={apiConfigured}
            createOpen={createExamOpen}
            onCreateOpenChange={setCreateExamOpen}
            onOpenResults={handleOpenResults}
          />
        </TabsContent>

        <TabsContent value="papers">
          <QuestionPapers canWrite={canWrite} apiConfigured={apiConfigured} />
        </TabsContent>

        {canWrite && (
          <TabsContent value="marks">
            <MarksEntry canWrite={canWrite} apiConfigured={apiConfigured} />
          </TabsContent>
        )}

        <TabsContent value="results">
          <Results
            canWrite={canWrite}
            apiConfigured={apiConfigured}
            initialExamId={selectedResultsExamId}
          />
        </TabsContent>

        <TabsContent value="grading">
          <GradingRules isAdmin={isAdmin} apiConfigured={apiConfigured} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
