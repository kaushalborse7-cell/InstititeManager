import { ModulePageShell } from '@/components/common/ModulePageShell';

const cols = [
  { key: 'id', header: 'Enquiry ID' },
  { key: 'name', header: 'Applicant Name' },
  { key: 'contact', header: 'Contact' },
  { key: 'course', header: 'Interested Batch' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

export function AdmissionsPage() {
  return (
    <ModulePageShell
      moduleCode="Module 01 — Admissions"
      title="Admission Management"
      description="Manage admission enquiries, follow-ups, demo bookings, and student onboarding."
      primaryActionLabel="New Admission"
      searchPlaceholder="Search enquiries or applicants..."
      tabs={[
        {
          id: 'enquiries',
          label: 'Enquiries',
          columns: cols,
          emptyTitle: 'No admission enquiries yet',
          emptyDescription: 'Enquiry records will appear here once admission APIs are connected.',
        },
        {
          id: 'follow-ups',
          label: 'Follow-ups',
          columns: cols,
          emptyTitle: 'No follow-ups scheduled',
          emptyDescription: 'Scheduled enquiry follow-ups will be tracked here.',
        },
        {
          id: 'demo-bookings',
          label: 'Demo Bookings',
          columns: cols,
          emptyTitle: 'No demo bookings yet',
          emptyDescription: 'Booked demo lectures and attendance status will appear here.',
        },
        {
          id: 'admissions',
          label: 'Admissions',
          columns: cols,
          emptyTitle: 'No confirmed admissions yet',
          emptyDescription: 'Completed admission forms and batch allocations will appear here.',
        },
      ]}
    />
  );
}
