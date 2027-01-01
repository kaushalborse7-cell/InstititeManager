import * as React from 'react';
import { Archive, BarChart3, Send } from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal, SideDrawer } from '@/components/modals/Overlays';
import { DataTable, SearchInput, TableToolbar, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import {
  useArchiveNotice,
  useCreateNotice,
  useNoticeProgress,
  useNotices,
  usePublishNotice,
} from '../../hooks/useCommunication';
import type { NoticeAudienceType, NoticeStatus, NoticeSummaryItem } from '../../types/communication.types';

interface NoticesTabProps {
  apiConfigured: boolean;
  isAdmin: boolean;
  canWrite: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}

function toneForNotice(status: NoticeStatus): 'success' | 'warning' | 'neutral' {
  if (status === 'published') return 'success';
  if (status === 'draft') return 'warning';
  return 'neutral';
}

export function NoticesTab({
  apiConfigured,
  isAdmin,
  canWrite,
  createOpen,
  onCreateOpenChange,
}: NoticesTabProps) {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | NoticeStatus>('all');
  const [page, setPage] = React.useState(1);
  const [progressNoticeId, setProgressNoticeId] = React.useState<number | null>(null);

  // Create form state
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [audienceType, setAudienceType] = React.useState<NoticeAudienceType>('batch');
  const [batchIdsInput, setBatchIdsInput] = React.useState('1');

  const noticesQuery = useNotices(apiConfigured, {
    status: statusFilter === 'all' ? undefined : statusFilter,
    search: search.trim() || undefined,
    page,
    limit: 10,
  });

  const progressQuery = useNoticeProgress(progressNoticeId, apiConfigured);
  const createMutation = useCreateNotice();
  const publishMutation = usePublishNotice();
  const archiveMutation = useArchiveNotice();

  const columns: DataTableColumn<Omit<NoticeSummaryItem, 'id'> & { id: string }>[] = [
    {
      key: 'title',
      header: 'Announcement',
      render: (r) => (
        <div className="max-w-md">
          <p className="text-[13px] font-semibold text-text-primary">{r.title}</p>
          <p className="truncate text-xs text-text-muted">{r.body}</p>
        </div>
      ),
    },
    {
      key: 'audienceType',
      header: 'Audience',
      render: (r) => (
        <span className="text-xs text-text-secondary">
          {r.audienceType === 'all_active'
            ? 'All Active Students'
            : r.batchNames.length > 0
              ? r.batchNames.join(', ')
              : `Batches: ${r.batchIds.join(', ')}`}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge label={r.status} tone={toneForNotice(r.status)} />,
    },
    {
      key: 'publishedAt',
      header: 'Published',
      render: (r) => (
        <span className="text-xs text-text-muted tabular-nums">
          {r.publishedAt ? r.publishedAt.slice(0, 10) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) =>
        canWrite ? (
          <div className="flex justify-end gap-1.5">
            {r.status === 'draft' && (
              <Button
                size="sm"
                disabled={publishMutation.isPending}
                onClick={() => publishMutation.mutate({ noticeId: Number(r.id) })}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Publish
              </Button>
            )}
            {r.status === 'published' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setProgressNoticeId(Number(r.id))}
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Progress
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={archiveMutation.isPending}
                  onClick={() => archiveMutation.mutate(Number(r.id))}
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </>
            )}
          </div>
        ) : (
          <span className="text-xs text-text-muted">{r.authorName}</span>
        ),
    },
  ];

  const rows = (noticesQuery.data?.data ?? []).map((n) => ({ ...n, id: String(n.id) }));
  const meta = noticesQuery.data?.meta;
  const progress = progressQuery.data?.data;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBatches = batchIdsInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);

    createMutation.mutate(
      {
        title: title.trim(),
        body: body.trim(),
        audienceType,
        batchIds: audienceType === 'batch' ? parsedBatches : undefined,
      },
      {
        onSuccess: () => {
          setTitle('');
          setBody('');
          onCreateOpenChange(false);
        },
      },
    );
  };

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        isLoading={noticesQuery.isLoading}
        emptyTitle="No announcements yet"
        emptyDescription="Create a general or batch-wise announcement to notify students and parents."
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
                placeholder="Search notices..."
              />
            }
            filters={
              <div className="w-40">
                <Select
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v as 'all' | NoticeStatus);
                    setPage(1);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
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

      <Modal
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        title="New Announcement"
        description="Draft an institute-wide or batch-targeted notice."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Title</label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Unit Test Schedule & PTM Update"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Audience</label>
            <Select
              value={audienceType}
              onValueChange={(v) => setAudienceType(v as NoticeAudienceType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="batch">Specific Batches</SelectItem>
                {isAdmin && <SelectItem value="all_active">All Active Students</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          {audienceType === 'batch' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                Batch IDs (comma-separated)
              </label>
              <Input
                required
                value={batchIdsInput}
                onChange={(e) => setBatchIdsInput(e.target.value)}
                placeholder="1, 2"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Message Body</label>
            <Textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write announcement details..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onCreateOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Save Draft'}
            </Button>
          </div>
        </form>
      </Modal>

      <SideDrawer
        open={progressNoticeId !== null}
        onOpenChange={(open) => {
          if (!open) setProgressNoticeId(null);
        }}
        title="Notice Broadcast Progress"
        description={progress ? `Notice #${progress.noticeId}` : 'Loading broadcast stats...'}
        size="sm"
      >
        {progress && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-text-secondary">Completion</span>
                <span className="font-semibold tabular-nums">{progress.completionPercent}%</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={progress.completionPercent} heightClassName="h-2.5" />
              </div>
            </Card>
            <Card className="space-y-2 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-text-muted">Total Recipients</span>
                <span className="font-semibold tabular-nums">{progress.totalRecipients}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Ready to Send</span>
                <span className="font-semibold tabular-nums">{progress.ready}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Links Generated</span>
                <span className="font-semibold tabular-nums">{progress.linkGenerated}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Manually Sent</span>
                <span className="font-semibold text-success tabular-nums">{progress.manuallySent}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Skipped / Suppressed</span>
                <span className="tabular-nums">{progress.skipped + progress.suppressed}</span>
              </div>
            </Card>
          </div>
        )}
      </SideDrawer>
    </>
  );
}
