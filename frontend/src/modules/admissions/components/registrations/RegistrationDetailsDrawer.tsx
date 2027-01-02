import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Skeleton } from '@/components/feedback/Loading';
import { SideDrawer } from '@/components/modals/Overlays';
import { useRegistrationDetail } from '../../hooks/useAdmissions';
import {
  admissionStatusTone,
  documentStatusTone,
  enrollmentStatusTone,
  formatIstDate,
  formatIstDateTime,
  humanizeLabel,
  userStatusTone,
} from '../shared/admissionsFormatters';
import styles from '../../pages/AdmissionsPage.module.css';

interface RegistrationDetailsDrawerProps {
  studentId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddGuardian: (studentId: number) => void;
}

export function RegistrationDetailsDrawer({
  studentId,
  open,
  onOpenChange,
  onAddGuardian,
}: RegistrationDetailsDrawerProps) {
  const { data, isLoading, isError, error, refetch } = useRegistrationDetail(studentId, open);
  const student = data?.data;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={student ? `${student.name} (${student.admission_number})` : 'Student Registration'}
      description="Profile, guardians, enrollments, documents, admissions, and transfer history."
      footer={
        student ? (
          <div className={styles.drawerFooter}>
            <Button type="button" size="sm" onClick={() => onAddGuardian(student.id)}>
              Add Guardian
            </Button>
          </div>
        ) : undefined
      }
    >
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}
      {isError && (
        <ErrorState
          title="Unable to load registration"
          description={
            error && typeof error === 'object' && 'message' in error
              ? String((error as { message: string }).message)
              : undefined
          }
          onRetry={() => void refetch()}
        />
      )}
      {student && (
        <div>
          <div className={styles.detailGrid}>
            <div>
              <div className={styles.detailLabel}>Student Status</div>
              <div className={styles.detailValue}>
                <Badge variant={userStatusTone(student.status)}>{humanizeLabel(student.status)}</Badge>
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Login Account</div>
              <div className={styles.detailValue}>
                <Badge variant={userStatusTone(student.user_status)}>
                  {humanizeLabel(student.user_status)}
                </Badge>
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Email</div>
              <div className={styles.detailValue}>{student.user_email ?? '—'}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>Phone</div>
              <div className={styles.detailValue}>{student.user_phone ?? '—'}</div>
            </div>
            <div>
              <div className={styles.detailLabel}>School / Board</div>
              <div className={styles.detailValue}>
                {student.school ?? '—'} {student.board ? `(${student.board})` : ''}
              </div>
            </div>
            <div>
              <div className={styles.detailLabel}>Active Batch</div>
              <div className={styles.detailValue}>{student.active_batch_name ?? 'Unallocated'}</div>
            </div>
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Guardians ({student.guardians.length})</h4>
            {student.guardians.length === 0 ? (
              <p className={styles.muted}>No guardians linked yet.</p>
            ) : (
              <div className={styles.miniList}>
                {student.guardians.map((g) => (
                  <div key={g.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {g.name} ({humanizeLabel(g.relationship)})
                      </span>
                      <div className="flex gap-1">
                        {g.is_primary && <Badge variant="success">Primary</Badge>}
                        {g.whatsapp_opt_in && <Badge variant="info">WhatsApp Opt-in</Badge>}
                      </div>
                    </div>
                    <span className={styles.muted}>
                      {g.phone ?? 'No phone'} · {g.email ?? 'No email'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Enrollments ({student.enrollments.length})</h4>
            <div className={styles.miniList}>
              {student.enrollments.map((e) => (
                <div key={e.id} className={styles.miniItem}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      #{e.id} · {e.batch_name} ({e.academic_year_name})
                    </span>
                    <Badge variant={enrollmentStatusTone(e.status)}>{humanizeLabel(e.status)}</Badge>
                  </div>
                  <span className={styles.muted}>
                    {formatIstDate(e.start_date)} → {e.end_date ? formatIstDate(e.end_date) : 'Present'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Documents ({student.documents.length})</h4>
            {student.documents.length === 0 ? (
              <p className={styles.muted}>No documents collected yet.</p>
            ) : (
              <div className={styles.miniList}>
                {student.documents.map((doc) => (
                  <div key={doc.id} className={styles.miniItem}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{humanizeLabel(doc.document_type)}</span>
                      <Badge variant={documentStatusTone(doc.verification_status)}>
                        {humanizeLabel(doc.verification_status ?? 'pending')}
                      </Badge>
                    </div>
                    <span className={styles.muted}>
                      {doc.object_key} · {formatIstDateTime(doc.uploaded_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.subSection}>
            <h4 className={styles.subHeading}>Admissions ({student.admissions.length})</h4>
            <div className={styles.miniList}>
              {student.admissions.map((a) => (
                <div key={a.id} className={styles.miniItem}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      #{a.id} · {a.batch_name}
                    </span>
                    <Badge variant={admissionStatusTone(a.status)}>{humanizeLabel(a.status)}</Badge>
                  </div>
                  <span className={styles.muted}>{formatIstDateTime(a.admitted_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </SideDrawer>
  );
}
