import * as React from 'react';
import { Eye, Filter, Plus } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { SearchInput } from '@/components/tables/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAdmissionForms } from '../../hooks/useAdmissions';
import type {
  AdmissionForm,
  AdmissionFormDetail,
  AdmissionStatus,
  ListAdmissionFormsQuery,
} from '../../types/admissions.types';
import {
  admissionStatusTone,
  formatIstDateTime,
  humanizeLabel,
} from '../../components/shared/admissionsFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { AdmissionDetailsDrawer } from '../../components/forms/AdmissionDetailsDrawer';
import { AdmissionFormDrawer } from '../../components/forms/AdmissionFormDrawer';
import { ConfirmAdmissionDialog } from '../../components/forms/ConfirmAdmissionDialog';
import styles from '../AdmissionsPage.module.css';

interface FormsTabProps {
  apiConfigured: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}

export function FormsTab({
  apiConfigured,
  createOpen,
  onCreateOpenChange,
}: FormsTabProps) {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [filters, setFilters] = React.useState<ListAdmissionFormsQuery>({});
  const [draft, setDraft] = React.useState<ListAdmissionFormsQuery>({});
  const [filterOpen, setFilterOpen] = React.useState(false);

  const [editing, setEditing] = React.useState<AdmissionForm | null>(null);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [confirmTarget, setConfirmTarget] = React.useState<AdmissionFormDetail | null>(null);
  const [confirmAction, setConfirmAction] = React.useState<'confirm' | 'cancel' | null>(null);

  const query: ListAdmissionFormsQuery = {
    ...filters,
    search: search.trim() || undefined,
    page,
    limit: 10,
  };
  const { data, isLoading, isError, error, refetch } = useAdmissionForms(query, apiConfigured);

  const items = data?.data ?? [];
  const meta = data?.meta ?? {};
  const totalPages = meta.totalPages ?? 1;

  const chips: ActiveFilterChip[] = [];
  if (filters.status) {
    chips.push({
      key: 'status',
      label: 'Status',
      value: humanizeLabel(filters.status),
      onRemove: () => {
        setFilters((p) => ({ ...p, status: undefined }));
        setPage(1);
      },
    });
  }
  if (filters.batchId) {
    chips.push({
      key: 'batchId',
      label: 'Batch ID',
      value: String(filters.batchId),
      onRemove: () => {
        setFilters((p) => ({ ...p, batchId: undefined }));
        setPage(1);
      },
    });
  }
  if (filters.courseId) {
    chips.push({
      key: 'courseId',
      label: 'Course ID',
      value: String(filters.courseId),
      onRemove: () => {
        setFilters((p) => ({ ...p, courseId: undefined }));
        setPage(1);
      },
    });
  }
  if (filters.studentId) {
    chips.push({
      key: 'studentId',
      label: 'Student ID',
      value: String(filters.studentId),
      onRemove: () => {
        setFilters((p) => ({ ...p, studentId: undefined }));
        setPage(1);
      },
    });
  }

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
              placeholder="Search student, admission no, batch..."
            />
          </div>
          <div className={styles.toolbarRight}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft(filters);
                setFilterOpen(true);
              }}
            >
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filters
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!apiConfigured}
              onClick={() => {
                setEditing(null);
                onCreateOpenChange(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Admission Form
            </Button>
          </div>
        </div>

        <div className={styles.statusStrip}>
          {(
            [
              ['', 'All'],
              ['pending', 'Pending'],
              ['approved', 'Approved'],
              ['rejected', 'Rejected'],
            ] as const
          ).map(([val, label]) => (
            <Button
              key={label}
              type="button"
              size="sm"
              variant={(filters.status ?? '') === val ? 'primary' : 'outline'}
              onClick={() => {
                setFilters((p) => ({
                  ...p,
                  status: (val || undefined) as AdmissionStatus | undefined,
                }));
                setPage(1);
              }}
            >
              {label}
            </Button>
          ))}
        </div>

        {chips.length > 0 && (
          <div className="px-4 py-2 border-b border-divider">
            <FilterChips
              chips={chips}
              onClearAll={() => {
                setFilters({});
                setPage(1);
              }}
            />
          </div>
        )}

        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={5} columns={7} />
          </div>
        ) : isError ? (
          <div className="p-4">
            <ErrorState
              title="Unable to load admission forms"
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
            title="No admission forms found"
            description="Submit a new admission form or adjust active filters."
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
                    <th>Batch &amp; Course</th>
                    <th>Docs</th>
                    <th>Status</th>
                    <th>Admitted At (IST)</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((form) => (
                    <tr key={form.id}>
                      <td className={styles.mono}>#{form.id}</td>
                      <td className={styles.mono}>{form.admission_number}</td>
                      <td>
                        <div className="font-medium">{form.student_name}</div>
                        <div className={styles.muted}>
                          {form.primary_guardian_name ?? 'No primary guardian'}
                        </div>
                      </td>
                      <td>
                        <div>{form.batch_name}</div>
                        <div className={styles.muted}>{form.course_name}</div>
                      </td>
                      <td className={styles.mono}>{form.document_count}</td>
                      <td>
                        <Badge variant={admissionStatusTone(form.status)}>
                          {humanizeLabel(form.status)}
                        </Badge>
                      </td>
                      <td className={styles.muted}>{formatIstDateTime(form.admitted_at)}</td>
                      <td>
                        <div className={styles.actionsCell}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`View admission form ${form.id}`}
                            onClick={() => setSelectedId(form.id)}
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

      <FilterDrawer
        open={filterOpen}
        onOpenChange={setFilterOpen}
        onApply={() => {
          setFilters(draft);
          setPage(1);
          setFilterOpen(false);
        }}
        onReset={() => {
          setDraft({});
          setFilters({});
          setPage(1);
          setFilterOpen(false);
        }}
      >
        <FormField id="f-form-status" label="Status">
          <select
            id="f-form-status"
            className={styles.nativeSelect}
            value={draft.status ?? ''}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                status: (e.target.value || undefined) as AdmissionStatus | undefined,
              }))
            }
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </FormField>
        <FormField id="f-form-batch" label="Batch ID">
          <Input
            id="f-form-batch"
            type="number"
            min={1}
            value={draft.batchId ?? ''}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                batchId: e.target.value ? Number(e.target.value) : undefined,
              }))
            }
          />
        </FormField>
        <FormField id="f-form-course" label="Course ID">
          <Input
            id="f-form-course"
            type="number"
            min={1}
            value={draft.courseId ?? ''}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                courseId: e.target.value ? Number(e.target.value) : undefined,
              }))
            }
          />
        </FormField>
        <FormField id="f-form-student" label="Student ID">
          <Input
            id="f-form-student"
            type="number"
            min={1}
            value={draft.studentId ?? ''}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                studentId: e.target.value ? Number(e.target.value) : undefined,
              }))
            }
          />
        </FormField>
      </FilterDrawer>

      <AdmissionFormDrawer
        open={createOpen}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
          onCreateOpenChange(open);
        }}
        editing={editing}
      />

      <AdmissionDetailsDrawer
        admissionId={selectedId}
        open={selectedId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        onEdit={(adm) => {
          setSelectedId(null);
          setEditing(adm);
          onCreateOpenChange(true);
        }}
        onConfirmAction={(adm, action) => {
          setSelectedId(null);
          setConfirmTarget(adm);
          setConfirmAction(action);
        }}
      />

      <ConfirmAdmissionDialog
        admission={confirmTarget}
        action={confirmAction}
        open={confirmTarget !== null && confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmTarget(null);
            setConfirmAction(null);
          }
        }}
      />
    </div>
  );
}
