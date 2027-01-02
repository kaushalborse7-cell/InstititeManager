import * as React from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { ConfirmDialog } from '@/components/modals/Overlays';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useDeleteDocument, useStudentDocuments } from '../../hooks/useAdmissions';
import type { StudentDocument } from '../../types/admissions.types';
import { documentStatusTone, formatIstDateTime, humanizeLabel } from '../../components/shared/admissionsFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { DocumentFormDrawer } from '../../components/documents/DocumentFormDrawer';
import { VerifyDocumentDrawer } from '../../components/documents/VerifyDocumentDrawer';
import styles from '../AdmissionsPage.module.css';

export function DocumentsTab({ apiConfigured }: { apiConfigured: boolean }) {
  const [inputId, setInputId] = React.useState('');
  const [activeStudentId, setActiveStudentId] = React.useState<number | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [verifying, setVerifying] = React.useState<StudentDocument | null>(null);
  const [deleting, setDeleting] = React.useState<StudentDocument | null>(null);

  const { data, isLoading, isError, error, refetch } = useStudentDocuments(
    activeStudentId,
    apiConfigured && activeStudentId !== null,
  );
  const deleteMut = useDeleteDocument();
  const docs = data?.data ?? [];

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(inputId);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      notifyError('Invalid Student ID', 'Enter a positive integer Student ID.');
      return;
    }
    setActiveStudentId(parsed);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteMut.mutateAsync({ documentId: deleting.id, reason: 'Removed by admin' });
      notifySuccess('Document removed', `Deleted document #${deleting.id}`);
    } catch (err) {
      notifyError('Failed to delete document', err);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.glassCard}>
        <div className={styles.toolbar}>
          <form onSubmit={handleLookup} className={styles.inlineSearchBtn}>
            <FormField id="lookup-student-id" label="Student ID">
              <Input
                id="lookup-student-id"
                type="number"
                min={1}
                placeholder="Enter Student ID"
                value={inputId}
                onChange={(e) => setInputId(e.target.value)}
                style={{ width: 180 }}
              />
            </FormField>
            <Button type="submit" size="sm" variant="outline">
              Load Documents
            </Button>
          </form>
          <div className={styles.toolbarRight}>
            <Button
              type="button"
              size="sm"
              disabled={!apiConfigured}
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Document
            </Button>
          </div>
        </div>

        {activeStudentId === null ? (
          <EmptyState
            title="Select a student to inspect documents"
            description="Enter a Student ID above (e.g., from the Registrations tab) to view, verify, or add documents."
          />
        ) : isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={4} columns={5} />
          </div>
        ) : isError ? (
          <div className="p-4">
            <ErrorState
              title="Unable to load documents"
              description={
                error && typeof error === 'object' && 'message' in error
                  ? String((error as { message: string }).message)
                  : undefined
              }
              onRetry={() => void refetch()}
            />
          </div>
        ) : docs.length === 0 ? (
          <EmptyState
            title={`No documents for Student #${activeStudentId}`}
            description="Record a document reference using the Add Document button."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Document Type</th>
                  <th>Object Key</th>
                  <th>Uploaded At (IST)</th>
                  <th>Verification</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((doc) => (
                  <tr key={doc.id}>
                    <td className={styles.mono}>#{doc.id}</td>
                    <td className="font-medium">{humanizeLabel(doc.document_type)}</td>
                    <td className={styles.muted}>{doc.object_key}</td>
                    <td className={styles.mono}>{formatIstDateTime(doc.uploaded_at)}</td>
                    <td>
                      <Badge variant={documentStatusTone(doc.verification_status)}>
                        {humanizeLabel(doc.verification_status ?? 'pending')}
                      </Badge>
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Verify document ${doc.id}`}
                          onClick={() => setVerifying(doc)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete document ${doc.id}`}
                          onClick={() => setDeleting(doc)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DocumentFormDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultStudentId={activeStudentId}
      />
      <VerifyDocumentDrawer
        document={verifying}
        open={verifying !== null}
        onOpenChange={(open) => {
          if (!open) setVerifying(null);
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        destructive
        title="Delete Document Reference?"
        description={`Remove document #${deleting?.id} (${deleting?.document_type})? An audit log entry will be preserved.`}
        confirmLabel="Delete Document"
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
