import { ModulePageShell } from '@/components/common/ModulePageShell';

const staffCols = [
  { key: 'staffId', header: 'Staff ID' },
  { key: 'name', header: 'Name' },
  { key: 'role', header: 'Designation' },
  { key: 'contact', header: 'Contact' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

export function StaffPage() {
  return (
    <ModulePageShell
      moduleCode="Module 04 — Staff & Teachers"
      title="Staff & Teacher Management"
      description="Manage faculty profiles, subject and batch assignments, leave requests, and availability."
      primaryActionLabel="Add Staff"
      searchPlaceholder="Search teachers or staff..."
      tabs={[
        { id: 'teachers', label: 'Teachers', columns: staffCols, emptyTitle: 'No teachers added yet', emptyDescription: 'Teaching staff profiles will appear once connected.' },
        { id: 'staff', label: 'Staff', columns: staffCols, emptyTitle: 'No staff records yet', emptyDescription: 'Non-teaching administrative staff records will appear here.' },
        { id: 'assignments', label: 'Assignments', columns: staffCols, emptyTitle: 'No assignments yet', emptyDescription: 'Subject and batch allocations per teacher will appear here.' },
        { id: 'leave', label: 'Leave', columns: staffCols, emptyTitle: 'No leave requests', emptyDescription: 'Submitted staff leave requests and approvals will appear here.' },
        { id: 'availability', label: 'Availability', columns: staffCols, emptyTitle: 'No availability configured', emptyDescription: 'Teacher time slot availability will appear here.' },
      ]}
    />
  );
}
