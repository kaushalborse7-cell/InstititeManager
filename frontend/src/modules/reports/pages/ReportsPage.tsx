import { useSearchParams } from 'react-router-dom';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { APP_CONFIG } from '@/config/app';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';
import { AcademicReports } from './academic-reports/AcademicReports';
import { AttendanceReports } from './attendance-reports/AttendanceReports';
import { DirectoryReports } from './directory-reports/DirectoryReports';
import { FeeReports } from './fee-reports/FeeReports';
import { SavedAndExports } from './saved-exports/SavedAndExports';
import styles from './ReportsPage.module.css';

type ReportsTab = 'fees' | 'attendance' | 'academic' | 'students' | 'teachers' | 'exports';

const VALID_TABS: readonly ReportsTab[] = [
  'fees',
  'attendance',
  'academic',
  'students',
  'teachers',
  'exports',
];

function parseTab(raw: string | null, isAdmin: boolean): ReportsTab {
  if (raw && (VALID_TABS as readonly string[]).includes(raw)) {
    if (!isAdmin && raw === 'fees') return 'attendance';
    return raw as ReportsTab;
  }
  return isAdmin ? 'fees' : 'attendance';
}

export function ReportsPage({ title = 'Reports & Analytics' }: { title?: string }) {
  useDocumentTitle(title);

  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'STUDENT';
  const isAdmin = role === 'ADMIN';
  const isStudent = role === 'STUDENT';
  const apiConfigured = APP_CONFIG.isApiConfigured;

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'), isAdmin);

  const handleTabChange = (nextTab: string) => {
    const parsed = parseTab(nextTab, isAdmin);
    const next = new URLSearchParams(searchParams);
    next.set('tab', parsed);
    setSearchParams(next, { replace: true });
  };

  return (
    <PageContainer>
      <div>
        <div className={styles.metaRow}>
          <p className={styles.moduleTag}>Module 12 — Reports &amp; Analytics</p>
        </div>
        <PageHeader
          title={title}
          description="Generate operational, financial, attendance, and academic reports with instant PDF and Excel exports."
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL</code> (for example, <code>http://127.0.0.1:8787</code>) in
          your frontend environment to connect to the live Reports &amp; Analytics backend.
        </InlineAlert>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className={styles.tabBar}>
          <TabsList variant="underline">
            {isAdmin && <TabsTrigger value="fees">Fee Reports</TabsTrigger>}
            <TabsTrigger value="attendance">Attendance Reports</TabsTrigger>
            <TabsTrigger value="academic">Academic Reports</TabsTrigger>
            <TabsTrigger value="students">
              {isStudent ? 'My Report' : 'Student & Batch Reports'}
            </TabsTrigger>
            {!isStudent && <TabsTrigger value="teachers">Teacher Reports</TabsTrigger>}
            <TabsTrigger value="exports">Saved &amp; Exports</TabsTrigger>
          </TabsList>
        </div>

        {isAdmin && (
          <TabsContent value="fees">
            <FeeReports apiConfigured={apiConfigured} />
          </TabsContent>
        )}

        <TabsContent value="attendance">
          <AttendanceReports apiConfigured={apiConfigured} />
        </TabsContent>

        <TabsContent value="academic">
          <AcademicReports apiConfigured={apiConfigured} />
        </TabsContent>

        <TabsContent value="students">
          <DirectoryReports
            apiConfigured={apiConfigured}
            isAdmin={isAdmin}
            isStudent={isStudent}
            mode="students"
          />
        </TabsContent>

        {!isStudent && (
          <TabsContent value="teachers">
            <DirectoryReports
              apiConfigured={apiConfigured}
              isAdmin={isAdmin}
              isStudent={isStudent}
              mode="teachers"
            />
          </TabsContent>
        )}

        <TabsContent value="exports">
          <SavedAndExports
            apiConfigured={apiConfigured}
            isAdmin={isAdmin}
            isStudent={isStudent}
          />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
