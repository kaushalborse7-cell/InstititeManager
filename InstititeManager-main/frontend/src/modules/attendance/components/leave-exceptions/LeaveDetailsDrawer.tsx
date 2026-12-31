import { StatusBadge } from '@/components/common/StatusBadge';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import type { LeaveDecision, LeaveRequest } from '../../types/attendance.types';
import { getLeaveStatusMeta } from '../shared/attendanceFormatters';
import styles from './LeaveDetailsDrawer.module.css';

interface LeaveDetailsDrawerProps {
  leave: LeaveRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canDecide: boolean;
  onDecision?: (leave: LeaveRequest, decision: LeaveDecision) => void;
}

export function LeaveDetailsDrawer({
  leave,
  open,
  onOpenChange,
  canDecide,
  onDecision,
}: LeaveDetailsDrawerProps) {
  const statusMeta = getLeaveStatusMeta(leave?.status);

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={leave ? `Leave Request #${leave.id}` : 'Leave Request Details'}
      description="Details returned directly by the backend leaves endpoint."
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canDecide && leave && leave.status === 'pending' && onDecision && (
            <>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onDecision(leave, 'rejected');
                }}
              >
                Reject
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onDecision(leave, 'approved');
                }}
              >
                Approve
              </Button>
            </>
          )}
        </div>
      }
    >
      {leave && (
        <dl className={styles.list}>
          <div className={styles.item}>
            <dt className={styles.label}>Status</dt>
            <dd>
              <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            </dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>Student</dt>
            <dd className={styles.value}>
              {leave.student_name} ({leave.admission_number})
            </dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>Identifiers</dt>
            <dd className={`${styles.value} tabular-nums`}>
              Student #{leave.student_id} · Enrollment #{leave.enrollment_id}
            </dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>Batch</dt>
            <dd className={styles.value}>
              {leave.batch_name} (Batch #{leave.batch_id})
            </dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>Date Range</dt>
            <dd className={`${styles.value} tabular-nums`}>
              {leave.from_date} to {leave.to_date}
            </dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>Reason</dt>
            <dd className={styles.value}>{leave.reason}</dd>
          </div>
        </dl>
      )}
    </SideDrawer>
  );
}
