import { ModulePageShell } from '@/components/common/ModulePageShell';

const attCols = [
  { key: 'date', header: 'Date' },
  { key: 'batch', header: 'Batch' },
  { key: 'lecture', header: 'Lecture' },
  { key: 'present', header: 'Present', align: 'right' as const },
  { key: 'absent', header: 'Absent', align: 'right' as const },
  { key: 'late', header: 'Late', align: 'right' as const },
  { key: 'status', header: 'Status' },
];

export function AttendancePage({ title = 'Attendance Management' }: { title?: string }) {
  return (
    <ModulePageShell
      moduleCode="Module 07 — Attendance"
      title={title}
      description="Record daily and lecture-wise attendance, manage corrections, and track absence alerts."
      primaryActionLabel="Mark Attendance"
      searchPlaceholder="Search by batch, date, or lecture..."
      tabs={[
        { id: 'mark', label: 'Mark Attendance', columns: attCols, emptyTitle: 'No lectures ready for marking', emptyDescription: 'Scheduled lectures for attendance marking will appear here.' },
        { id: 'daily', label: 'Daily Attendance', columns: attCols, emptyTitle: 'No daily attendance logs', emptyDescription: 'Daily present, absent, and late totals will appear here.' },
        { id: 'history', label: 'Attendance History', columns: attCols, emptyTitle: 'No historical records yet', emptyDescription: 'Past attendance logs and percentages will appear here.' },
        { id: 'alerts', label: 'Absence Alerts', columns: attCols, emptyTitle: 'No absence alerts queued', emptyDescription: 'Eligible parent WhatsApp absence alerts will appear here.' },
      ]}
    />
  );
}
