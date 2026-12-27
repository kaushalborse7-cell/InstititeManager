import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  HelpCircle,
  Megaphone,
  NotebookPen,
  UserCheck,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ChartCard } from '@/components/charts/ChartCard';
import { AttendanceDonutChart } from '@/components/charts/DashboardCharts';
import { QuickActionCard, ScheduleCard } from '@/components/charts/DashboardWidgets';
import { StatCard } from '@/components/charts/StatCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageContainer } from '@/components/common/PageStructure';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDateInInstituteTZ, formatNumberIN, getTimeGreeting } from '@/utils/formatters';

export function TeacherDashboardPage() {
  useDocumentTitle('Teacher Dashboard');
  const now = new Date();

  return (
    <PageContainer className="space-y-5">
      <section aria-label="Greeting">
        <h1 className="text-[22px] font-semibold leading-[30px] tracking-[-0.01em] text-text-primary">
          {getTimeGreeting(now)}, Teacher
        </h1>
        <p className="mt-0.5 text-[13px] text-text-muted">{formatDateInInstituteTZ(now)}</p>
      </section>

      <section
        aria-label="Teacher summary metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Assigned Batches"
          value={formatNumberIN(null)}
          context="Active session"
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Total Students"
          value={formatNumberIN(null)}
          context="Across assigned batches"
          icon={Users}
          tone="green"
        />
        <StatCard
          label="Today's Lectures"
          value={formatNumberIN(null)}
          context="Scheduled slots"
          icon={CalendarDays}
          tone="purple"
        />
        <StatCard
          label="Pending Evaluations"
          value={formatNumberIN(null)}
          context="Homework & exams"
          icon={ClipboardCheck}
          tone="orange"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:col-span-8">
          <ChartCard title="Today's Timetable" description="Lectures assigned to you today">
            <ScheduleCard items={[]} />
          </ChartCard>

          <ChartCard title="Attendance Overview" description="Your batch status summary">
            <AttendanceDonutChart
              data={null}
              emptyDescription="No attendance records submitted today."
            />
          </ChartCard>

          <ChartCard title="Upcoming Examinations" description="Scheduled tests for your subjects">
            <EmptyState
              compact
              icon={ClipboardList}
              title="No upcoming examinations"
              description="Assigned examinations and marks entry deadlines will appear here."
            />
          </ChartCard>

          <ChartCard title="Pending Homework Reviews" description="Submissions awaiting review">
            <EmptyState
              compact
              icon={NotebookPen}
              title="No pending reviews"
              description="Student homework submissions will appear here once assigned."
            />
          </ChartCard>
        </div>

        <div className="flex flex-col gap-4 xl:col-span-4">
          <Card className="p-5">
            <h3 className="mb-3.5 text-sm font-semibold text-text-primary">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              <QuickActionCard
                label="Mark Attendance"
                icon={UserCheck}
                to="/teacher/attendance"
                tone="cyan"
              />
              <QuickActionCard
                label="Share Notes"
                icon={BookOpen}
                to="/teacher/study-materials"
                tone="blue"
              />
              <QuickActionCard
                label="Assign Homework"
                icon={NotebookPen}
                to="/teacher/homework"
                tone="green"
              />
              <QuickActionCard
                label="Enter Marks"
                icon={ClipboardCheck}
                to="/teacher/marks-entry"
                tone="purple"
              />
            </div>
          </Card>

          <ChartCard title="Recent Announcements" description="Notices for faculty">
            <EmptyState
              compact
              icon={Megaphone}
              title="No announcements"
              description="Institute and batch notices will appear here."
            />
          </ChartCard>

          <ChartCard title="Student Doubts" description="Unanswered student questions">
            <EmptyState
              compact
              icon={HelpCircle}
              title="No pending doubts"
              description="Questions submitted by students will appear here."
            />
          </ChartCard>
        </div>
      </section>
    </PageContainer>
  );
}
