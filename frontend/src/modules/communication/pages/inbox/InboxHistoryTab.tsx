import { Check, CheckCheck } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  useCommunicationHistory,
  useCommunicationInbox,
  useMarkAllInboxRead,
  useMarkInboxRead,
} from '../../hooks/useCommunication';
import type { CommunicationHistoryItem, InAppNotificationDto } from '../../types/communication.types';

interface InboxHistoryTabProps {
  apiConfigured: boolean;
  canViewHistory: boolean;
}

export function InboxHistoryTab({ apiConfigured, canViewHistory }: InboxHistoryTabProps) {
  const inboxQuery = useCommunicationInbox(apiConfigured, { page: 1, limit: 20 });
  const historyQuery = useCommunicationHistory(apiConfigured && canViewHistory, {
    page: 1,
    limit: 20,
  });
  const markRead = useMarkInboxRead();
  const markAllRead = useMarkAllInboxRead();

  const inboxCols: DataTableColumn<Omit<InAppNotificationDto, 'id'> & { id: string }>[] = [
    {
      key: 'title',
      header: 'Notification',
      render: (r) => (
        <div>
          <p className="text-[13px] font-semibold text-text-primary">{r.title}</p>
          <p className="text-xs text-text-secondary">{r.body}</p>
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Received',
      render: (r) => (
        <span className="text-xs text-text-muted tabular-nums">
          {(r.createdAt ?? '').slice(0, 10) || '—'}
        </span>
      ),
    },
    {
      key: 'isRead',
      header: 'Status',
      render: (r) => (
        <StatusBadge label={r.isRead ? 'Read' : 'Unread'} tone={r.isRead ? 'neutral' : 'info'} />
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) =>
        !r.isRead ? (
          <Button
            variant="outline"
            size="sm"
            disabled={markRead.isPending}
            onClick={() => markRead.mutate(Number(r.id))}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Mark Read
          </Button>
        ) : null,
    },
  ];

  const historyCols: DataTableColumn<Omit<CommunicationHistoryItem, 'id'> & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">
            {r.batchName} · {r.recipientMasked ?? '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'messageType',
      header: 'Type',
      render: (r) => <span className="text-xs uppercase">{r.messageType}</span>,
    },
    {
      key: 'manualStatus',
      header: 'Manual Status',
      render: (r) =>
        r.manualStatus ? <StatusBadge label={r.manualStatus} tone="info" /> : <span>—</span>,
    },
    {
      key: 'providerDeliveryStatus',
      header: 'Provider Event',
      render: (r) =>
        r.providerDeliveryStatus ? (
          <StatusBadge label={r.providerDeliveryStatus} tone="neutral" />
        ) : (
          <span className="text-xs text-text-muted">—</span>
        ),
    },
    {
      key: 'updatedAt',
      header: 'Timestamp',
      render: (r) => (
        <span className="text-xs text-text-muted tabular-nums">
          {(r.updatedAt ?? '').slice(0, 16) || '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-text-primary">In-App Notification Inbox</h4>
            <p className="text-xs text-text-muted">Published notices and personal alerts</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!apiConfigured || markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Mark All Read
          </Button>
        </div>
        <DataTable
          columns={inboxCols}
          data={(inboxQuery.data?.data ?? []).map((n) => ({ ...n, id: String(n.id) }))}
          isLoading={inboxQuery.isLoading}
          emptyTitle="Inbox is empty"
          emptyDescription="No in-app notifications have been received yet."
        />
      </Card>

      {canViewHistory && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-text-primary">Unified Delivery History</h4>
          <DataTable
            columns={historyCols}
            data={(historyQuery.data?.data ?? []).map((h) => ({
              ...h,
              id: `${h.recordSource}-${h.id}`,
            }))}
            isLoading={historyQuery.isLoading}
            emptyTitle="No delivery history yet"
            emptyDescription="Manual WhatsApp dispatches and provider events appear here."
          />
        </div>
      )}
    </div>
  );
}
