import { ModulePageShell } from '@/components/common/ModulePageShell';

const feeCols = [
  { key: 'receiptNo', header: 'Reference' },
  { key: 'student', header: 'Student' },
  { key: 'plan', header: 'Fee Plan' },
  { key: 'amount', header: 'Amount (INR)', align: 'right' as const },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions', align: 'right' as const },
];

export function FeesPage({ studentView = false }: { studentView?: boolean }) {
  return (
    <ModulePageShell
      moduleCode="Module 03 — Fees"
      title={studentView ? 'Fee Details' : 'Fee Management'}
      description={
        studentView
          ? 'View your assigned fee plan, instalment schedule, pending dues, and receipts.'
          : 'Manage fee structures, instalments, discounts, collections, dues, and receipts.'
      }
      primaryActionLabel="Collect Fee"
      searchPlaceholder="Search by student, reference, or receipt..."
      tabs={
        studentView
          ? [
              { id: 'overview', label: 'Overview', columns: feeCols, emptyTitle: 'No fee plan assigned', emptyDescription: 'Your assigned fee details will appear here.' },
              { id: 'instalments', label: 'Instalments', columns: feeCols, emptyTitle: 'No instalments scheduled', emptyDescription: 'Upcoming and paid instalments will appear here.' },
              { id: 'receipts', label: 'Receipts', columns: feeCols, emptyTitle: 'No receipts available', emptyDescription: 'Payment receipts will be downloadable here.' },
            ]
          : [
              { id: 'overview', label: 'Overview', columns: feeCols, emptyTitle: 'No fee records yet', emptyDescription: 'Fee collection summaries will appear once connected.' },
              { id: 'plans', label: 'Fee Plans', columns: feeCols, emptyTitle: 'No fee plans created', emptyDescription: 'Reusable course and batch fee plans will appear here.' },
              { id: 'collections', label: 'Collections', columns: feeCols, emptyTitle: 'No payments collected', emptyDescription: 'Recorded fee payments will appear here.' },
              { id: 'instalments', label: 'Instalments', columns: feeCols, emptyTitle: 'No instalments found', emptyDescription: 'Student instalment schedules will appear here.' },
              { id: 'dues', label: 'Pending Dues', columns: feeCols, emptyTitle: 'No pending dues', emptyDescription: 'Outstanding balances and recovery reminders appear here.' },
              { id: 'receipts', label: 'Receipts', columns: feeCols, emptyTitle: 'No receipts generated', emptyDescription: 'Generated payment receipts will appear here.' },
            ]
      }
    />
  );
}
