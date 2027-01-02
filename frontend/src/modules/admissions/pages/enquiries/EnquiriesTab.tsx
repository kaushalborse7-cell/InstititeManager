import * as React from 'react';
import { Eye, Filter, Pencil, Plus, XCircle } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { ConfirmDialog } from '@/components/modals/Overlays';
import { SearchInput } from '@/components/tables/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useCloseEnquiry, useEnquiries } from '../../hooks/useAdmissions';
import type { Enquiry, EnquiryStatus, ListEnquiriesQuery } from '../../types/admissions.types';
import { enquiryStatusTone, formatIstDateTime, humanizeLabel } from '../../components/shared/admissionsFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { EnquiryDetailsDrawer } from '../../components/enquiries/EnquiryDetailsDrawer';
import { EnquiryFormDrawer } from '../../components/enquiries/EnquiryFormDrawer';
import styles from '../AdmissionsPage.module.css';

interface EnquiriesTabProps {
  apiConfigured: boolean;
  onScheduleFollowup: (enquiryId: number) => void;
  onBookDemo: (enquiryId: number) => void;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}

export function EnquiriesTab({
  apiConfigured,
  onScheduleFollowup,
  onBookDemo,
  createOpen,
  onCreateOpenChange,
}: EnquiriesTabProps) {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [filters, setFilters] = React.useState<ListEnquiriesQuery>({});
  const [draft, setDraft] = React.useState<ListEnquiriesQuery>({});
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Enquiry | null>(null);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [closing, setClosing] = React.useState<Enquiry | null>(null);

  const query: ListEnquiriesQuery = {
    ...filters,
    search: search.trim() || undefined,
    page,
    limit: 10,
  };
  const { data, isLoading, isError, error, refetch } = useEnquiries(query, apiConfigured);
  const closeMut = useCloseEnquiry();

  const items = data?.data.items ?? [];
  const counts = data?.data.statusCounts;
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
  if (filters.source) {
    chips.push({
      key: 'source',
      label: 'Source',
      value: filters.source,
      onRemove: () => {
        setFilters((p) => ({ ...p, source: undefined }));
        setPage(1);
      },
    });
  }

  const handleCloseConfirm = async () => {
    if (!closing) return;
    try {
      await closeMut.mutateAsync({ enquiryId: closing.id, reason: 'Closed by admin' });
      notifySuccess('Enquiry closed', `Enquiry #${closing.id} marked as closed.`);
    } catch (err) {
      notifyError('Failed to close enquiry', err);
    } finally {
      setClosing(null);
    }
  };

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
              placeholder="Search enquiries by name, course, source..."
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
              New Enquiry
            </Button>
          </div>
        </div>

        {counts && (
          <div className={styles.statusStrip}>
            {(
              [
                ['', `All (${counts.total})`],
                ['new', `New (${counts.new})`],
                ['contacted', `Contacted (${counts.contacted})`],
                ['demo', `Demo (${counts.demo})`],
                ['converted', `Converted (${counts.converted})`],
                ['closed', `Closed (${counts.closed})`],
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
                    status: (val || undefined) as EnquiryStatus | undefined,
                  }));
                  setPage(1);
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        )}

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
            <TableSkeleton rows={5} columns={6} />
          </div>
        ) : isError ? (
          <div className="p-4">
            <ErrorState
              title="Unable to load enquiries"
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
            title="No admission enquiries found"
            description="Adjust filters or create a new admission enquiry to get started."
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Applicant</th>
                    <th>Course &amp; Branch</th>
                    <th>Source</th>
                    <th>Activity</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((enq) => (
                    <tr key={enq.id}>
                      <td className={styles.mono}>#{enq.id}</td>
                      <td className="font-medium">{enq.name}</td>
                      <td>
                        <div>{enq.course_name}</div>
                        <div className={styles.muted}>{enq.branch_name}</div>
                      </td>
                      <td>{humanizeLabel(enq.source)}</td>
                      <td className={styles.muted}>
                        {enq.followup_count} follow-up{enq.followup_count === 1 ? '' : 's'} ·{' '}
                        {enq.demo_count} demo{enq.demo_count === 1 ? '' : 's'}
                      </td>
                      <td>
                        <Badge variant={enquiryStatusTone(enq.status)}>
                          {humanizeLabel(enq.status)}
                        </Badge>
                      </td>
                      <td className={styles.muted}>{formatIstDateTime(enq.created_at)}</td>
                      <td>
                        <div className={styles.actionsCell}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`View enquiry ${enq.id}`}
                            onClick={() => setSelectedId(enq.id)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          {enq.status !== 'closed' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit enquiry ${enq.id}`}
                              onClick={() => {
                                setEditing(enq);
                                onCreateOpenChange(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          )}
                          {enq.status !== 'closed' && enq.status !== 'converted' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Close enquiry ${enq.id}`}
                              onClick={() => setClosing(enq)}
                            >
                              <XCircle className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                            </Button>
                          )}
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
        <FormField id="f-enq-status" label="Status">
          <select
            id="f-enq-status"
            className={styles.nativeSelect}
            value={draft.status ?? ''}
            onChange={(e) =>
              setDraft((p) => ({ ...p, status: (e.target.value || undefined) as EnquiryStatus | undefined }))
            }
          >
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="demo">Demo</option>
            <option value="converted">Converted</option>
            <option value="closed">Closed</option>
          </select>
        </FormField>
        <FormField id="f-enq-course" label="Course ID">
          <Input
            id="f-enq-course"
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
        <FormField id="f-enq-source" label="Source">
          <Input
            id="f-enq-source"
            value={draft.source ?? ''}
            placeholder="website, referral, walk-in"
            onChange={(e) => setDraft((p) => ({ ...p, source: e.target.value || undefined }))}
          />
        </FormField>
      </FilterDrawer>

      <EnquiryFormDrawer open={createOpen} onOpenChange={onCreateOpenChange} editing={editing} />
      <EnquiryDetailsDrawer
        enquiryId={selectedId}
        open={selectedId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        onScheduleFollowup={(id) => {
          setSelectedId(null);
          onScheduleFollowup(id);
        }}
        onBookDemo={(id) => {
          setSelectedId(null);
          onBookDemo(id);
        }}
      />
      <ConfirmDialog
        open={closing !== null}
        onOpenChange={(open) => {
          if (!open) setClosing(null);
        }}
        destructive
        title="Close Admission Enquiry?"
        description={`Closing enquiry #${closing?.id} (${closing?.name}) will cancel all pending follow-ups. History will be preserved.`}
        confirmLabel="Close Enquiry"
        onConfirm={() => void handleCloseConfirm()}
      />
    </div>
  );
}
