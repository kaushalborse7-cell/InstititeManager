import { ModulePageShell } from '@/components/common/ModulePageShell';

const reportCols = [
  { key: 'name', header: 'Report Name' },
  { key: 'category', header: 'Category' },
  { key: 'period', header: 'Period' },
  { key: 'format', header: 'Format' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

export function ReportsPage() {
  return (
    <ModulePageShell
      moduleCode="Module 12 — Reports & Analytics"
      title="Reports & Analytics"
      description="Generate operational, financial, attendance, and academic reports with PDF and Excel export."
      primaryActionLabel="Generate Report"
      searchPlaceholder="Search reports..."
      tabs={[
        { id: 'fees', label: 'Fee Reports', columns: reportCols, emptyTitle: 'No fee reports generated', emptyDescription: 'Fee collection and outstanding dues reports will appear here.' },
        { id: 'attendance', label: 'Attendance Reports', columns: reportCols, emptyTitle: 'No attendance reports generated', emptyDescription: 'Daily, batch, and student attendance summaries will appear here.' },
        { id: 'academic', label: 'Academic Reports', columns: reportCols, emptyTitle: 'No academic reports generated', emptyDescription: 'Exam and progress summaries will appear here.' },
        { id: 'students', label: 'Student Reports', columns: reportCols, emptyTitle: 'No student reports generated', emptyDescription: 'Enrollment and student directory exports will appear here.' },
        { id: 'teachers', label: 'Teacher Reports', columns: reportCols, emptyTitle: 'No teacher reports generated', emptyDescription: 'Faculty workload and leave summaries will appear here.' },
      ]}
    />
  );
}
