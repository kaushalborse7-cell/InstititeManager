import { ModulePageShell } from '@/components/common/ModulePageShell';

const learningCols = [
  { key: 'title', header: 'Title' },
  { key: 'batch', header: 'Batch' },
  { key: 'subject', header: 'Subject' },
  { key: 'date', header: 'Published Date' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

export function LearningPage({
  title = 'Learning Management',
  defaultTabLabel,
}: {
  title?: string;
  defaultTabLabel?: string;
}) {
  return (
    <ModulePageShell
      moduleCode="Module 08 — Learning"
      title={title}
      description={
        defaultTabLabel
          ? `Manage and access ${defaultTabLabel.toLowerCase()} across batches and subjects.`
          : 'Share study material links, assign homework, track submissions, and answer doubts.'
      }
      primaryActionLabel="Share Material"
      searchPlaceholder="Search materials, homework, or doubts..."
      tabs={[
        { id: 'materials', label: 'Study Materials', columns: learningCols, emptyTitle: 'No study materials shared', emptyDescription: 'Notes and external Google Drive links will appear here.' },
        { id: 'homework', label: 'Homework', columns: learningCols, emptyTitle: 'No homework assigned', emptyDescription: 'Homework assignments and deadlines will appear here.' },
        { id: 'submissions', label: 'Submissions', columns: learningCols, emptyTitle: 'No submissions yet', emptyDescription: 'Student homework submissions and review statuses appear here.' },
        { id: 'doubts', label: 'Doubts', columns: learningCols, emptyTitle: 'No student doubts posted', emptyDescription: 'Student questions and teacher responses will appear here.' },
      ]}
    />
  );
}
