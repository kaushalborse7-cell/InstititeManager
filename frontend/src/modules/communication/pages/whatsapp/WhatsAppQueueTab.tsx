import * as React from 'react';
import { ExternalLink, MessageSquare, Plus } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/modals/Overlays';
import { DataTable, SearchInput, TableToolbar, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import {
  toneForDispatchStatus,
  WhatsAppDispatchDrawer,
} from '../../components/WhatsAppDispatchDrawer';
import {
  useCommunicationQueue,
  useCreateManualMessage,
  useGenerateWhatsAppLink,
} from '../../hooks/useCommunication';
import type { ManualDispatchRecord, ManualDispatchStatus } from '../../types/communication.types';

interface WhatsAppQueueTabProps {
  apiConfigured: boolean;
}

export function WhatsAppQueueTab({ apiConfigured }: WhatsAppQueueTabProps) {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | ManualDispatchStatus>('all');
  const [page, setPage] = React.useState(1);
  const [activeRecord, setActiveRecord] = React.useState<ManualDispatchRecord | null>(null);
  const [composeOpen, setComposeOpen] = React.useState(false);

  const [enrollmentId, setEnrollmentId] = React.useState('1');
  const [messageBody, setMessageBody] = React.useState('');

  const queueQuery = useCommunicationQueue(apiConfigured, {
    status: statusFilter === 'all' ? undefined : statusFilter,
    search: search.trim() || undefined,
    page,
    limit: 10,
  });
  const createMutation = useCreateManualMessage();
  const generateLinkMutation = useGenerateWhatsAppLink();

  const columns: DataTableColumn<Omit<ManualDispatchRecord, 'id'> & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student & Guardian',
      render: (r) => (
        <div>
          <p className="text-[13px] font-semibold text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">
            {r.batchName} · {r.guardianName ?? 'No primary guardian'} ({r.recipientMasked ?? '—'})
          </p>
        </div>
      ),
    },
    {
      key: 'messageType',
      header: 'Type',
      render: (r) => <span className="text-xs font-medium uppercase text-text-secondary">{r.messageType}</span>,
    },
    {
      key: 'renderedMessage',
      header: 'Preview',
      render: (r) => (
        <p className="max-w-xs truncate text-xs text-text-secondary">{r.renderedMessage}</p>
      ),
    },
    {
      key: 'dispatchStatus',
      header: 'Status',
      render: (r) => (
        <StatusBadge label={r.dispatchStatus} tone={toneForDispatchStatus(r.dispatchStatus)} />
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) => {
        const canSend =
          r.dispatchStatus === 'READY' ||
          r.dispatchStatus === 'LINK_GENERATED' ||
          r.dispatchStatus === 'SCHEDULED' ||
          r.dispatchStatus === 'SUPPRESSED';
        return (
          <div className="flex justify-end gap-1.5">
            {canSend && (
              <Button
                size="sm"
                disabled={generateLinkMutation.isPending}
                onClick={() => {
                  const rowRecord: ManualDispatchRecord = { ...r, id: Number(r.id) };
                  if (r.dispatchStatus === 'SUPPRESSED' || !r.recipientMasked) {
                    setActiveRecord(rowRecord);
                    return;
                  }
                  generateLinkMutation.mutate(Number(r.id), {
                    onSuccess: (res) => {
                      window.open(res.data.whatsappUrl, '_blank', 'noopener,noreferrer');
                    },
                    onError: () => {
                      setActiveRecord(rowRecord);
                    },
                  });
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Send on WhatsApp
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveRecord({ ...r, id: Number(r.id) })}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Manage
            </Button>
          </div>
        );
      },
    },
  ];

  const rows = (queueQuery.data?.data ?? []).map((item) => ({
    ...item,
    id: String(item.id),
  }));
  const meta = queueQuery.data?.meta;

  const handleCompose = (e: React.FormEvent) => {
    e.preventDefault();
    const enr = Number(enrollmentId);
    if (!Number.isInteger(enr) || enr <= 0) return;

    createMutation.mutate(
      {
        enrollmentId: enr,
        messageType: 'individual',
        messageBody: messageBody.trim(),
      },
      {
        onSuccess: (res) => {
          setMessageBody('');
          setComposeOpen(false);
          setActiveRecord(res.data.dispatch);
        },
      },
    );
  };

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        isLoading={queueQuery.isLoading}
        emptyTitle="WhatsApp queue is empty"
        emptyDescription="Queued attendance alerts, fee reminders, notices, and individual messages appear here."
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
                placeholder="Search student or message..."
              />
            }
            filters={
              <div className="w-44">
                <Select
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v as 'all' | ManualDispatchStatus);
                    setPage(1);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="READY">READY</SelectItem>
                    <SelectItem value="LINK_GENERATED">LINK_GENERATED</SelectItem>
                    <SelectItem value="MANUALLY_SENT">MANUALLY_SENT</SelectItem>
                    <SelectItem value="SCHEDULED">SCHEDULED</SelectItem>
                    <SelectItem value="SUPPRESSED">SUPPRESSED</SelectItem>
                    <SelectItem value="SKIPPED">SKIPPED</SelectItem>
                    <SelectItem value="FAILED">FAILED</SelectItem>
                    <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            }
            actions={
              <Button size="sm" onClick={() => setComposeOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Message
              </Button>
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
        open={composeOpen}
        onOpenChange={setComposeOpen}
        title="New Individual WhatsApp Message"
        description="Resolves the student's primary guardian and checks WhatsApp opt-in consent."
      >
        <form onSubmit={handleCompose} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              Enrollment ID
            </label>
            <Input
              type="number"
              min={1}
              required
              value={enrollmentId}
              onChange={(e) => setEnrollmentId(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              Message Body
            </label>
            <Textarea
              required
              rows={4}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Write message for primary guardian..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create & Open Link'}
            </Button>
          </div>
        </form>
      </Modal>

      <WhatsAppDispatchDrawer record={activeRecord} onClose={() => setActiveRecord(null)} />
    </>
  );
}
