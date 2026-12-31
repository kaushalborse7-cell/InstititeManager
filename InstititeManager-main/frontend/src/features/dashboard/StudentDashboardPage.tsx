import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  FileCheck2,
  FileText,
  HelpCircle,
  Megaphone,
  NotebookPen,
  TrendingUp,
  Upload,
  UserCheck,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ChartCard } from '@/components/charts/ChartCard';
import { QuickActionCard, ScheduleCard } from '@/components/charts/DashboardWidgets';
import { StatCard } from '@/components/charts/StatCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageContainer } from '@/components/common/PageStructure';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  formatDateInInstituteTZ,
  formatNumberIN,
  formatPercentage,
  getTimeGreeting,
} from '@/utils/formatters';

export function StudentDashboardPage() {
  useDocumentTitle('Student Dashboard');
  const now = new Date();

  return (
    <PageContainer className="space-y-5">
      <section aria-label="Greeting">
        <h1 className="text-[22px] font-semibold leading-[30px] tracking-[-0.01em] text-text-primary">
          {getTimeGreeting(now)}, Student
        </h1>
        <p className="mt-0.5 text-[13px] text-text-muted">{formatDateInInstituteTZ(now)}</p>
      </section>

      <section
        aria-label="Student summary metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Attendance Percentage"
          value={formatPercentage(null)}
          context="Current academic year"
          icon={UserCheck}
          tone="cyan"
        />
        <StatCard
          label="Pending Homework"
          value={formatNumberIN(null)}
          context="Assignments due"
          icon={NotebookPen}
          tone="orange"
        />
        <StatCard
          label="Upcoming Examinations"
          value={formatNumberIN(null)}
          context="Scheduled tests"
          icon={ClipboardList}
          tone="blue"
        />
        <StatCard
          label="Latest Performance"
          value={formatPercentage(null)}
          context="Most recent result"
          icon={TrendingUp}
          tone="green"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:col-span-8">
          <ChartCard title="Today's Classes" description="Your scheduled lectures for today">
            <ScheduleCard
              items={[]}
              emptyTitle="No classes scheduled"
              emptyDescription="Your daily timetable will appear here once published."
            />
          </ChartCard>

          <ChartCard title="Upcoming Tests" description="Scheduled exams and syllabus info">
            <EmptyState
              compact
              icon={CalendarDays}
              title="No upcoming tests"
              description="Exam dates and details will be displayed here."
            />
          </ChartCard>

          <ChartCard title="Recent Study Materials" description="Shared notes and drive links">
            <EmptyState
              compact
              icon={BookOpen}
              title="No materials shared yet"
              description="Study materials published by your teachers will appear here."
            />
          </ChartCard>

          <ChartCard title="Homework Deadlines" description="Upcoming assignment submissions">
            <EmptyState
              compact
              icon={NotebookPen}
              title="No pending homework"
              description="Homework assigned to your batch will appear here."
            />
          </ChartCard>

          <ChartCard title="Recent Results" description="Published examination scores">
            <EmptyState
              compact
              icon={FileCheck2}
              title="No results published"
              description="Published test scores and grades will appear here."
            />
          </ChartCard>

          <ChartCard title="Notices" description="Institute and batch announcements">
            <EmptyState
              compact
              icon={Megaphone}
              title="No notices available"
              description="Important announcements will appear here."
            />
          </ChartCard>
        </div>

        <div className="flex flex-col gap-4 xl:col-span-4">
          <Card className="p-5">
            <h3 className="mb-3.5 text-sm font-semibold text-text-primary">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              <QuickActionCard
                label="View Notes"
                icon={BookOpen}
                to="/student/study-materials"
                tone="blue"
              />
              <QuickActionCard
                label="Submit Homework"
                icon={Upload}
                to="/student/submissions"
                tone="green"
              />
              <QuickActionCard
                label="View Results"
                icon={FileCheck2}
                to="/student/results"
                tone="purple"
              />
              <QuickActionCard
                label="Ask Doubt"
                icon={HelpCircle}
                to="/student/doubts"
                tone="cyan"
              />
            </div>
          </Card>

          <ChartCard title="Fee Summary" description="Your fee plan and dues overview">
            <EmptyState
              compact
              icon={FileText}
              title="Fee summary unavailable"
              description="Your fee plan, instalments, and receipts will appear once backend integration is live."
            />
          </ChartCard>
        </div>
      </section>
    </PageContainer>
  );
}
