import { CalendarDays } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ModulePageShell } from '@/components/common/ModulePageShell';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function EmptyTimetableGrid({ label }: { label: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-7 border-b border-divider bg-surface-subtle/70">
        {DAYS.map((day) => (
          <div
            key={day}
            className="border-r border-divider px-2 py-2.5 text-center text-xs font-medium text-text-secondary last:border-r-0"
          >
            {day}
          </div>
        ))}
      </div>
      <EmptyState
        icon={CalendarDays}
        title={`No ${label.toLowerCase()} scheduled`}
        description="Scheduled lectures and exams will render in this calendar once connected to the timetable API."
        className="py-16"
      />
    </Card>
  );
}

const scheduleCols = [
  { key: 'date', header: 'Day / Date' },
  { key: 'time', header: 'Time Slot' },
  { key: 'batch', header: 'Batch' },
  { key: 'subject', header: 'Subject' },
  { key: 'teacher', header: 'Teacher' },
  { key: 'room', header: 'Room' },
];

export function TimetablePage({ title = 'Timetable & Scheduling' }: { title?: string }) {
  return (
    <ModulePageShell
      moduleCode="Module 06 — Timetable"
      title={title}
      description="Coordinate lecture, exam, teacher, and classroom schedules with conflict detection."
      primaryActionLabel="Schedule Lecture"
      searchPlaceholder="Search batch, teacher, or room..."
      tabs={[
        {
          id: 'weekly',
          label: 'Weekly Timetable',
          columns: scheduleCols,
          emptyTitle: '',
          emptyDescription: '',
          customContent: <EmptyTimetableGrid label="Weekly timetable" />,
        },
        {
          id: 'lectures',
          label: 'Lecture Schedule',
          columns: scheduleCols,
          emptyTitle: 'No lectures scheduled',
          emptyDescription: 'Scheduled batch lectures will appear here.',
        },
        {
          id: 'exams',
          label: 'Exam Schedule',
          columns: scheduleCols,
          emptyTitle: 'No exams scheduled',
          emptyDescription: 'Scheduled theory and MCQ exams will appear here.',
        },
        {
          id: 'teachers',
          label: 'Teacher Schedule',
          columns: scheduleCols,
          emptyTitle: 'No teacher schedules available',
          emptyDescription: 'Teacher-wise timetable allocations will appear here.',
        },
        {
          id: 'classrooms',
          label: 'Classroom Schedule',
          columns: scheduleCols,
          emptyTitle: 'No classroom schedules available',
          emptyDescription: 'Room-wise occupancy and conflict checks will appear here.',
        },
      ]}
    />
  );
}
