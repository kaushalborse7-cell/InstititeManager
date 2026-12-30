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
import { Doubts } from './doubts/Doubts';
import { Homework } from './homework/Homework';
import { StudyMaterials } from './study-materials/StudyMaterials';
import { StudentLearningFeed } from './submissions/StudentLearningFeed';
import { Syllabus } from './syllabus/Syllabus';
import styles from './LearningPage.module.css';

type LearningTab = 'materials' | 'homework' | 'submissions' | 'doubts' | 'syllabus';

const VALID_TABS: readonly LearningTab[] = [
  'materials',
  'homework',
  'submissions',
  'doubts',
  'syllabus',
];

function labelToTab(label?: string): LearningTab {
  const lower = (label ?? '').toLowerCase();
  if (lower.includes('homework')) return 'homework';
  if (lower.includes('submission')) return 'submissions';
  if (lower.includes('doubt')) return 'doubts';
  if (lower.includes('syllabus')) return 'syllabus';
  return 'materials';
}

export function LearningPage({
  title = 'Learning Management',
  defaultTabLabel,
}: {
  title?: string;
  defaultTabLabel?: string;
}) {
  useDocumentTitle(title);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: LearningTab =
    rawTab && (VALID_TABS as readonly string[]).includes(rawTab)
      ? (rawTab as LearningTab)
      : labelToTab(defaultTabLabel);

  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'STUDENT';
  const isStudent = role === 'STUDENT';
  const canWrite = role === 'ADMIN' || role === 'TEACHER';
  const apiConfigured = APP_CONFIG.isApiConfigured;

  const [materialCreateOpen, setMaterialCreateOpen] = React.useState(false);
  const [assignmentCreateOpen, setAssignmentCreateOpen] = React.useState(false);

  const handleTabChange = (nextTab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  return (
    <PageContainer>
      <div>
        <p className={styles.moduleTag}>Module 08 — Learning</p>
        <PageHeader
          title={title}
          description="Share study materials, manage homework and submissions, answer doubts, and track syllabus progress."
          actions={
            canWrite ? (
              activeTab === 'homework' ? (
                <Button disabled={!apiConfigured} onClick={() => setAssignmentCreateOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Assignment
                </Button>
              ) : activeTab === 'materials' ? (
                <Button disabled={!apiConfigured} onClick={() => setMaterialCreateOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Share Material
                </Button>
              ) : undefined
            ) : undefined
          }
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL</code> in your frontend environment to connect to the live
          Learning Management backend.
        </InlineAlert>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className={styles.tabBar}>
          <TabsList variant="underline">
            <TabsTrigger value="materials">Study Materials</TabsTrigger>
            <TabsTrigger value="homework">Homework</TabsTrigger>
            <TabsTrigger value="submissions">Submissions</TabsTrigger>
            <TabsTrigger value="doubts">Doubts</TabsTrigger>
            <TabsTrigger value="syllabus">Syllabus</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="materials">
          <StudyMaterials
            canWrite={canWrite}
            apiConfigured={apiConfigured}
            createOpen={materialCreateOpen}
            onCreateOpenChange={setMaterialCreateOpen}
          />
        </TabsContent>

        <TabsContent value="homework">
          <Homework
            canWrite={canWrite}
            isStudent={isStudent}
            apiConfigured={apiConfigured}
            createOpen={assignmentCreateOpen}
            onCreateOpenChange={setAssignmentCreateOpen}
          />
        </TabsContent>

        <TabsContent value="submissions">
          <StudentLearningFeed isStudent={isStudent} apiConfigured={apiConfigured} />
        </TabsContent>

        <TabsContent value="doubts">
          <Doubts isStudent={isStudent} apiConfigured={apiConfigured} />
        </TabsContent>

        <TabsContent value="syllabus">
          <Syllabus canWrite={canWrite} apiConfigured={apiConfigured} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
