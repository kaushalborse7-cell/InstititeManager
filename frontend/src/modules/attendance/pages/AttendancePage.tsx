import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Button } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { APP_CONFIG } from '@/config/app';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';
import { useAttendanceHealth } from '../hooks/useAttendance';
import { AbsenceAlerts } from './absence-alerts/AbsenceAlerts';
import { AttendanceRegister } from './attendance-register/AttendanceRegister';
import { AttendanceRules } from './attendance-rules/AttendanceRules';
import { DailyAttendance } from './daily-attendance/DailyAttendance';
import { LateEntry } from './late-entry/LateEntry';
import { LeaveExceptions } from './leave-exceptions/LeaveExceptions';
import styles from './AttendancePage.module.css';

type AttendanceTab = 'daily' | 'register' | 'leaves' | 'late' | 'alerts' | 'rules';

const VALID_TABS: readonly AttendanceTab[] = [
  'daily',
  'register',
  'leaves',
  'late',
  'alerts',
  'rules',
];

function parseTab(raw: string | null): AttendanceTab {
  if (raw && (VALID_TABS as readonly string[]).includes(raw)) {
    return raw as AttendanceTab;
  }
  return 'daily';
}

export function AttendancePage({ title = 'Attendance Management' }: { title?: string }) {
  useDocumentTitle(title);

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'));

  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'STUDENT';
  const isAdmin = role === 'ADMIN';
  const isStudent = role === 'STUDENT';
  const canWrite = role === 'ADMIN' || role === 'TEACHER';
  const apiConfigured = APP_CONFIG.isApiConfigured;

  const [createSessionOpen, setCreateSessionOpen] = React.useState(false);

  const healthQuery = useAttendanceHealth(apiConfigured);

  const handleTabChange = (nextTab: string) => {
    const parsed = parseTab(nextTab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', parsed);
    setSearchParams(next, { replace: true });
  };

  return (
    <PageContainer>
      <div>
        <div className={styles.metaRow}>
          <p className={styles.moduleTag}>Module 07 — Attendance</p>
          {apiConfigured && healthQuery.isSuccess && (
            <StatusBadge label="API Connected" tone="success" />
          )}
          {apiConfigured && healthQuery.isError && (
            <StatusBadge label="API Unreachable" tone="danger" />
          )}
        </div>
        <PageHeader
          title={title}
          description="Manage daily and lecture-wise attendance, register corrections, leaves, late entries, absence alerts, and rules."
          actions={
            canWrite ? (
              <Button
                size="default"
                disabled={!apiConfigured}
                onClick={() => {
                  handleTabChange('daily');
                  setCreateSessionOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Session
              </Button>
            ) : undefined
          }
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL</code> (for example, <code>http://127.0.0.1:8787</code>) in
          your frontend environment to connect to the live attendance backend.
        </InlineAlert>
      )}

      {apiConfigured && healthQuery.isError && (
        <InlineAlert variant="danger" title="Attendance API health check failed">
          Unable to reach <code>GET /api/v1/health</code>. Verify the backend server is running.
        </InlineAlert>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className={styles.tabBar}>
          <TabsList variant="underline">
            <TabsTrigger value="daily">Daily Attendance</TabsTrigger>
            <TabsTrigger value="register">Attendance Register</TabsTrigger>
            <TabsTrigger value="leaves">Leave &amp; Exceptions</TabsTrigger>
            <TabsTrigger value="late">Late Entry</TabsTrigger>
            <TabsTrigger value="alerts">Absence Alerts</TabsTrigger>
            <TabsTrigger value="rules">Attendance Rules</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="daily">
          <DailyAttendance
            canWrite={canWrite}
            apiConfigured={apiConfigured}
            createOpen={createSessionOpen}
            onCreateOpenChange={setCreateSessionOpen}
          />
        </TabsContent>

        <TabsContent value="register">
          <AttendanceRegister
            canWrite={canWrite}
            isStudent={isStudent}
            apiConfigured={apiConfigured}
          />
        </TabsContent>

        <TabsContent value="leaves">
          <LeaveExceptions
            canDecide={canWrite}
            isStudent={isStudent}
            apiConfigured={apiConfigured}
          />
        </TabsContent>

        <TabsContent value="late">
          <LateEntry canWrite={canWrite} apiConfigured={apiConfigured} />
        </TabsContent>

        <TabsContent value="alerts">
          <AbsenceAlerts
            isAdmin={isAdmin}
            isStudent={isStudent}
            apiConfigured={apiConfigured}
          />
        </TabsContent>

        <TabsContent value="rules">
          <AttendanceRules isAdmin={isAdmin} apiConfigured={apiConfigured} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
