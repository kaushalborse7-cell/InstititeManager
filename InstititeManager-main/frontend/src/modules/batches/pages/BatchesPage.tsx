import { ModulePageShell } from '@/components/common/ModulePageShell';

const batchCols = [
  { key: 'code', header: 'Code' },
  { key: 'name', header: 'Batch Name' },
  { key: 'subject', header: 'Subjects' },
  { key: 'year', header: 'Academic Year' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

const classroomCols = [
  { key: 'roomNumber', header: 'Room Number' },
  { key: 'name', header: 'Classroom Name' },
  { key: 'capacity', header: 'Seating Capacity', align: 'right' as const },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

export function BatchesPage({ teacherView = false }: { teacherView?: boolean }) {
  return (
    <ModulePageShell
      moduleCode="Module 05 — Batches & Classes"
      title={teacherView ? 'My Batches' : 'Batches & Classes'}
      description={
        teacherView
          ? 'View batches and subjects assigned to you.'
          : 'Manage batches, classes, subjects, classrooms, seating capacity, and academic years.'
      }
      primaryActionLabel="Create Batch"
      searchPlaceholder="Search batches, subjects, or rooms..."
      tabs={[
        { id: 'batches', label: 'Batches', columns: batchCols, emptyTitle: 'No batches created yet', emptyDescription: 'Batches for the active academic year will appear here.' },
        { id: 'classes', label: 'Classes', columns: batchCols, emptyTitle: 'No classes configured', emptyDescription: 'Class definitions will appear here once backend APIs are live.' },
        { id: 'subjects', label: 'Subjects', columns: batchCols, emptyTitle: 'No subjects added yet', emptyDescription: 'Subject master records will appear here.' },
        { id: 'classrooms', label: 'Classrooms', columns: classroomCols, emptyTitle: 'No classrooms added yet', emptyDescription: 'Room numbers and seating capacities will appear here.' },
        { id: 'academic-years', label: 'Academic Years', columns: batchCols, emptyTitle: 'No academic years configured', emptyDescription: 'Active and historical academic sessions will appear here.' },
      ]}
    />
  );
}
