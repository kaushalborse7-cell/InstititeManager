import * as React from 'react';
import { Calendar, CheckCircle2, Plus } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal, SideDrawer } from '@/components/modals/Overlays';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  useCompletePtmBooking,
  useCreatePtmEvent,
  useGeneratePtmSlots,
  usePtmBookings,
  usePtmEvents,
  usePtmSlots,
} from '../../hooks/useCommunication';
import type { PtmEventDto } from '../../types/communication.types';

interface PtmTabProps {
  apiConfigured: boolean;
  isAdmin: boolean;
  canWrite: boolean;
}

export function PtmTab({ apiConfigured, isAdmin, canWrite }: PtmTabProps) {
  const [selectedPtmId, setSelectedPtmId] = React.useState<number | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);

  const [batchId, setBatchId] = React.useState('1');
  const [title, setTitle] = React.useState('');
  const [eventDate, setEventDate] = React.useState('2027-01-15');
  const [location, setLocation] = React.useState('');

  // Slot generator state
  const [teacherId, setTeacherId] = React.useState('1');
  const [startTime, setStartTime] = React.useState('10:00');
  const [endTime, setEndTime] = React.useState('12:00');

  const ptmQuery = usePtmEvents(apiConfigured, { page: 1, limit: 15 });
  const slotsQuery = usePtmSlots(selectedPtmId, apiConfigured);
  const bookingsQuery = usePtmBookings(selectedPtmId, apiConfigured);

  const createPtm = useCreatePtmEvent();
  const generateSlots = useGeneratePtmSlots();
  const completeBooking = useCompletePtmBooking();

  const columns: DataTableColumn<Omit<PtmEventDto, 'id'> & { id: string }>[] = [
    {
      key: 'title',
      header: 'PTM Event',
      render: (r) => (
        <div>
          <p className="text-[13px] font-semibold text-text-primary">{r.title}</p>
          <p className="text-xs text-text-muted">
            {r.batchName} {r.location ? `· ${r.location}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'eventDate',
      header: 'Date',
      render: (r) => <span className="text-xs tabular-nums">{r.eventDate}</span>,
    },
    {
      key: 'slots',
      header: 'Slots (Booked / Total)',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums">
          {r.bookedSlots} / {r.totalSlots}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === 'scheduled' ? 'info' : r.status === 'completed' ? 'success' : 'danger'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <Button variant="outline" size="sm" onClick={() => setSelectedPtmId(Number(r.id))}>
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          Slots &amp; Bookings
        </Button>
      ),
    },
  ];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createPtm.mutate(
      {
        batchId: Number(batchId),
        title: title.trim(),
        eventDate,
        location: location.trim() || undefined,
      },
      {
        onSuccess: () => {
          setTitle('');
          setLocation('');
          setCreateOpen(false);
        },
      },
    );
  };

  return (
    <>
      <div className="space-y-4">
        {isAdmin && (
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Schedule PTM
            </Button>
          </div>
        )}

        <DataTable
          columns={columns}
          data={(ptmQuery.data?.data ?? []).map((p) => ({ ...p, id: String(p.id) }))}
          isLoading={ptmQuery.isLoading}
          emptyTitle="No PTM events scheduled"
          emptyDescription="Parent-Teacher Meeting events and booking slots appear here."
        />
      </div>

      <Modal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Schedule Parent-Teacher Meeting"
        description="Create a PTM event for a batch."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Batch ID</label>
            <Input
              type="number"
              min={1}
              required
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Title</label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Term 1 Parent-Teacher Meeting"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">Date</label>
              <Input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">Location</label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Room 101"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPtm.isPending}>
              {createPtm.isPending ? 'Creating...' : 'Create PTM'}
            </Button>
          </div>
        </form>
      </Modal>

      <SideDrawer
        open={selectedPtmId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedPtmId(null);
        }}
        title={`PTM #${selectedPtmId ?? ''} — Slots & Bookings`}
        description="Conflict-free IST time slots and guardian bookings."
        size="lg"
      >
        <div className="space-y-5">
          {isAdmin && selectedPtmId !== null && (
            <Card className="p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                Generate Teacher Slots (IST)
              </h4>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Input
                  type="number"
                  min={1}
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  placeholder="Teacher ID"
                />
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                className="mt-3"
                disabled={generateSlots.isPending}
                onClick={() =>
                  generateSlots.mutate({
                    ptmId: selectedPtmId,
                    payload: {
                      teacherId: Number(teacherId),
                      startTime,
                      endTime,
                      slotDurationMinutes: 15,
                    },
                  })
                }
              >
                Generate 15-min Slots
              </Button>
            </Card>
          )}

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
              Slots ({slotsQuery.data?.data.length ?? 0})
            </h4>
            <div className="space-y-2">
              {(slotsQuery.data?.data ?? []).map((slot) => (
                <Card key={slot.id} className="flex items-center justify-between p-3 text-xs">
                  <div>
                    <p className="font-medium text-text-primary">{slot.teacherName}</p>
                    <p className="text-text-muted tabular-nums">
                      {slot.startsAt.slice(11, 16)} – {slot.endsAt.slice(11, 16)} UTC
                    </p>
                  </div>
                  <StatusBadge
                    label={slot.isBooked ? slot.bookingStatus ?? 'booked' : 'available'}
                    tone={slot.isBooked ? 'warning' : 'success'}
                  />
                </Card>
              ))}
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
              Bookings ({bookingsQuery.data?.data.length ?? 0})
            </h4>
            <div className="space-y-2">
              {(bookingsQuery.data?.data ?? []).map((bk) => (
                <Card key={bk.id} className="flex items-center justify-between p-3 text-xs">
                  <div>
                    <p className="font-medium text-text-primary">
                      {bk.studentName} · {bk.guardianName}
                    </p>
                    <p className="text-text-muted">
                      Teacher: {bk.teacherName} ({bk.recipientMasked ?? '—'})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={bk.status} tone="info" />
                    {canWrite && bk.status === 'confirmed' && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={completeBooking.isPending}
                        onClick={() => completeBooking.mutate(bk.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                        Complete
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </SideDrawer>
    </>
  );
}
