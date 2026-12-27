import { ModulePageShell } from '@/components/common/ModulePageShell';

const studentCols = [
  { key: 'studentId', header: 'Student ID' },
  { key: 'name', header: 'Student Name' },
  { key: 'batch', header: 'Batch' },
  { key: 'contact', header: 'Contact' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

export function StudentsPage() {
  return (
    <ModulePageShell
      moduleCode="Module 02 — Students"
      title="Student Management"
      description="Manage student profiles, parent WhatsApp contacts, documents, and enrollment status."
      primaryActionLabel="Add Student"
      searchPlaceholder="Search by student ID, name, or phone..."
      tabs={[
        {
          id: 'all',
          label: 'All Students',
          columns: studentCols,
          emptyTitle: 'No students found',
          emptyDescription: 'Enrolled students will appear here once backend APIs are connected.',
        },
        {
          id: 'active',
          label: 'Active Students',
          columns: studentCols,
          emptyTitle: 'No active students',
          emptyDescription: 'Currently active student profiles will appear in this view.',
        },
        {
          id: 'inactive',
          label: 'Inactive Students',
          columns: studentCols,
          emptyTitle: 'No inactive students',
          emptyDescription: 'Archived or inactive student records will appear here.',
        },
        {
          id: 'documents',
          label: 'Documents',
          columns: [
            { key: 'studentId', header: 'Student ID' },
            { key: 'name', header: 'Student Name' },
            { key: 'docType', header: 'Document Type' },
            { key: 'status', header: 'Verification' },
            { key: 'actions', header: 'Actions', align: 'right' as const },
          ],
          emptyTitle: 'No student documents uploaded',
          emptyDescription: 'Collected admission and identity documents will appear here.',
        },
      ]}
    />
  );
}
