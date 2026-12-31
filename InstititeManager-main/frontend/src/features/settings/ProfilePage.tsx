import { Shield } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { FormField, FormSection } from '@/components/forms';
import { InlineAlert } from '@/components/feedback/Alerts';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { ROLE_LABELS, type UserRole } from '@/config/permissions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';
import { getInitials } from '@/utils/formatters';

export function ProfilePage({ role }: { role: UserRole }) {
  useDocumentTitle('My Profile');
  const user = useAuthStore((s) => s.user);
  const roleLabel = ROLE_LABELS[role];
  const displayName = user?.displayName ?? roleLabel;

  return (
    <PageContainer>
      <PageHeader
        title="My Profile"
        description="View your account identity and role information."
      />

      <InlineAlert variant="info">
        Account profile fields are empty until connected to authenticated backend APIs in Phase 2.
      </InlineAlert>

      <Card className="p-6">
        <div className="mb-6 flex flex-col gap-4 border-b border-divider pb-5 sm:flex-row sm:items-center">
          <Avatar className="h-14 w-14">
            <AvatarFallback className="text-base">{getInitials(displayName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-text-primary">{displayName}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant="default">
                <Shield className="h-3 w-3" aria-hidden="true" />
                {roleLabel}
              </Badge>
              {user?.isDevelopmentPreview && (
                <Badge variant="warning">Development Preview</Badge>
              )}
            </div>
          </div>
        </div>

        <FormSection
          title="Account Details"
          description="Real account information will populate from your authenticated session."
        >
          <FormField id="profile-name" label="Full Name">
            <Input id="profile-name" value="—" disabled />
          </FormField>
          <FormField id="profile-email" label="Email Address">
            <Input id="profile-email" value="—" disabled />
          </FormField>
          <FormField id="profile-phone" label="Phone Number">
            <Input id="profile-phone" value="—" disabled />
          </FormField>
          <FormField id="profile-role" label="Assigned Role">
            <Input id="profile-role" value={roleLabel} disabled />
          </FormField>
        </FormSection>
      </Card>
    </PageContainer>
  );
}
