export const ACADEMIC_YEAR_OPTIONS = ['2026–27', '2025–26', '2024–25'] as const;

export const ATTENDANCE_THRESHOLDS = {
  excellent: 95,
  good: 90,
} as const;

export const STATUS_BADGE_MAP = {
  active: { label: 'Active', tone: 'success' as const },
  paid: { label: 'Paid', tone: 'success' as const },
  present: { label: 'Present', tone: 'success' as const },
  completed: { label: 'Completed', tone: 'success' as const },
  pending: { label: 'Pending', tone: 'warning' as const },
  partial: { label: 'Partial', tone: 'warning' as const },
  late: { label: 'Late', tone: 'warning' as const },
  overdue: { label: 'Overdue', tone: 'danger' as const },
  absent: { label: 'Absent', tone: 'danger' as const },
  failed: { label: 'Failed', tone: 'danger' as const },
  scheduled: { label: 'Scheduled', tone: 'info' as const },
  informational: { label: 'Info', tone: 'info' as const },
  inactive: { label: 'Inactive', tone: 'neutral' as const },
  archived: { label: 'Archived', tone: 'neutral' as const },
} as const;
