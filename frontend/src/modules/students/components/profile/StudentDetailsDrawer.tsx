import * as React from 'react';
import { BookOpen, FileText, History, KeyRound, Pencil, Plus, UserRound, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageLoader } from '@/components/feedback/Loading';
import { SideDrawer } from '@/components/modals/Overlays';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import {
  useStudent,
  useStudentAcademics,
  useStudentDocuments,
  useStudentGuardians,
  useStudentHistory,
  useStudentLogin,
} from '../../hooks/useStudents';
import {
  formatStudentDate,
  formatStudentDateTime,
  getApiErrorMessage,
  getStudentStatusMeta,
} from '../shared/studentsFormatters';
import { StudentActionDrawer, type StudentAction } from './StudentActionDrawer';
import type {
  StudentDocument,
  StudentGuardian,
} from '../../types/students.types';

interface StudentDetailsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: number | null;
  apiConfigured: boolean;
  onChanged: () => void;
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-text-primary">{value || '—'}</dd>
    </div>
  );
}

function statusVariant(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  const tone = getStudentStatusMeta(status).tone;
  return tone === 'success' || tone === 'warning' || tone === 'danger' || tone === 'info'
    ? tone
    : 'neutral';
}

export function StudentDetailsDrawer({
  open,
  onOpenChange,
  studentId,
  apiConfigured,
  onChanged,
}: StudentDetailsDrawerProps) {
  const [section, setSection] = React.useState('profile');
  const [historyPage, setHistoryPage] = React.useState(1);
  const [action, setAction] = React.useState<StudentAction | null>(null);
  const [selectedGuardian, setSelectedGuardian] = React.useState<StudentGuardian | undefined>();
  const [selectedDocument, setSelectedDocument] = React.useState<StudentDocument | undefined>();
  const [transferEnrollmentId, setTransferEnrollmentId] = React.useState<number | undefined>();
  const studentQuery = useStudent(studentId, open && apiConfigured);
  const academicsQuery = useStudentAcademics(studentId, open && apiConfigured && section === 'academics');
  const guardiansQuery = useStudentGuardians(studentId, open && apiConfigured && section === 'guardians');
  const documentsQuery = useStudentDocuments(studentId, open && apiConfigured && section === 'documents');
  const loginQuery = useStudentLogin(studentId, open && apiConfigured && section === 'login');
  const historyQuery = useStudentHistory(
    studentId,
    { page: historyPage, limit: 10 },
    open && apiConfigured && section === 'history',
  );

  const student = studentQuery.data?.data;
  const guardians = guardiansQuery.data?.data.items ?? student?.guardians ?? [];
  const documents = documentsQuery.data?.data ?? student?.documents ?? [];
  const academics = academicsQuery.data?.data ?? student?.academicRecords ?? [];
  const login = loginQuery.data?.data ?? student?.login;

  const openAction = (
    nextAction: StudentAction,
    options?: {
      guardian?: StudentGuardian;
      document?: StudentDocument;
      enrollmentId?: number;
    },
  ) => {
    setSelectedGuardian(options?.guardian);
    setSelectedDocument(options?.document);
    setTransferEnrollmentId(options?.enrollmentId);
    setAction(nextAction);
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={onOpenChange}
        size="summary"
        title={student ? student.name : 'Student profile'}
        description={student ? `${student.admissionNumber} · Student ID ${student.id}` : undefined}
      >
        {!apiConfigured ? (
          <ErrorState title="Backend API URL is not configured" description="Set VITE_API_BASE_URL in frontend/.env.local and restart Vite." />
        ) : studentQuery.isLoading ? (
          <PageLoader message="Loading student profile..." />
        ) : studentQuery.isError ? (
          <ErrorState
            title="Unable to load student profile"
            description={getApiErrorMessage(studentQuery.error, 'The student details could not be loaded.')}
            onRetry={() => void studentQuery.refetch()}
          />
        ) : !student ? (
          <EmptyState title="Student not found" description="The selected student may have been removed or is not accessible to this account." />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-white/80 p-4">
              <div>
                <p className="font-semibold text-text-primary">{student.name}</p>
                <p className="mt-1 text-xs text-text-muted">Admission no. {student.admissionNumber}</p>
              </div>
              <Badge variant={statusVariant(student.status)}>{getStudentStatusMeta(student.status).label}</Badge>
            </div>

            <Tabs value={section} onValueChange={setSection}>
              <TabsList variant="underline" className="gap-4">
                <TabsTrigger value="profile"><UserRound className="mr-1.5 h-4 w-4" />Profile</TabsTrigger>
                <TabsTrigger value="academics"><BookOpen className="mr-1.5 h-4 w-4" />Academics</TabsTrigger>
                <TabsTrigger value="guardians"><Users className="mr-1.5 h-4 w-4" />Guardians</TabsTrigger>
                <TabsTrigger value="documents"><FileText className="mr-1.5 h-4 w-4" />Documents</TabsTrigger>
                <TabsTrigger value="history"><History className="mr-1.5 h-4 w-4" />History</TabsTrigger>
                <TabsTrigger value="login"><KeyRound className="mr-1.5 h-4 w-4" />Login</TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="space-y-5">
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-text-primary">Personal information</h3>
                    <Button type="button" size="sm" variant="outline" onClick={() => openAction('profile')}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                  </div>
                  <dl className="grid grid-cols-1 gap-4 rounded-card border border-border bg-white p-4 sm:grid-cols-2">
                    <Detail label="Full name" value={student.personalInformation.fullName} />
                    <Detail label="Email" value={student.personalInformation.email} />
                    <Detail label="Phone" value={student.personalInformation.phone} />
                    <Detail label="School" value={student.personalInformation.school} />
                    <Detail label="Board" value={student.personalInformation.board} />
                    <Detail label="Primary WhatsApp number" value={student.primaryWhatsappNumber} />
                    <Detail label="WhatsApp notifications" value={student.whatsappNotificationsEnabled ? 'Enabled by verified consent' : 'Not enabled'} />
                    <Detail label="Documents" value={student.documentCount} />
                  </dl>
                </section>

                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-text-primary">Student status</h3>
                    <Button type="button" size="sm" variant="outline" onClick={() => openAction('status')}>
                      Change status
                    </Button>
                  </div>
                  <p className="text-sm text-text-secondary">
                    Current status: <Badge variant={statusVariant(student.status)}>{getStudentStatusMeta(student.status).label}</Badge>
                  </p>
                </section>

                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-text-primary">Current academic placement</h3>
                    <Button type="button" size="sm" variant="outline" onClick={() => openAction('assign')}>
                      <Plus className="h-3.5 w-3.5" /> Assign batch
                    </Button>
                  </div>
                  <dl className="grid grid-cols-1 gap-4 rounded-card border border-border bg-white p-4 sm:grid-cols-2">
                    <Detail label="Batch" value={student.academicSummary.batchName} />
                    <Detail label="Course" value={student.academicSummary.courseName} />
                    <Detail label="Academic year" value={student.academicSummary.academicYearName} />
                  </dl>
                  {academics.some((record) => record.status === 'active') && (
                    <div className="flex flex-wrap gap-2">
                      {academics.filter((record) => record.status === 'active').map((record) => (
                        <Button
                          key={record.enrollment_id}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openAction('transfer', { enrollmentId: record.enrollment_id })}
                        >
                          Transfer active enrollment #{record.enrollment_id}
                        </Button>
                      ))}
                    </div>
                  )}
                  <Button type="button" variant="destructive" size="sm" onClick={() => openAction('withdraw')}>
                    Withdraw student
                  </Button>
                </section>
              </TabsContent>

              <TabsContent value="academics">
                {academicsQuery.isLoading ? <PageLoader message="Loading academic history..." /> :
                  academicsQuery.isError ? <ErrorState title="Unable to load academic records" description={getApiErrorMessage(academicsQuery.error, 'Request failed.')} onRetry={() => void academicsQuery.refetch()} /> :
                    academics.length === 0 ? <EmptyState title="No academic records" description="No enrollment history is available for this student." /> :
                      <div className="overflow-x-auto rounded-card border border-border bg-white">
                        <table className="w-full min-w-[640px] text-left text-[13px]">
                          <thead className="bg-surface-subtle text-text-secondary"><tr><th className="px-4 py-3">Batch / course</th><th className="px-4 py-3">Academic year</th><th className="px-4 py-3">Dates</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr></thead>
                          <tbody className="divide-y divide-divider">{academics.map((record) => (
                            <tr key={record.enrollment_id}>
                              <td className="px-4 py-3 font-medium text-text-primary">{record.batch_name}<span className="block text-xs font-normal text-text-muted">{record.course_name} · {record.branch_name}</span></td>
                              <td className="px-4 py-3">{record.academic_year_name}</td>
                              <td className="px-4 py-3">{formatStudentDate(record.start_date)} – {formatStudentDate(record.end_date)}</td>
                              <td className="px-4 py-3"><Badge variant={statusVariant(record.status)}>{record.status}</Badge></td>
                              <td className="px-4 py-3">{record.status === 'active' && <Button type="button" size="sm" variant="outline" onClick={() => openAction('transfer', { enrollmentId: record.enrollment_id })}>Transfer</Button>}</td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>}
              </TabsContent>

              <TabsContent value="guardians" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-text-primary">Parent and guardian contacts</h3>
                  <Button type="button" size="sm" onClick={() => openAction('guardian-add')}><Plus className="h-3.5 w-3.5" /> Add guardian</Button>
                </div>
                {guardiansQuery.isLoading ? <PageLoader message="Loading guardian contacts..." /> :
                  guardiansQuery.isError ? <ErrorState title="Unable to load guardian contacts" description={getApiErrorMessage(guardiansQuery.error, 'Request failed.')} onRetry={() => void guardiansQuery.refetch()} /> :
                    guardians.length === 0 ? <EmptyState title="No guardian contacts" description="No guardian information is currently linked to this student." /> :
                      <div className="space-y-3">{guardians.map((guardian) => (
                        <div key={guardian.id} className="rounded-card border border-border bg-white p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-text-primary">{guardian.name} {guardian.isPrimary && <Badge variant="success">Primary</Badge>}</p>
                              <p className="mt-1 text-xs text-text-muted">{guardian.relationship}</p>
                            </div>
                            <Button type="button" size="sm" variant="outline" onClick={() => openAction('guardian-edit', { guardian })}>Edit</Button>
                          </div>
                          <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                            <Detail label="Phone" value={guardian.phone} />
                            <Detail label="Email" value={guardian.email} />
                            <Detail label="WhatsApp consent" value={guardian.whatsappOptIn ? 'Opted in' : 'Not opted in'} />
                            <Detail label="Verified at" value={formatStudentDateTime(guardian.verifiedAt)} />
                          </dl>
                        </div>
                      ))}</div>}
                <p className="text-xs text-text-muted">Only the designated primary contact is used for notification eligibility. No message is sent from this screen.</p>
              </TabsContent>

              <TabsContent value="documents" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-text-primary">Document metadata</h3>
                  <Button type="button" size="sm" onClick={() => openAction('document-add')}><Plus className="h-3.5 w-3.5" /> Add metadata</Button>
                </div>
                {documentsQuery.isLoading ? <PageLoader message="Loading student documents..." /> :
                  documentsQuery.isError ? <ErrorState title="Unable to load documents" description={getApiErrorMessage(documentsQuery.error, 'Request failed.')} onRetry={() => void documentsQuery.refetch()} /> :
                    documents.length === 0 ? <EmptyState title="No document metadata" description="No document records are linked to this student." /> :
                      <div className="overflow-x-auto rounded-card border border-border bg-white">
                        <table className="w-full min-w-[520px] text-left text-[13px]">
                          <thead className="bg-surface-subtle text-text-secondary"><tr><th className="px-4 py-3">Type</th><th className="px-4 py-3">Stored reference</th><th className="px-4 py-3">Added</th><th className="px-4 py-3">Action</th></tr></thead>
                          <tbody className="divide-y divide-divider">{documents.map((doc) => (
                            <tr key={doc.id}>
                              <td className="px-4 py-3 font-medium text-text-primary">{doc.document_type}</td>
                              <td className="max-w-[220px] truncate px-4 py-3" title={doc.object_key}>{doc.object_key}</td>
                              <td className="px-4 py-3">{formatStudentDateTime(doc.uploaded_at)}</td>
                              <td className="px-4 py-3"><Button type="button" variant="destructive" size="sm" onClick={() => openAction('document-delete', { document: doc })}>Delete</Button></td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>}
                <p className="text-xs text-text-muted">These records contain metadata and a stored object reference; this backend does not upload or verify file contents.</p>
              </TabsContent>

              <TabsContent value="history" className="space-y-4">
                {historyQuery.isLoading ? <PageLoader message="Loading student history..." /> :
                  historyQuery.isError ? <ErrorState title="Unable to load history" description={getApiErrorMessage(historyQuery.error, 'Request failed.')} onRetry={() => void historyQuery.refetch()} /> :
                    (historyQuery.data?.data.length ?? 0) === 0 ? <EmptyState title="No history events" description="No timeline events are available for this student." /> :
                      <ol className="space-y-3">{historyQuery.data?.data.map((event) => (
                        <li key={`${event.event_type}-${event.event_id}`} className="rounded-card border border-border bg-white p-4">
                          <div className="flex flex-wrap justify-between gap-2"><p className="font-medium text-text-primary">{event.description}</p><time className="text-xs text-text-muted">{formatStudentDateTime(event.occurred_at)}</time></div>
                          <p className="mt-1 text-xs text-text-muted">{event.event_type} · {event.actor_name ?? 'System'}{event.reason ? ` · ${event.reason}` : ''}</p>
                        </li>
                      ))}</ol>}
                {(historyQuery.data?.meta.totalPages ?? 1) > 1 && (
                  <div className="flex items-center justify-between">
                    <Button type="button" size="sm" variant="outline" disabled={historyPage <= 1} onClick={() => setHistoryPage((page) => page - 1)}>Previous</Button>
                    <span className="text-xs text-text-muted">Page {historyPage} of {historyQuery.data?.meta.totalPages}</span>
                    <Button type="button" size="sm" variant="outline" disabled={historyPage >= (historyQuery.data?.meta.totalPages ?? 1)} onClick={() => setHistoryPage((page) => page + 1)}>Next</Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="login" className="space-y-4">
                {loginQuery.isLoading ? <PageLoader message="Loading login status..." /> :
                  loginQuery.isError ? <ErrorState title="Unable to load login status" description={getApiErrorMessage(loginQuery.error, 'Request failed.')} onRetry={() => void loginQuery.refetch()} /> :
                    login ? (
                      <section className="space-y-4 rounded-card border border-border bg-white p-4">
                        <dl className="grid gap-4 sm:grid-cols-2">
                          <Detail label="Login status" value={<Badge variant={statusVariant(login.status)}>{getStudentStatusMeta(login.status).label}</Badge>} />
                          <Detail label="Last login" value={formatStudentDateTime(login.lastLoginAt)} />
                          <Detail label="Account created" value={formatStudentDateTime(login.createdAt)} />
                        </dl>
                        <Button type="button" size="sm" variant="outline" onClick={() => openAction('login')}>Change login status</Button>
                      </section>
                    ) : <EmptyState title="Login details unavailable" />}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </SideDrawer>

      {action && student && (
        <StudentActionDrawer
          key={`${action}-${selectedGuardian?.id ?? ''}-${selectedDocument?.id ?? ''}-${transferEnrollmentId ?? ''}`}
          open={Boolean(action)}
          onOpenChange={(isOpen) => { if (!isOpen) setAction(null); }}
          action={action}
          studentId={student.id}
          studentName={student.name}
          guardian={selectedGuardian}
          document={selectedDocument}
          enrollmentId={transferEnrollmentId}
          initialProfile={student.personalInformation}
          initialStatus={student.status}
          initialLoginStatus={student.login.status}
          onCompleted={() => {
            onChanged();
            void studentQuery.refetch();
            void academicsQuery.refetch();
            void guardiansQuery.refetch();
            void documentsQuery.refetch();
            void loginQuery.refetch();
          }}
        />
      )}
    </>
  );
}
