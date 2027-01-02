import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SideDrawer } from '@/components/modals/Overlays';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Skeleton } from '@/components/feedback/Loading';
import { useEnquiryDetail } from '../../hooks/useAdmissions';
import {
  demoStatusTone,
  enquiryStatusTone,
  followupStatusTone,
  formatIstDateTime,
  humanizeLabel,
} from '../shared/admissionsFormatters';
import styles from '../../pages/AdmissionsPage.module.css';

interface EnquiryDetailsDrawerProps {
  enquiryId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScheduleFollowup: (enquiryId: number) => void;
  onBookDemo: (enquiryId: number) => void;
}

export function EnquiryDetailsDrawer({
  enquiryId,
  open,
  onOpenChange,
  onScheduleFollowup,
  onBookDemo,
}: EnquiryDetailsDrawerProps) {
  const { data, isLoading, isError, error, refetch } = useEnquiryDetail(enquiryId, open);
  const enq = data?.data;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={enq ? `Enquiry #${enq.id} — ${enq.name}` : 'Enquiry Details'}
      description="Follow-up history, booked demos, and audit logs."
      footer={
        enq && enq.status !== 'closed' ? (
          <div className={styles.drawerFooter}>
            <Button type="button" variant="outline" size="sm" onClick={() => onScheduleFollowup(enq.id)}>
              Add Follow-up
            </Button>
            <Button type="button" size="sm" onClick={() => onBookDemo(enq.id)}>
              Book Demo
            </Button>
          </div>
        ) : undefined
      }
    >
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      )}
      {isError && (
        <ErrorState
          title="Could not load enquiry"
          description={
            error && typeof error === 'object' && 'message' in error
              ? String((error as { message: string }).message)
              : undefined
          }
          onRetry={() => void refetch()}
        />
      )}
      {enq && (
        <div>
          <div className={styles.detailGrid}>
            <div>
              <div className={styles.detailLabel}>Status</div>
              <div className={styles.detailValue}>
                <Badge variant={enquiryStatusTone(enq.status)}>{humanizeLabel(enq.status)}</Badge>
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Course</div>
              <div className={styles.detailValue}>
                {enq.course_name} ({enq.course_code})
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Branch</div>
              <div className={styles.detailValue}>{enq.branch_name}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>Source</div>
              <div className={styles.detailValue}>{humanizeLabel(enq.source)}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>Created At</div>
              <div className={styles.detailValue}>{formatIstDateTime(enq.created_at)}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>Linked Admission</div>
              <div className={styles.detailValue}>{enq.admission_id ? `#${enq.admission_id}` : 'None'}</div>
            </div>
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Follow-ups ({enq.followups.length})</h4>
            {enq.followups.length === 0 ? (
              <p className={styles.muted}>No follow-ups scheduled yet.</p>
            ) : (
              <div className={styles.miniList}>
                {enq.followups.map((f) => (
                  <div key={f.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">#{f.id} · {formatIstDateTime(f.due_at)}</span>
                      <Badge variant={followupStatusTone(f.status)}>{humanizeLabel(f.status)}</Badge>
                    </div>
                    <span className={styles.muted}>
                      Owner: {f.owner_name} {f.remarks ? `· ${f.remarks}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Demo Bookings ({enq.demos.length})</h4>
            {enq.demos.length === 0 ? (
              <p className={styles.muted}>No demo classes booked yet.</p>
            ) : (
              <div className={styles.miniList}>
                {enq.demos.map((d) => (
                  <div key={d.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">#{d.id} · {d.batch_name}</span>
                      <Badge variant={demoStatusTone(d.status)}>{humanizeLabel(d.status)}</Badge>
                    </div>
                    <span className={styles.muted}>{formatIstDateTime(d.scheduled_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Audit Logs ({enq.auditLogs.length})</h4>
            {enq.auditLogs.length === 0 ? (
              <p className={styles.muted}>No audit entries recorded.</p>
            ) : (
              <div className={styles.miniList}>
                {enq.auditLogs.map((log) => (
                  <div key={log.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{humanizeLabel(log.action)}</span>
                      <span className={styles.muted}>{formatIstDateTime(log.created_at)}</span>
                    </div>
                    {log.reason && <span className={styles.muted}>{log.reason}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </SideDrawer>
  );
}
