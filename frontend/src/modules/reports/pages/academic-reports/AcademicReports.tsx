import { Download } from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatPercentage } from '@/utils/formatters';
import {
  useExaminationsReport,
  useGenerateExport,
  useHomeworkReport,
  useSyllabusReport,
} from '../../hooks/useReports';
import type { ExamReportItem, HomeworkReportItem } from '../../types/reports.types';

interface AcademicReportsProps {
  apiConfigured: boolean;
}

export function AcademicReports({ apiConfigured }: AcademicReportsProps) {
  const examsQuery = useExaminationsReport(apiConfigured, { limit: 10 });
  const homeworkQuery = useHomeworkReport(apiConfigured, { limit: 10 });
  const syllabusQuery = useSyllabusReport(apiConfigured);
  const exportMutation = useGenerateExport();

  const examCols: DataTableColumn<ExamReportItem & { id: string }>[] = [
    {
      key: 'examTitle',
      header: 'Examination',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.examTitle}</p>
          <p className="text-xs text-text-muted">
            {r.examTypeName} · {r.batchName}
          </p>
        </div>
      ),
    },
    {
      key: 'examDate',
      header: 'Date',
      render: (r) => <span className="text-xs text-text-secondary tabular-nums">{r.examDate}</span>,
    },
    {
      key: 'scored',
      header: 'Scored',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.scored}</span>,
    },
    {
      key: 'passed',
      header: 'Passed',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.passed}</span>,
    },
    {
      key: 'weightedPercent',
      header: 'Average %',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {r.weightedPercent !== null ? formatPercentage(r.weightedPercent) : '—'}
        </span>
      ),
    },
  ];

  const hwCols: DataTableColumn<HomeworkReportItem & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">
            {r.admissionNumber} · {r.batchName}
          </p>
        </div>
      ),
    },
    {
      key: 'assigned',
      header: 'Assigned',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.assigned}</span>,
    },
    {
      key: 'submitted',
      header: 'Submitted',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.submitted}</span>,
    },
    {
      key: 'submittedLate',
      header: 'Late',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.submittedLate}</span>,
    },
    {
      key: 'completionPercent',
      header: 'Completion %',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {r.completionPercent !== null ? formatPercentage(r.completionPercent) : '—'}
        </span>
      ),
    },
  ];

  const examRows = (examsQuery.data?.data.items ?? []).map((e) => ({ ...e, id: String(e.examId) }));
  const hwRows = (homeworkQuery.data?.data ?? []).map((h) => ({ ...h, id: String(h.enrollmentId) }));
  const syllabusRows = syllabusQuery.data?.data.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={!apiConfigured || exportMutation.isPending}
          onClick={() => exportMutation.mutate({ reportKey: 'examination', format: 'pdf', filters: {} })}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Exams PDF
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!apiConfigured || exportMutation.isPending}
          onClick={() => exportMutation.mutate({ reportKey: 'academic', format: 'xlsx', filters: {} })}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Academic XLSX
        </Button>
      </div>

      <DataTable
        columns={examCols}
        data={examRows}
        isLoading={examsQuery.isLoading}
        emptyTitle="No examination reports"
        emptyDescription="Examination analytics will appear once exams are scheduled and graded."
      />

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-text-primary">Syllabus Completion</h4>
            <p className="text-xs text-text-muted">Subject-wise completed vs total syllabus topics</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!apiConfigured || exportMutation.isPending}
            onClick={() => exportMutation.mutate({ reportKey: 'syllabus', format: 'xlsx', filters: {} })}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Syllabus XLSX
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {syllabusRows.map((sub) => (
            <div key={sub.subjectId} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-text-primary">
                  {sub.subjectName} ({sub.subjectCode})
                </span>
                <span className="tabular-nums text-text-secondary">
                  {sub.completedTopics}/{sub.totalTopics} (
                  {sub.completionPercent !== null ? formatPercentage(sub.completionPercent) : '—'})
                </span>
              </div>
              <ProgressBar value={sub.completionPercent ?? 0} heightClassName="h-2" />
            </div>
          ))}
        </div>
      </Card>

      <DataTable
        columns={hwCols}
        data={hwRows}
        isLoading={homeworkQuery.isLoading}
        emptyTitle="No homework reports"
        emptyDescription="Homework submission statistics will appear here."
      />
    </div>
  );
}
