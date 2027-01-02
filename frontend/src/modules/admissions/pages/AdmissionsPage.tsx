import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { InlineAlert } from '@/components/feedback/Alerts';
import { Button } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { APP_CONFIG } from '@/config/app';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AllocationsTab } from './allocations/AllocationsTab';
import { DemosTab } from './demos/DemosTab';
import { DocumentsTab } from './documents/DocumentsTab';
import { EnquiriesTab } from './enquiries/EnquiriesTab';
import { FollowupsTab } from './followups/FollowupsTab';
import { FormsTab } from './forms/FormsTab';
import { OverviewTab } from './overview/OverviewTab';
import { RegistrationsTab } from './registrations/RegistrationsTab';
import styles from './AdmissionsPage.module.css';

type AdmissionsTab =
  | 'overview'
  | 'enquiries'
  | 'followups'
  | 'demos'
  | 'registrations'
  | 'forms'
  | 'documents'
  | 'allocations';

const VALID_TABS: readonly AdmissionsTab[] = [
  'overview',
  'enquiries',
  'followups',
  'demos',
  'registrations',
  'forms',
  'documents',
  'allocations',
];

export function AdmissionsPage({ title = 'Admission Management' }: { title?: string }) {
  useDocumentTitle(title);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: AdmissionsTab =
    rawTab && (VALID_TABS as readonly string[]).includes(rawTab)
      ? (rawTab as AdmissionsTab)
      : 'overview';

  const apiConfigured = APP_CONFIG.isApiConfigured;

  const [enquiryCreateOpen, setEnquiryCreateOpen] = React.useState(false);
  const [followupCreateOpen, setFollowupCreateOpen] = React.useState(false);
  const [demoCreateOpen, setDemoCreateOpen] = React.useState(false);
  const [formCreateOpen, setFormCreateOpen] = React.useState(false);
  const [shortcutEnquiryId, setShortcutEnquiryId] = React.useState<number | null>(null);

  const handleTabChange = (nextTab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const handleScheduleFollowup = (enquiryId: number) => {
    setShortcutEnquiryId(enquiryId);
    handleTabChange('followups');
    setFollowupCreateOpen(true);
  };

  const handleBookDemo = (enquiryId: number) => {
    setShortcutEnquiryId(enquiryId);
    handleTabChange('demos');
    setDemoCreateOpen(true);
  };

  const renderHeaderAction = () => {
    if (!apiConfigured) return undefined;
    if (activeTab === 'enquiries' || activeTab === 'overview') {
      return (
        <Button
          onClick={() => {
            if (activeTab !== 'enquiries') handleTabChange('enquiries');
            setEnquiryCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Enquiry
        </Button>
      );
    }
    if (activeTab === 'forms') {
      return (
        <Button onClick={() => setFormCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Admission Form
        </Button>
      );
    }
    return undefined;
  };

  return (
    <PageContainer>
      <div>
        <p className={styles.moduleTag}>Module 01 — Admissions</p>
        <PageHeader
          title={title}
          description="Manage admission enquiries, follow-ups, demo bookings, registrations, forms, document verification, and batch seat allocations."
          actions={renderHeaderAction()}
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL</code> in <code>frontend/.env.local</code> to connect to the
          live Admissions Management backend.
        </InlineAlert>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className={styles.tabBar}>
          <TabsList variant="underline">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="enquiries">Enquiries</TabsTrigger>
            <TabsTrigger value="followups">Follow-ups</TabsTrigger>
            <TabsTrigger value="demos">Demo Bookings</TabsTrigger>
            <TabsTrigger value="registrations">Registrations</TabsTrigger>
            <TabsTrigger value="forms">Admission Forms</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="allocations">Batch Allocation</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview">
          <OverviewTab apiConfigured={apiConfigured} onNavigateTab={handleTabChange} />
        </TabsContent>

        <TabsContent value="enquiries">
          <EnquiriesTab
            apiConfigured={apiConfigured}
            onScheduleFollowup={handleScheduleFollowup}
            onBookDemo={handleBookDemo}
            createOpen={enquiryCreateOpen}
            onCreateOpenChange={setEnquiryCreateOpen}
          />
        </TabsContent>

        <TabsContent value="followups">
          <FollowupsTab
            apiConfigured={apiConfigured}
            createOpen={followupCreateOpen}
            onCreateOpenChange={(open) => {
              setFollowupCreateOpen(open);
              if (!open) setShortcutEnquiryId(null);
            }}
            defaultEnquiryId={shortcutEnquiryId}
          />
        </TabsContent>

        <TabsContent value="demos">
          <DemosTab
            apiConfigured={apiConfigured}
            createOpen={demoCreateOpen}
            onCreateOpenChange={(open) => {
              setDemoCreateOpen(open);
              if (!open) setShortcutEnquiryId(null);
            }}
            defaultEnquiryId={shortcutEnquiryId}
          />
        </TabsContent>

        <TabsContent value="registrations">
          <RegistrationsTab apiConfigured={apiConfigured} />
        </TabsContent>

        <TabsContent value="forms">
          <FormsTab
            apiConfigured={apiConfigured}
            createOpen={formCreateOpen}
            onCreateOpenChange={setFormCreateOpen}
          />
        </TabsContent>

        <TabsContent value="documents">
          <DocumentsTab apiConfigured={apiConfigured} />
        </TabsContent>

        <TabsContent value="allocations">
          <AllocationsTab apiConfigured={apiConfigured} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
