import * as React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, FileText, Search, SlidersHorizontal, UserRound } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { InlineAlert } from '@/components/feedback/Alerts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { APP_CONFIG } from '@/config/app';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useStudentAcademicYearOptions, useStudentBatchOptions, useStudents } from '../hooks/useStudents';
import { StudentDetailsDrawer } from '../components/profile/StudentDetailsDrawer';
import { getApiErrorMessage, getStudentStatusMeta } from '../components/shared/studentsFormatters';
import type { StudentListQuery, StudentProfile, StudentStatus } from '../types/students.types';

type StudentsTab = 'all' | 'active' | 'inactive' | 'graduated' | 'documents';
const VALID_TABS: readonly StudentsTab[] = ['all', 'active', 'inactive', 'graduated', 'documents'];
const PAGE_SIZE = 10;

function isStudentTab(value: string | null): value is StudentsTab {
  return value !== null && (VALID_TABS as readonly string[]).includes(value);
}

function statusVariant(status: StudentStatus): 'success' | 'danger' | 'info' | 'neutral' {
  const tone = getStudentStatusMeta(status).tone;
  return tone === 'success' || tone === 'danger' || tone === 'info' ? tone : 'neutral';
}

function StudentRows({
  students,
  activeTab,
  onSelect,
}: {
  students: StudentProfile[];
  activeTab: StudentsTab;
  onSelect: (student: StudentProfile) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-card border border-border bg-white/90 shadow-card">
      <table className="w-full min-w-[790px] border-collapse text-left text-[13px]">
        <thead className="bg-surface-subtle/70 text-xs font-semibold uppercase tracking-wide text-text-secondary">
          <tr>
            <th scope="col" className="px-4 py-3">Student</th>
            <th scope="col" className="px-4 py-3">Batch / course</th>
            <th scope="col" className="px-4 py-3">Contact</th>
            {activeTab === 'documents' ? (
              <th scope="col" className="px-4 py-3">Documents</th>
            ) : (
              <th scope="col" className="px-4 py-3">Login</th>
            )}
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {students.map((student) => (
            <tr key={student.id} className="transition-colors hover:bg-primary-soft/40">
              <td className="px-4 py-3.5">
                <button
                  type="button"
                  className="text-left font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  onClick={() => onSelect(student)}
                >
                  {student.name}
                </button>
                <span className="mt-1 block text-xs text-text-muted">
                  {student.admissionNumber} · ID {student.id}
                </span>
              </td>
              <td className="px-4 py-3.5">
                <span className="font-medium text-text-primary">{student.academicSummary.batchName ?? 'No active batch'}</span>
                <span className="mt-1 block text-xs text-text-muted">
                  {[student.academicSummary.courseName, student.academicSummary.academicYearName].filter(Boolean).join(' · ') || '—'}
                </span>
              </td>
              <td className="px-4 py-3.5">
                <span className="block text-text-primary">{student.personalInformation.phone ?? 'No phone'}</span>
                <span className="mt-1 block max-w-[190px] truncate text-xs text-text-muted" title={student.personalInformation.email ?? undefined}>
                  {student.personalInformation.email ?? 'No email'}
                </span>
              </td>
              <td className="px-4 py-3.5">
                {activeTab === 'documents' ? (
                  <span className="inline-flex items-center gap-1.5"><FileText className="h-4 w-4 text-primary" aria-hidden="true" />{student.documentCount}</span>
                ) : (
                  <Badge variant={student.login.status === 'active' ? 'success' : student.login.status === 'pending' ? 'warning' : 'neutral'}>
                    {student.login.status}
                  </Badge>
                )}
              </td>
              <td className="px-4 py-3.5">
                <Badge variant={statusVariant(student.status)}>{getStudentStatusMeta(student.status).label}</Badge>
              </td>
              <td className="px-4 py-3.5 text-right">
                <Button type="button" variant="outline" size="sm" onClick={() => onSelect(student)}>
                  {activeTab === 'documents' ? 'View documents' : 'View profile'}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StudentsPage() {
  useDocumentTitle('Student Management');
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = isStudentTab(searchParams.get('tab')) ? searchParams.get('tab') as StudentsTab : 'all';
  const search = searchParams.get('search') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const requestedStudentId = Number(searchParams.get('studentId'));
  const studentId = Number.isSafeInteger(requestedStudentId) && requestedStudentId > 0
    ? requestedStudentId
    : null;
  const apiConfigured = APP_CONFIG.isApiConfigured;

  const batchOptionsQuery = useStudentBatchOptions(apiConfigured);
  const yearOptionsQuery = useStudentAcademicYearOptions(apiConfigured);
  const query = React.useMemo<StudentListQuery>(() => ({
    search: search || undefined,
    status: activeTab === 'all' || activeTab === 'documents' ? undefined : activeTab,
    batchId: Number(searchParams.get('batchId')) || undefined,
    academicYearId: Number(searchParams.get('academicYearId')) || undefined,
    sortBy: (searchParams.get('sortBy') as StudentListQuery['sortBy']) || 'name',
    sortOrder: (searchParams.get('sortOrder') as StudentListQuery['sortOrder']) || 'asc',
    page,
    limit: PAGE_SIZE,
  }), [activeTab, page, search, searchParams]);
  const studentsQuery = useStudents(query, apiConfigured);
  const students = studentsQuery.data?.data ?? [];
  const meta = studentsQuery.data?.meta;

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const selectStudent = (student: StudentProfile) => {
    updateParams({ studentId: String(student.id) });
  };

  return (
    <PageContainer>
      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">Module 02 — Students</p>
        <PageHeader
          title="Student Management"
          description="Review student profiles, academic placement, guardian contacts, documents, access, and history."
          actions={
            <Button asChild variant="outline">
              <Link to="/admin/admissions"><UserRound className="h-4 w-4" aria-hidden="true" /> Register through Admissions</Link>
            </Button>
          }
        />
      </div>

      {!apiConfigured && (
        <InlineAlert variant="warning" title="Backend API URL is not configured">
          Set <code>VITE_API_BASE_URL=http://127.0.0.1:8787</code> in <code>frontend/.env.local</code> and restart Vite.
        </InlineAlert>
      )}

      <Tabs value={activeTab} onValueChange={(tab) => updateParams({ tab, page: null })}>
        <TabsList variant="underline" className="gap-5">
          <TabsTrigger value="all">All students</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="inactive">Inactive</TabsTrigger>
          <TabsTrigger value="graduated">Graduated</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>

        {VALID_TABS.map((tab) => (
          <TabsContent key={tab} value={tab} className="space-y-4">
            {tab === 'documents' && (
              <p className="rounded-control border border-border bg-white/70 px-4 py-3 text-sm text-text-secondary">
                Document records are loaded for an individual student because the backend exposes documents by student, not as a global document list.
              </p>
            )}
            <div className="flex flex-col gap-3 rounded-card border border-border bg-white/80 p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <label className="relative block w-full sm:max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                <Input
                  value={search}
                  onChange={(event) => updateParams({ search: event.target.value, page: null })}
                  placeholder="Search students"
                  aria-label="Search students"
                  className="pl-9"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor={`batch-${tab}`} className="sr-only">Filter by batch</label>
                <select
                  id={`batch-${tab}`}
                  value={searchParams.get('batchId') ?? ''}
                  onChange={(event) => updateParams({ batchId: event.target.value, page: null })}
                  className="h-10 max-w-[150px] rounded-control border border-border bg-white px-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                  aria-label="Filter by batch"
                >
                  <option value="">All batches</option>
                  {(batchOptionsQuery.data?.data ?? []).map((batch) => (
                    <option key={batch.id} value={batch.id}>{batch.name}</option>
                  ))}
                </select>
                <label htmlFor={`year-${tab}`} className="sr-only">Filter by academic year</label>
                <select
                  id={`year-${tab}`}
                  value={searchParams.get('academicYearId') ?? ''}
                  onChange={(event) => updateParams({ academicYearId: event.target.value, page: null })}
                  className="h-10 max-w-[150px] rounded-control border border-border bg-white px-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                  aria-label="Filter by academic year"
                >
                  <option value="">All academic years</option>
                  {(yearOptionsQuery.data?.data ?? []).map((year) => (
                    <option key={year.id} value={year.id}>{year.name}</option>
                  ))}
                </select>
                <label htmlFor={`sort-${tab}`} className="text-xs font-medium text-text-secondary">Sort by</label>
                <select
                  id={`sort-${tab}`}
                  value={query.sortBy}
                  onChange={(event) => updateParams({ sortBy: event.target.value, page: null })}
                  className="h-10 rounded-control border border-border bg-white px-3 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                >
                  <option value="name">Name</option>
                  <option value="admissionNumber">Admission number</option>
                  <option value="id">Student ID</option>
                  <option value="status">Status</option>
                </select>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={`Sort ${query.sortOrder === 'asc' ? 'descending' : 'ascending'}`}
                  onClick={() => updateParams({ sortOrder: query.sortOrder === 'asc' ? 'desc' : 'asc', page: null })}
                >
                  <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                </Button>
                <SlidersHorizontal className="hidden h-4 w-4 text-text-muted sm:block" aria-hidden="true" />
              </div>
            </div>

            {studentsQuery.isLoading ? (
              <TableSkeleton rows={5} columns={6} />
            ) : studentsQuery.isError ? (
              <ErrorState
                title="Unable to load students"
                description={getApiErrorMessage(studentsQuery.error, 'The student directory request failed.')}
                onRetry={() => void studentsQuery.refetch()}
              />
            ) : students.length === 0 ? (
              <div className="rounded-card border border-border bg-white">
                <EmptyState
                  title={search ? 'No matching students' : tab === 'documents' ? 'No student records to browse' : 'No students found'}
                  description={search ? 'Try another search term or clear the search field.' : 'The backend returned no student records for this view.'}
                  action={search ? <Button type="button" variant="outline" size="sm" onClick={() => updateParams({ search: null, page: null })}>Clear search</Button> : undefined}
                />
              </div>
            ) : (
              <>
                <StudentRows students={students} activeTab={tab} onSelect={selectStudent} />
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted">
                  <span>{meta?.total ?? students.length} student{(meta?.total ?? students.length) === 1 ? '' : 's'} · Page {meta?.page ?? page} of {Math.max(1, meta?.totalPages ?? 1)}</span>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={page <= 1 || studentsQuery.isFetching} onClick={() => updateParams({ page: String(page - 1) })}>Previous</Button>
                    <Button type="button" size="sm" variant="outline" disabled={page >= (meta?.totalPages ?? 1) || studentsQuery.isFetching} onClick={() => updateParams({ page: String(page + 1) })}>Next</Button>
                  </div>
                </div>
              </>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <StudentDetailsDrawer
        open={studentId !== null}
        onOpenChange={(isOpen) => { if (!isOpen) updateParams({ studentId: null }); }}
        studentId={studentId}
        apiConfigured={apiConfigured}
        onChanged={() => void studentsQuery.refetch()}
      />
    </PageContainer>
  );
}
