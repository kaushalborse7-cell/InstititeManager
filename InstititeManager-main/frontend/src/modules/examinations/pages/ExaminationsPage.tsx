import { ModulePageShell } from '@/components/common/ModulePageShell';

const examCols = [
  { key: 'title', header: 'Examination' },
  { key: 'batch', header: 'Batch' },
  { key: 'subject', header: 'Subject' },
  { key: 'type', header: 'Type' },
  { key: 'marks', header: 'Total / Passing', align: 'right' as const },
  { key: 'status', header: 'Status' },
];

export function ExaminationsPage({ title = 'Examination Management' }: { title?: string }) {
  return (
    <ModulePageShell
      moduleCode="Module 09 — Examinations"
      title={title}
      description="Create theory and MCQ exams, prepare question papers, enter marks, and publish results."
      primaryActionLabel="Create Examination"
      searchPlaceholder="Search exams, subjects, or batches..."
      tabs={[
        { id: 'exams', label: 'Examinations', columns: examCols, emptyTitle: 'No examinations created yet', emptyDescription: 'Scheduled theory and MCQ examinations will appear here.' },
        { id: 'papers', label: 'Question Papers', columns: examCols, emptyTitle: 'No question papers available', emptyDescription: 'Manual and generated question papers will be listed here.' },
        { id: 'marks', label: 'Marks Entry', columns: examCols, emptyTitle: 'No exams awaiting marks', emptyDescription: 'Conducted examinations ready for marks entry will appear here.' },
        { id: 'results', label: 'Results', columns: examCols, emptyTitle: 'No published results yet', emptyDescription: 'Verified and published examination results will appear here.' },
      ]}
    />
  );
}
