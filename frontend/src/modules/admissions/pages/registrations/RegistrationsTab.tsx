import * as React from 'react';
import { Eye, Plus } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { SearchInput } from '@/components/tables/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useRegistrations } from '../../hooks/useAdmissions';
import type { UserAccountStatus } from '../../types/admissions.types';
import { humanizeLabel, userStatusTone } from '../../components/shared/admissionsFormatters';
import { GuardianFormDrawer } from '../../components/registrations/GuardianFormDrawer';
import { RegistrationDetailsDrawer } from '../../components/registrations/RegistrationDetailsDrawer';
import { RegistrationFormDrawer } from '../../components/registrations/RegistrationFormDrawer';
import styles from '../AdmissionsPage.module.css';

export function RegistrationsTab({ apiConfigured }: { apiConfigured: boolean }) {
  const [search, setSearch] = React.useState('');
  const [userStatus, setUserStatus] = React.useState<UserAccountStatus | undefined>();
  const [page, setPage] = React.useState(1);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [selectedStudentId, setSelectedStudentId] = React.useState<number | null>(null);
  const [guardianStudentId, setGuardianStudentId] = React.useState<number | null>(null);

  const { data, isLoading, isError, error, refetch } = useRegistrations(
    { search: search.trim() || undefined, userStatus, page, limit: 10 },
    apiConfigured,
  );

  const items = data?.data ?? [];
  const meta = data?.meta ?? {};
  const totalPages = meta.totalPages ?? 1;

  return (
    <div className={styles.section}>
      <div className={styles.glassCard}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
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
              placeholder="Search name, admission no, email..."
            />
            {(
              [
                [undefined, 'All Logins'],
                ['pending', 'Pending'],
                ['active', 'Active'],
                ['inactive', 'Inactive'],
              ] as const
            ).map(([val, label]) => (
              <Button
                key={label}
                type="button"
                size="sm"
                variant={userStatus === val ? 'primary' : 'outline'}
                onClick={() => {
                  setUserStatus(val);
                  setPage(1);
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className={styles.toolbarRight}>
            <Button
              type="button"
              size="sm"
              disabled={!apiConfigured}
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Register Student
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={5} columns={6} />
          </div>
        ) : isError ? (
          <div className="p-4">
            <ErrorState
              title="Unable to load registrations"
              description={
                error && typeof error === 'object' && 'message' in error
                  ? String((error as { message: string }).message)
                  : undefined
              }
              onRetry={() => void refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No student registrations found"
            description="Register a new student or adjust search filters."
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Admission No</th>
                    <th>Student</th>
                    <th>Primary Guardian</th>
                    <th>Active Batch</th>
                    <th>Docs</th>
                    <th>Login</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((s) => (
                    <tr key={s.id}>
                      <td className={styles.mono}>#{s.id}</td>
                      <td className={styles.mono}>{s.admission_number}</td>
                      <td>
                        <div className="font-medium">{s.name}</div>
                        <div className={styles.muted}>{s.user_email ?? 'No email'}</div>
                      </td>
                      <td>
                        <div>{s.primary_guardian_name ?? '—'}</div>
                        <div className={styles.muted}>{s.primary_guardian_phone ?? ''}</div>
                      </td>
                      <td>{s.active_batch_name ?? 'Unallocated'}</td>
                      <td className={styles.mono}>{s.document_count}</td>
                      <td>
                        <Badge variant={userStatusTone(s.user_status)}>
                          {humanizeLabel(s.user_status)}
                        </Badge>
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`View student ${s.id}`}
                            onClick={() => setSelectedStudentId(s.id)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.pagination}>
              <span>
                Page {meta.page ?? page} of {Math.max(1, totalPages)} ({meta.total ?? items.length}{' '}
                total)
              </span>
              <div className={styles.paginationBtns}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <RegistrationFormDrawer open={createOpen} onOpenChange={setCreateOpen} />
      <RegistrationDetailsDrawer
        studentId={selectedStudentId}
        open={selectedStudentId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedStudentId(null);
        }}
        onAddGuardian={(id) => {
          setSelectedStudentId(null);
          setGuardianStudentId(id);
        }}
      />
      <GuardianFormDrawer
        studentId={guardianStudentId}
        open={guardianStudentId !== null}
        onOpenChange={(open) => {
          if (!open) setGuardianStudentId(null);
        }}
      />
    </div>
  );
}
