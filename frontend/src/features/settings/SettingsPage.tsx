import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { FormActions, FormField, FormSection } from '@/components/forms';
import { InlineAlert } from '@/components/feedback/Alerts';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { BRANDING_CONFIG } from '@/config/branding';
import type { UserRole } from '@/config/permissions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function SettingsPage({ role }: { role: UserRole }) {
  useDocumentTitle('Settings');
  const isAdmin = role === 'ADMIN';

  const tabs = isAdmin
    ? [
        { id: 'institute', label: 'Institute Information' },
        { id: 'branding', label: 'Branding' },
        { id: 'academic-year', label: 'Academic Year' },
        { id: 'roles', label: 'User Roles' },
        { id: 'notifications', label: 'Notification Preferences' },
        { id: 'application', label: 'Application Preferences' },
      ]
    : [
        { id: 'personal', label: 'Personal Information' },
        { id: 'account', label: 'Account Settings' },
        { id: 'notifications', label: 'Notification Preferences' },
      ];

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        description={
          isAdmin
            ? 'Configure institute details, dynamic branding, roles, and notification preferences.'
            : 'Manage your personal preferences and notification settings.'
        }
      />

      <InlineAlert variant="info">
        Settings are read-only in Phase 1. Changes will be persisted once backend APIs are
        connected.
      </InlineAlert>

      <Tabs defaultValue={tabs[0].id}>
        <TabsList variant="underline" aria-label="Settings sections">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} variant="underline">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id}>
            <Card className="p-6">
              {tab.id === 'branding' ? (
                <FormSection
                  title="Branding Configuration"
                  description="Currently driven centrally from src/config/branding.ts."
                >
                  <FormField id="brand-app-name" label="Application Name">
                    <Input id="brand-app-name" value={BRANDING_CONFIG.applicationName} disabled />
                  </FormField>
                  <FormField id="brand-inst-name" label="Institute Name">
                    <Input id="brand-inst-name" value={BRANDING_CONFIG.instituteName} disabled />
                  </FormField>
                  <FormField id="brand-primary" label="Primary Colour">
                    <Input id="brand-primary" value={BRANDING_CONFIG.primaryColor} disabled />
                  </FormField>
                  <FormField id="brand-version" label="Application Version">
                    <Input id="brand-version" value={BRANDING_CONFIG.applicationVersion} disabled />
                  </FormField>
                </FormSection>
              ) : tab.id === 'notifications' ? (
                <div className="space-y-4">
                  <div className="border-b border-divider pb-2.5">
                    <h3 className="text-sm font-semibold text-text-primary">{tab.label}</h3>
                    <p className="mt-0.5 text-xs text-text-muted">
                      Choose which alerts you want to receive once notifications are enabled.
                    </p>
                  </div>
                  {[
                    { id: 'notif-attendance', label: 'Attendance Alerts', desc: 'Daily absence and correction summaries.' },
                    { id: 'notif-results', label: 'Result Notifications', desc: 'Published examination results and reports.' },
                    { id: 'notif-announcements', label: 'Announcements & Notices', desc: 'Institute-wide and batch-specific notices.' },
                  ].map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-4 py-1">
                      <div>
                        <p className="text-[13px] font-medium text-text-primary">{item.label}</p>
                        <p className="text-xs text-text-muted">{item.desc}</p>
                      </div>
                      <Switch id={item.id} disabled aria-label={item.label} />
                    </div>
                  ))}
                </div>
              ) : (
                <FormSection
                  title={tab.label}
                  description="Values will load from the backend once this section is connected."
                >
                  <FormField id={`${tab.id}-field-1`} label="Display Name">
                    <Input id={`${tab.id}-field-1`} placeholder="—" disabled />
                  </FormField>
                  <FormField id={`${tab.id}-field-2`} label="Contact Email">
                    <Input id={`${tab.id}-field-2`} type="email" placeholder="—" disabled />
                  </FormField>
                </FormSection>
              )}

              <FormActions className="mt-6">
                <Button variant="outline" disabled>
                  Cancel
                </Button>
                <Button disabled>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Save Changes
                </Button>
              </FormActions>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </PageContainer>
  );
}
