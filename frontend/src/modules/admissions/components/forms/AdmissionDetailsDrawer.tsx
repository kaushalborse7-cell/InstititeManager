import * as React from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Pencil,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SkeletonCard } from '@/components/feedback/Loading';
import { SideDrawer } from '@/components/modals/Overlays';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  useAdmissionAuditLogs,
  useAdmissionFormDetail,
} from '../../hooks/useAdmissions';
import { downloadConfirmationPdf } from '../../services/admissions.service';
import type { AdmissionFormDetail } from '../../types/admissions.types';
import {
  admissionStatusTone,
  documentStatusTone,
  enrollmentStatusTone,
  formatIstDate,
  formatIstDateTime,
  humanizeLabel,
  triggerBlobDownload,
  userStatusTone,
} from '../shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface AdmissionDetailsDrawerProps {
  admissionId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (admission: AdmissionFormDetail) => void;
  onConfirmAction: (admission: AdmissionFormDetail, action: 'confirm' | 'cancel') => void;
}

export function AdmissionDetailsDrawer({
  admissionId,
  open,
  onOpenChange,
  onEdit,
  onConfirmAction,
}: AdmissionDetailsDrawerProps) {
  const { data, isLoading, isError, error, refetch } = useAdmissionFormDetail(
    admissionId,
    open,
  );
  const { data: auditRes } = useAdmissionAuditLogs(admissionId, open);
  const [downloading, setDownloading] = React.useState(false);

  const detail = data?.data;
  const auditLogs = auditRes?.data ?? detail?.auditLogs ?? [];

  const handleDownloadPdf = async () => {
    if (!detail || detail.status !== 'approved') return;
    setDownloading(true);
    try {
      const { blob, filename } = await downloadConfirmationPdf(detail.id);
      triggerBlobDownload(blob, filename);
      notifySuccess('Confirmation PDF ready', `Downloaded ${filename}`);
    } catch (err) {
      notifyError('Failed to download confirmation PDF', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={detail ? `Admission Form #${detail.id}` : 'Admission Form Details'}
      description={
        detail
          ? `${detail.student_name} · ${detail.admission_number} · ${detail.batch_name}`
          : undefined
      }
      footer={
        detail ? (
          <div className={styles.drawerFooter}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={detail.status !== 'approved' || downloading}
              isLoading={downloading}
              onClick={() => void handleDownloadPdf()}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Confirmation PDF
            </Button>
            {detail.status === 'pending' && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(detail)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Pending
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onConfirmAction(detail, 'confirm')}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Confirm / Reject
                </Button>
              </>
            )}
            {detail.status === 'approved' && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => onConfirmAction(detail, 'cancel')}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel Admission
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {isLoading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : isError ? (
        <ErrorState
          title="Unable to load admission dossier"
          description={
            error && typeof error === 'object' && 'message' in error
              ? String((error as { message: string }).message)
              : undefined
          }
          onRetry={() => void refetch()}
        />
      ) : !detail ? null : (
        <div>
          <div className={styles.detailGrid}>
            <div>
              <div className={styles.detailLabel}>Admission Status</div>
              <div className={styles.detailValue}>
                <Badge variant={admissionStatusTone(detail.status)}>
                  {humanizeLabel(detail.status)}
                </Badge>
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Admitted At (IST)</div>
              <div className={styles.detailValue}>{formatIstDateTime(detail.admitted_at)}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>Student Login</div>
              <div className={styles.detailValue}>
                <Badge variant={userStatusTone(detail.user_status)}>
                  {humanizeLabel(detail.user_status)}
                </Badge>
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Enrollment Status</div>
              <div className={styles.detailValue}>
                <Badge variant={enrollmentStatusTone(detail.enrollment_status)}>
                  {humanizeLabel(detail.enrollment_status)}
                </Badge>
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Course &amp; Batch</div>
              <div className={styles.detailValue}>
                {detail.course_name} · {detail.batch_name}
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Branch &amp; Academic Year</div>
              <div className={styles.detailValue}>
                {detail.branch_name} · {detail.academic_year_name}
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>School / Board</div>
              <div className={styles.detailValue}>
                {[detail.student_school, detail.student_board].filter(Boolean).join(' · ') || '—'}
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Approved By</div>
              <div className={styles.detailValue}>{detail.approved_by_name ?? '—'}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>Enrollment Start</div>
              <div className={styles.detailValue}>{formatIstDate(detail.enrollment_start_date)}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>Linked Enquiry</div>
              <div className={styles.detailValue}>
                {detail.enquiry_id
                  ? `#${detail.enquiry_id} (${humanizeLabel(detail.enquiry_status ?? '')})`
                  : '—'}
              </div>
            </div>
          </div>

          <div className={styles.subSection}>
            <div className="flex items-center justify-between mb-2">
              <h4 className={styles.subHeading} style={{ marginBottom: 0 }}>
                Form Checklist
              </h4>
              <Badge variant={detail.formChecklist.readyForConfirmation ? 'success' : 'warning'}>
                {detail.formChecklist.readyForConfirmation ? 'Ready' : 'Incomplete'}
              </Badge>
            </div>
            <div className={styles.miniList}>
              {(
                [
                  ['Student profile complete', detail.formChecklist.studentProfileComplete],
                  ['Primary guardian added', detail.formChecklist.primaryGuardianAdded],
                  ['Batch seat allocated', detail.formChecklist.batchAllocated],
                  [
                    `Documents collected (${detail.formChecklist.documentsCount})`,
                    detail.formChecklist.documentsCollected,
                  ],
                  ['Enquiry linked', detail.formChecklist.enquiryLinked],
                ] as const
              ).map(([label, done]) => (
                <div key={label} className={styles.checklistItem}>
                  <span>{label}</span>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-success" aria-label="Complete" />
                  ) : (
                    <Circle className="h-4 w-4 text-text-muted" aria-label="Pending" />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Guardians ({detail.guardians.length})</h4>
            {detail.guardians.length === 0 ? (
              <p className={styles.muted}>No guardians recorded yet.</p>
            ) : (
              <div className={styles.miniList}>
                {detail.guardians.map((g) => (
                  <div key={g.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {g.name} ({humanizeLabel(g.relationship)})
                      </span>
                      {g.is_primary && <Badge variant="success">Primary</Badge>}
                    </div>
                    <div className={styles.muted}>
                      {[g.phone, g.email].filter(Boolean).join(' · ') || 'No contact info'}
                      {g.whatsapp_opt_in ? ' · WhatsApp opted-in' : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Documents ({detail.documents.length})</h4>
            {detail.documents.length === 0 ? (
              <p className={styles.muted}>No documents attached.</p>
            ) : (
              <div className={styles.miniList}>
                {detail.documents.map((doc) => (
                  <div key={doc.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{humanizeLabel(doc.document_type)}</span>
                      <Badge variant={documentStatusTone(doc.verification_status)}>
                        {humanizeLabel(doc.verification_status ?? 'pending')}
                      </Badge>
                    </div>
                    <div className={styles.muted}>{doc.object_key}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Audit History ({auditLogs.length})</h4>
            {auditLogs.length === 0 ? (
              <p className={styles.muted}>No audit entries recorded yet.</p>
            ) : (
              <div className={styles.miniList}>
                {auditLogs.map((log) => (
                  <div key={log.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{humanizeLabel(log.action)}</span>
                      <span className={styles.muted}>{formatIstDateTime(log.created_at)}</span>
                    </div>
                    <div className={styles.muted}>
                      {log.actor_name ? `By ${log.actor_name}` : 'System'}
                      {log.reason ? ` — ${log.reason}` : ''}
                    </div>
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
