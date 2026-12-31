import { ModulePageShell } from '@/components/common/ModulePageShell';

const commCols = [
  { key: 'title', header: 'Subject / Message' },
  { key: 'audience', header: 'Audience' },
  { key: 'channel', header: 'Channel' },
  { key: 'date', header: 'Scheduled / Sent' },
  { key: 'status', header: 'Delivery Status' },
];

export function CommunicationPage({ title = 'Communication Management' }: { title?: string }) {
  return (
    <ModulePageShell
      moduleCode="Module 11 — Communication"
      title={title}
      description="Manage announcements, WhatsApp parent alerts, PTM schedules, reminders, and delivery logs."
      primaryActionLabel="New Announcement"
      searchPlaceholder="Search announcements or delivery logs..."
      tabs={[
        { id: 'announcements', label: 'Announcements', columns: commCols, emptyTitle: 'No announcements yet', emptyDescription: 'Institute-wide and batch announcements will appear here.' },
        { id: 'whatsapp', label: 'WhatsApp', columns: commCols, emptyTitle: 'No WhatsApp messages logged', emptyDescription: 'Attendance, fee, and result WhatsApp alerts will appear here.' },
        { id: 'notifications', label: 'Notifications', columns: commCols, emptyTitle: 'No notifications sent', emptyDescription: 'In-app and scheduled notifications will appear here.' },
        { id: 'ptm', label: 'PTM', columns: commCols, emptyTitle: 'No PTMs scheduled', emptyDescription: 'Parent-teacher meeting schedules will appear here.' },
        { id: 'reminders', label: 'Reminders', columns: commCols, emptyTitle: 'No reminders scheduled', emptyDescription: 'Upcoming automated reminders will appear here.' },
        { id: 'history', label: 'Delivery History', columns: commCols, emptyTitle: 'No delivery history yet', emptyDescription: 'Message delivery statuses and timestamps will appear here.' },
      ]}
    />
  );
}
