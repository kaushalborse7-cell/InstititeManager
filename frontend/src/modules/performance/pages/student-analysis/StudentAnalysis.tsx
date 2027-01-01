import * as React from 'react';
import { Award, BookOpen, CheckCircle2, ClipboardCheck, Eye } from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatCard } from '@/components/charts/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { DataTable, SearchInput, TableToolbar, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatPercentage } from '@/utils/formatters';
import { StudentInspectorDrawer } from '../../components/StudentInspectorDrawer';
import {
  useMyPerformance,
  usePerformanceStudents,
  useStudentComparisons,
  useStudentSubjects,
} from '../../hooks/usePerformance';
import type { StudentPerformanceListItem } from '../../types/performance.types';

interface StudentAnalysisProps {
  isStudent: boolean;
  apiConfigured: boolean;
  selectedStudentId: number | null;
  onSelectStudentId: (studentId: number | null) => void;
}

function fmtPct(val: number | null | undefined): string {
  return val === null || val === undefined ? '—' : formatPercentage(val);
}

function toneForPct(val: number | null | undefined): 'success' | 'warning' | 'danger' | 'neutral' {
  if (val === null || val === undefined) return 'neutral';
  if (val >= 75) return 'success';
  if (val >= 50) return 'warning';
  return 'danger';
}

export function StudentAnalysis({
  isStudent,
  apiConfigured,
  selectedStudentId,
  onSelectStudentId,
}: StudentAnalysisProps) {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);

  const myPerfQuery = useMyPerformance(apiConfigured && isStudent);
  const studentsQuery = usePerformanceStudents(apiConfigured && !isStudent, {
    search: search.trim() || undefined,
    page,
    limit: 10,
  });

  const activeStudentId = isStudent ? (myPerfQuery.data?.data.student?.studentId ?? null) : null;
  const subjectsQuery = useStudentSubjects(activeStudentId, apiConfigured && isStudent);
  const comparisonsQuery = useStudentComparisons(activeStudentId, apiConfigured && isStudent);

  const columns: DataTableColumn<StudentPerformanceListItem & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (row) => (
        <button
          type="button"
          onClick={() => onSelectStudentId(row.studentId)}
          className="text-left hover:underline"
        >
          <p className="text-[13px] font-semibold text-text-primary">{row.studentName}</p>
          <p className="text-xs text-text-muted">{row.admissionNumber}</p>
        </button>
      ),
    },
    {
      key: 'batchName',
      header: 'Batch',
      render: (row) => (
        <div>
          <p className="text-[13px] text-text-primary">{row.batchName}</p>
          <p className="text-[11px] text-text-muted">{row.academicYearName}</p>
        </div>
      ),
    },
    {
      key: 'examPercent',
      header: 'Exam Score',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-2">
          <div className="hidden w-16 sm:block">
            <ProgressBar value={row.examPercent ?? 0} heightClassName="h-1.5" />
          </div>
          <StatusBadge label={fmtPct(row.examPercent)} tone={toneForPct(row.examPercent)} />
        </div>
      ),
    },
    {
      key: 'lectureAttendancePercent',
      header: 'Attendance',
      align: 'right',
      render: (row) => (
        <StatusBadge
          label={fmtPct(row.lectureAttendancePercent)}
          tone={toneForPct(row.lectureAttendancePercent)}
        />
      ),
    },
    {
      key: 'homeworkCompletionPercent',
      header: 'Homework',
      align: 'right',
      render: (row) => (
        <span className="text-[13px] font-medium tabular-nums text-text-secondary">
          {fmtPct(row.homeworkCompletionPercent)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          variant={selectedStudentId === row.studentId ? 'default' : 'outline'}
          size="sm"
          onClick={() => onSelectStudentId(row.studentId)}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Inspect
        </Button>
      ),
    },
  ];

  if (!isStudent) {
    const rows = (studentsQuery.data?.data ?? []).map((item) => ({
      ...item,
      id: String(item.enrollmentId),
    }));
    const meta = studentsQuery.data?.meta;

    return (
      <>
        <DataTable
          columns={columns}
          data={rows}
          isLoading={studentsQuery.isLoading}
          emptyTitle="No student performance records"
          emptyDescription="Student analytics will appear once enrollments and exams are recorded."
          toolbar={
            <TableToolbar
              search={
                <SearchInput
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  onClear={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  placeholder="Search student name or admission no..."
                />
              }
            />
          }
          pagination={
            meta
              ? {
                  page: meta.page ?? page,
                  totalPages: meta.totalPages ?? 1,
                  totalItems: meta.total ?? rows.length,
                  pageSize: meta.limit ?? 10,
                  onPageChange: setPage,
                }
              : undefined
          }
        />

        <StudentInspectorDrawer
          studentId={selectedStudentId}
          apiConfigured={apiConfigured}
          onClose={() => onSelectStudentId(null)}
        />
      </>
    );
  }

  // Student self-view
  const overview = myPerfQuery.data?.data;
  const subjectsData = subjectsQuery.data?.data;
  const comparisons = comparisonsQuery.data?.data.comparisons ?? [];

  if (!overview || !overview.student) {
    return (
      <Card className="p-6 text-center text-xs text-text-muted">
        Loading your personal performance summary...
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {overview.gradingConfig && !overview.gradingConfig.isConsistent && (
        <InlineAlert variant="warning" title="Grading configuration warning">
          {overview.gradingConfig.warnings.join(' ')}
        </InlineAlert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Weighted Exam Score"
          value={fmtPct(overview.examinations.overallWeightedPercent)}
          context={`Mean ${fmtPct(overview.examinations.overallArithmeticMeanPercent)}`}
          icon={Award}
          tone="blue"
        />
        <StatCard
          label="Lecture Attendance"
          value={fmtPct(overview.attendance.lecture.attendancePercent)}
          context={`${overview.attendance.lecture.attended}/${overview.attendance.lecture.eligibleSessions} sessions`}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Homework Completion"
          value={fmtPct(overview.homework.completionPercent)}
          context={`${overview.homework.submitted}/${overview.homework.assigned} submitted`}
          icon={ClipboardCheck}
          tone="purple"
        />
        <StatCard
          label="Active Goals"
          value={overview.activeGoals.length}
          context="Personal targets"
          icon={BookOpen}
          tone="cyan"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h4 className="text-sm font-semibold text-text-primary">Subject-wise Performance</h4>
          <p className="mt-0.5 text-xs text-text-muted">
            Strongest: {subjectsData?.strongestSubject?.subjectName ?? '—'} · Weakest:{' '}
            {subjectsData?.weakestSubject?.subjectName ?? '—'}
          </p>
          <div className="mt-4 space-y-3">
            {(subjectsData?.subjects ?? overview.subjects).map((sub) => (
              <div key={sub.subjectId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-text-primary">
                    {sub.subjectName} ({sub.subjectCode})
                  </span>
                  <span className="tabular-nums text-text-secondary">
                    {fmtPct(sub.weightedPercent)} · Att {fmtPct(sub.lectureAttendance?.attendancePercent)}
                  </span>
                </div>
                <ProgressBar value={sub.weightedPercent ?? 0} heightClassName="h-2" />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h4 className="text-sm font-semibold text-text-primary">Exam-to-Exam Comparison</h4>
          <div className="mt-4 space-y-2.5">
            {comparisons.map((cmp, idx) => (
              <div
                key={cmp.currentExam?.examId ?? idx}
                className="flex items-center justify-between rounded-lg border border-divider px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium text-text-primary">{cmp.currentExam?.title ?? 'Exam'}</p>
                  <p className="text-text-muted">{cmp.currentExam?.date ?? ''}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums text-text-primary">
                    {fmtPct(cmp.currentExam?.percentage)}
                  </p>
                  <p className="text-text-muted">
                    {cmp.percentagePointChange !== null
                      ? `${cmp.percentagePointChange >= 0 ? '+' : ''}${cmp.percentagePointChange} pp`
                      : cmp.direction}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
