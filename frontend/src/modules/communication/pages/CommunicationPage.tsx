import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, CheckCircle2, Megaphone, MessageSquare, Plus, Send } from 'lucide-react';
import { StatCard } from '@/components/charts/StatCard';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Button } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { APP_CONFIG } from '@/config/app';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';
import { useCommunicationSummary } from '../hooks/useCommunication';
import { AlertsRemindersTab } from './alerts/AlertsRemindersTab';
import { InboxHistoryTab } from './inbox/InboxHistoryTab';
import { NoticesTab } from './notices/NoticesTab';
import { PtmTab } from './ptm/PtmTab';
import { TemplatesTab } from './templates/TemplatesTab';
import { WhatsAppQueueTab } from './whatsapp/WhatsAppQueueTab';
import styles from './CommunicationPage.module.css';

type CommTab = 'announcements' | 'whatsapp' | 'alerts' | 'ptm' | 'templates' | 'inbox';

const VALID_TABS: readonly CommTab[] = [
  'announcements',
  'whatsapp',
  'alerts',
  'ptm',
  'templates',
  'inbox',
];

function parseTab(raw: string | null, isStudent: boolean): CommTab {
  if (raw && (VALID_TABS as readonly string[]).includes(raw)) {
    if (isStudent && (raw === 'whatsapp' || raw === 'alerts' || raw === 'templates')) {
      return 'announcements';
    }
    return raw as CommTab;
  }
  return 'announcements';
}

export function CommunicationPage({ title = 'Communication Management' }: { title?: string }) {
  useDocumentTitle(title);

  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'STUDENT';
  const isAdmin = role === 'ADMIN';
  const isStudent = role === 'STUDENT';
  const canWrite = role === 'ADMIN' || role === 'TEACHER';
  const apiConfigured = APP_CONFIG.isApiConfigured;

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'), isStudent);
  const [noticeCreateOpen, setNoticeCreateOpen] = React.useState(false);

  const summaryQuery = useCommunicationSummary(apiConfigured);
  const summary = summaryQuery.data?.data;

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
          <p className={styles.moduleTag}>Module 11 — Communication</p>
          {summary && (
            <StatusBadge
              label="Manual WhatsApp Click-to-Chat"
              tone="info"
            />
          )}
        </div>
        <PageHeader
          title={title}
          description="Publish announcements, manage the manual WhatsApp Click-to-Chat queue, schedule PTMs, and track in-app notifications."
          actions={
            canWrite ? (
              <Button
                disabled={!apiConfigured}
                onClick={() => {
                  handleTabChange('announcements');
                  setNoticeCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Announcement
              </Button>
            ) : undefined
          }
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL</code> (for example, <code>http://127.0.0.1:8787</code>) in
          your frontend environment to connect to the live Communication Management backend.
        </InlineAlert>
      )}

      {apiConfigured && summary && !isStudent && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Ready to Send"
            value={summary.queue.ready}
            context={`${summary.queue.linkGenerated} links opened`}
            icon={Send}
            tone="blue"
          />
          <StatCard
            label="Manually Sent"
            value={summary.queue.manuallySent}
            context={`${summary.queue.total} total queued`}
            icon={CheckCircle2}
            tone="green"
          />
          <StatCard
            label="Published Notices"
            value={summary.notices.published}
            context={`${summary.notices.draft} drafts`}
            icon={Megaphone}
            tone="purple"
          />
          <StatCard
            label="Unread Inbox"
            value={summary.unreadInboxCount}
            context={`${summary.ptm.upcomingEvents} upcoming PTMs`}
            icon={Bell}
            tone="orange"
          />
        </div>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className={styles.tabBar}>
          <TabsList variant="underline">
            <TabsTrigger value="announcements">Announcements</TabsTrigger>
            {canWrite && (
              <TabsTrigger value="whatsapp">
                <MessageSquare className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                WhatsApp Queue
              </TabsTrigger>
            )}
            {canWrite && <TabsTrigger value="alerts">Alerts &amp; Reminders</TabsTrigger>}
            <TabsTrigger value="ptm">PTM</TabsTrigger>
            {canWrite && <TabsTrigger value="templates">Templates</TabsTrigger>}
            <TabsTrigger value="inbox">Inbox &amp; History</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="announcements">
          <NoticesTab
            apiConfigured={apiConfigured}
            isAdmin={isAdmin}
            canWrite={canWrite}
            createOpen={noticeCreateOpen}
            onCreateOpenChange={setNoticeCreateOpen}
          />
        </TabsContent>

        {canWrite && (
          <TabsContent value="whatsapp">
            <WhatsAppQueueTab apiConfigured={apiConfigured} />
          </TabsContent>
        )}

        {canWrite && (
          <TabsContent value="alerts">
            <AlertsRemindersTab apiConfigured={apiConfigured} isAdmin={isAdmin} />
          </TabsContent>
        )}

        <TabsContent value="ptm">
          <PtmTab apiConfigured={apiConfigured} isAdmin={isAdmin} canWrite={canWrite} />
        </TabsContent>

        {canWrite && (
          <TabsContent value="templates">
            <TemplatesTab apiConfigured={apiConfigured} isAdmin={isAdmin} />
          </TabsContent>
        )}

        <TabsContent value="inbox">
          <InboxHistoryTab apiConfigured={apiConfigured} canViewHistory={canWrite} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
