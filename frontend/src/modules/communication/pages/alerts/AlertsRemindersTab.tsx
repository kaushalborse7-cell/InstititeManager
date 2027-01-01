import * as React from 'react';
import { Send } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { formatCurrencyINR } from '@/utils/formatters';
import {
  useAttendanceAlerts,
  useCreateFeeReminders,
  useCreateManualMessage,
  useFeeReminders,
  useReminders,
  useResultNotifications,
} from '../../hooks/useCommunication';
import type {
  FeeReminderSourceDto,
  ManualDispatchRecord,
  SourceAttendanceAlertDto,
  SourceResultNotificationDto,
} from '../../types/communication.types';

interface AlertsRemindersTabProps {
  apiConfigured: boolean;
  isAdmin: boolean;
}

export function AlertsRemindersTab({ apiConfigured, isAdmin }: AlertsRemindersTabProps) {
  const [subTab, setSubTab] = React.useState('attendance');

  const attQuery = useAttendanceAlerts(apiConfigured, { page: 1, limit: 15 });
  const resQuery = useResultNotifications(apiConfigured, { page: 1, limit: 15 });
  const feeQuery = useFeeReminders(apiConfigured && isAdmin, { page: 1, limit: 15 });
  const remQuery = useReminders(apiConfigured, { page: 1, limit: 15 });

  const createManual = useCreateManualMessage();
  const createFeeRem = useCreateFeeReminders();

  const attCols: DataTableColumn<SourceAttendanceAlertDto & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">
            {r.batchName} · {r.recipientMasked ?? 'No verified phone'}
          </p>
        </div>
      ),
    },
    {
      key: 'attendanceDate',
      header: 'Date & Subject',
      render: (r) => (
        <span className="text-xs text-text-secondary">
          {r.attendanceDate ?? '—'} {r.subjectName ? `· ${r.subjectName}` : '(Daily)'}
        </span>
      ),
    },
    {
      key: 'eventStatus',
      header: 'Event Status',
      render: (r) => <StatusBadge label={r.eventStatus} tone="neutral" />,
    },
    {
      key: 'manualDispatchStatus',
      header: 'Manual Queue',
      render: (r) =>
        r.manualDispatchStatus ? (
          <StatusBadge label={r.manualDispatchStatus} tone="info" />
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={createManual.isPending || r.eligibilityStatus !== 'eligible'}
            onClick={() =>
              createManual.mutate({
                enrollmentId: r.enrollmentId,
                messageType: 'absence',
                sourceType: 'attendance_records',
                sourceId: r.sourceId,
                sourceVersion: r.sourceVersion,
              })
            }
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Queue
          </Button>
        ),
    },
  ];

  const resCols: DataTableColumn<SourceResultNotificationDto & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">{r.batchName}</p>
        </div>
      ),
    },
    {
      key: 'examTitle',
      header: 'Exam & Subject',
      render: (r) => (
        <span className="text-xs text-text-secondary">
          {r.examTitle} · {r.subjectName}
        </span>
      ),
    },
    {
      key: 'eventStatus',
      header: 'Event Status',
      render: (r) => <StatusBadge label={r.eventStatus} tone="neutral" />,
    },
    {
      key: 'manualDispatchStatus',
      header: 'Manual Queue',
      render: (r) =>
        r.manualDispatchStatus ? (
          <StatusBadge label={r.manualDispatchStatus} tone="info" />
        ) : (
          <span className="text-xs text-text-muted">{r.eligibilityStatus}</span>
        ),
    },
  ];

  const feeCols: DataTableColumn<FeeReminderSourceDto & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">{r.batchName}</p>
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (r) => <span className="text-xs tabular-nums">{r.dueDate}</span>,
    },
    {
      key: 'outstandingPaise',
      header: 'Outstanding',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {formatCurrencyINR(r.outstandingPaise / 100)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Queue',
      align: 'right',
      render: (r) =>
        r.manualDispatchStatus ? (
          <StatusBadge label={r.manualDispatchStatus} tone="info" />
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={createFeeRem.isPending || r.eligibilityStatus !== 'eligible'}
            onClick={() => createFeeRem.mutate({ installmentIds: [r.installmentId] })}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Queue Reminder
          </Button>
        ),
    },
  ];

  const remCols: DataTableColumn<Omit<ManualDispatchRecord, 'id'> & { id: string }>[] = [
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-[13px] font-medium text-text-primary">{r.studentName}</p>
          <p className="text-xs text-text-muted">{r.batchName}</p>
        </div>
      ),
    },
    {
      key: 'messageType',
      header: 'Type',
      render: (r) => <span className="text-xs uppercase">{r.messageType}</span>,
    },
    {
      key: 'scheduledAt',
      header: 'Scheduled At',
      render: (r) => <span className="text-xs tabular-nums">{r.scheduledAt ?? '—'}</span>,
    },
    {
      key: 'dispatchStatus',
      header: 'Status',
      render: (r) => <StatusBadge label={r.dispatchStatus} tone="info" />,
    },
  ];

  return (
    <Tabs value={subTab} onValueChange={setSubTab} className="w-full">
      <TabsList variant="underline" className="mb-4">
        <TabsTrigger value="attendance">Attendance Alerts</TabsTrigger>
        <TabsTrigger value="results">Result Notifications</TabsTrigger>
        {isAdmin && <TabsTrigger value="fees">Fee Reminders</TabsTrigger>}
        <TabsTrigger value="scheduled">Scheduled Reminders</TabsTrigger>
      </TabsList>

      <TabsContent value="attendance">
        <DataTable
          columns={attCols}
          data={(attQuery.data?.data ?? []).map((a) => ({ ...a, id: String(a.eventId) }))}
          isLoading={attQuery.isLoading}
          emptyTitle="No attendance alerts"
          emptyDescription="Absence notification events from Module 07 appear here."
        />
      </TabsContent>

      <TabsContent value="results">
        <DataTable
          columns={resCols}
          data={(resQuery.data?.data ?? []).map((r) => ({ ...r, id: String(r.eventId) }))}
          isLoading={resQuery.isLoading}
          emptyTitle="No result notifications"
          emptyDescription="Published examination result alerts appear here."
        />
      </TabsContent>

      {isAdmin && (
        <TabsContent value="fees">
          <DataTable
            columns={feeCols}
            data={(feeQuery.data?.data ?? []).map((f) => ({ ...f, id: String(f.installmentId) }))}
            isLoading={feeQuery.isLoading}
            emptyTitle="No pending fee reminders"
            emptyDescription="Overdue and upcoming fee installments appear here."
          />
        </TabsContent>
      )}

      <TabsContent value="scheduled">
        <DataTable
          columns={remCols}
          data={(remQuery.data?.data ?? []).map((r) => ({ ...r, id: String(r.id) }))}
          isLoading={remQuery.isLoading}
          emptyTitle="No scheduled reminders"
          emptyDescription="Future-dated manual reminders appear here."
        />
      </TabsContent>
    </Tabs>
  );
}
