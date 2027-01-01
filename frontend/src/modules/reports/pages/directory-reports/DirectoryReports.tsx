import * as React from 'react';
import { Download } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DataTable, SearchInput, TableToolbar, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  useBatchReports,
  useGenerateExport,
  useMyReport,
  useStudentReports,
  useTeacherReports,
} from '../../hooks/useReports';
import type { BatchReportRow, StudentReportRow, TeacherReportRow } from '../../types/reports.types';

interface DirectoryReportsProps {
  apiConfigured: boolean;
  isAdmin: boolean;
  isStudent: boolean;
  mode: 'students' | 'teachers';
}

export function DirectoryReports({
  apiConfigured,
  isAdmin,
  isStudent,
  mode,
}: DirectoryReportsProps) {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);

  const myReportQuery = useMyReport(apiConfigured && isStudent);
  const studentsQuery = useStudentReports(apiConfigured && !isStudent && mode === 'students', {
    search: search.trim() || undefined,
    page,
    limit: 10,
  });
  const batchesQuery = useBatchReports(apiConfigured && !isStudent && mode === 'students', {
    limit: 10,
  });
  const teachersQuery = useTeacherReports(apiConfigured && !isStudent && mode === 'teachers', {
    search: search.trim() || undefined,
    page,
    limit: 10,
  });
  const exportMutation = useGenerateExport();

  if (isStudent) {
    const myData = myReportQuery.data?.data;
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-text-primary">My Academic &amp; Fee Report</h4>
            <p className="text-xs text-text-muted">Personal summary across attendance, exams, and fees</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!apiConfigured || exportMutation.isPending}
            onClick={() => exportMutation.mutate({ reportKey: 'student', format: 'pdf', filters: {} })}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download PDF
          </Button>
        </div>
        <pre className="mt-4 max-h-96 overflow-auto rounded-lg bg-surface-subtle p-3 text-xs text-text-secondary">
          {myData ? JSON.stringify(myData, null, 2) : 'Loading personal report...'}
        </pre>
      </Card>
    );
  }

  if (mode === 'teachers') {
    const cols: DataTableColumn<TeacherReportRow & { id: string }>[] = [
      {
        key: 'teacherName',
        header: 'Teacher',
        render: (r) => (
          <div>
            <p className="text-[13px] font-medium text-text-primary">{r.teacherName}</p>
            <p className="text-xs text-text-muted">{r.employeeCode ?? '—'}</p>
          </div>
        ),
      },
      {
        key: 'assignedSubjects',
        header: 'Assigned Subjects',
        align: 'right',
        render: (r) => <span className="tabular-nums">{r.assignedSubjects}</span>,
      },
      {
        key: 'lecturesScheduled',
        header: 'Scheduled Lectures',
        align: 'right',
        render: (r) => <span className="tabular-nums">{r.lectures.scheduled}</span>,
      },
      {
        key: 'lecturesCompleted',
        header: 'Completed Lectures',
        align: 'right',
        render: (r) => <span className="tabular-nums">{r.lectures.completed}</span>,
      },
      {
        key: 'doubtsAnswered',
        header: 'Doubts Answered',
        align: 'right',
        render: (r) => <span className="tabular-nums">{r.doubtsAnswered}</span>,
      },
    ];
    const rows = (teachersQuery.data?.data ?? []).map((t) => ({ ...t, id: String(t.teacherId) }));
    const meta = teachersQuery.data?.meta;

    return (
      <div className="space-y-4">
        {isAdmin && (
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!apiConfigured || exportMutation.isPending}
              onClick={() => exportMutation.mutate({ reportKey: 'teacher', format: 'xlsx', filters: {} })}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Teachers XLSX
            </Button>
          </div>
        )}
        <DataTable
          columns={cols}
          data={rows}
          isLoading={teachersQuery.isLoading}
          emptyTitle="No teacher reports"
          emptyDescription="Teacher workload summaries will appear here."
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
                  placeholder="Search teacher..."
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
      </div>
    );
  }

  const studentCols: DataTableColumn<StudentReportRow & { id: string }>[] = [
    {
      key: 'student_name',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.student_name}</p>
          <p className="text-xs text-text-muted">{r.admission_number}</p>
        </div>
      ),
    },
    {
      key: 'batch_name',
      header: 'Batch',
      render: (r) => <span className="text-[13px] text-text-secondary">{r.batch_name}</span>,
    },
    {
      key: 'course_name',
      header: 'Course',
      render: (r) => <span className="text-[13px] text-text-secondary">{r.course_name}</span>,
    },
    {
      key: 'academic_year_name',
      header: 'Academic Year',
      render: (r) => <span className="text-xs text-text-muted">{r.academic_year_name}</span>,
    },
    {
      key: 'enrollment_status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          label={r.enrollment_status}
          tone={r.enrollment_status === 'active' ? 'success' : 'neutral'}
        />
      ),
    },
  ];

  const batchCols: DataTableColumn<BatchReportRow & { id: string }>[] = [
    {
      key: 'batchName',
      header: 'Batch',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.batchName}</p>
          <p className="text-xs text-text-muted">{r.courseName}</p>
        </div>
      ),
    },
    {
      key: 'academicYearName',
      header: 'Academic Year',
      render: (r) => <span className="text-xs text-text-secondary">{r.academicYearName}</span>,
    },
    {
      key: 'activeStudents',
      header: 'Enrollment',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums">
          {r.activeStudents}/{r.capacity}
        </span>
      ),
    },
    {
      key: 'availableCapacity',
      header: 'Available Seats',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.availableCapacity}</span>,
    },
  ];

  const studentRows = (studentsQuery.data?.data ?? []).map((s) => ({
    ...s,
    id: String(s.enrollment_id),
  }));
  const studentMeta = studentsQuery.data?.meta;
  const batchRows = (batchesQuery.data?.data ?? []).map((b) => ({ ...b, id: String(b.batchId) }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={!apiConfigured || exportMutation.isPending}
          onClick={() => exportMutation.mutate({ reportKey: 'student', format: 'xlsx', filters: {} })}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Students XLSX
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!apiConfigured || exportMutation.isPending}
          onClick={() => exportMutation.mutate({ reportKey: 'batch', format: 'pdf', filters: {} })}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Batches PDF
        </Button>
      </div>

      <DataTable
        columns={studentCols}
        data={studentRows}
        isLoading={studentsQuery.isLoading}
        emptyTitle="No student reports"
        emptyDescription="Student summary rows will appear here."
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
                placeholder="Search student..."
              />
            }
          />
        }
        pagination={
          studentMeta
            ? {
                page: studentMeta.page ?? page,
                totalPages: studentMeta.totalPages ?? 1,
                totalItems: studentMeta.total ?? studentRows.length,
                pageSize: studentMeta.limit ?? 10,
                onPageChange: setPage,
              }
            : undefined
        }
      />

      <DataTable
        columns={batchCols}
        data={batchRows}
        isLoading={batchesQuery.isLoading}
        emptyTitle="No batch reports"
        emptyDescription="Batch summary rows will appear here."
      />
    </div>
  );
}
