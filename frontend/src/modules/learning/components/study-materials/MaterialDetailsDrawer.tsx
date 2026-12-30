import * as React from 'react';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmDialog, SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { formatShortDate } from '@/utils/formatters';
import { useMaterial, useMaterialStatusAction } from '../../hooks/useLearning';
import type { StudyMaterial } from '../../types/learning.types';
import {
  getApiErrorMessage,
  getMaterialStatusMeta,
  isSafeHttpUrl,
  MATERIAL_TYPE_LABELS,
} from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './MaterialDetailsDrawer.module.css';

interface MaterialDetailsDrawerProps {
  materialId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canWrite: boolean;
  onEdit: (material: StudyMaterial) => void;
}

export function MaterialDetailsDrawer({
  materialId,
  open,
  onOpenChange,
  canWrite,
  onEdit,
}: MaterialDetailsDrawerProps) {
  const detailQuery = useMaterial(materialId, open);
  const statusMutation = useMaterialStatusAction();
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const material = detailQuery.data?.data;
  const statusMeta = material ? getMaterialStatusMeta(material.status) : null;

  const runAction = async (
    action: 'publish' | 'unpublish' | 'archive' | 'unarchive' | 'delete',
  ) => {
    if (!material) return;
    try {
      await statusMutation.mutateAsync({ id: material.id, action });
      notifySuccess(
        action === 'delete'
          ? 'Material deleted'
          : `Material ${action === 'publish' ? 'published' : action === 'unpublish' ? 'unpublished' : action === 'archive' ? 'archived' : 'unarchived'}`,
      );
      setConfirmDelete(false);
      if (action === 'delete') onOpenChange(false);
    } catch (err) {
      notifyError('Action failed', getApiErrorMessage(err, `Unable to ${action} material.`));
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={onOpenChange}
        size="md"
        title={material?.title ?? 'Study Material'}
        description={
          material ? `${material.subject_name} · ${MATERIAL_TYPE_LABELS[material.material_type] ?? material.material_type}` : undefined
        }
        footer={
          <div className={styles.footerActions}>
            {canWrite && material && (
              <>
                <Button variant="outline" size="sm" onClick={() => onEdit(material)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                {material.status === 'draft' && (
                  <Button
                    size="sm"
                    isLoading={statusMutation.isPending}
                    onClick={() => void runAction('publish')}
                  >
                    Publish
                  </Button>
                )}
                {material.status === 'published' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    isLoading={statusMutation.isPending}
                    onClick={() => void runAction('unpublish')}
                  >
                    Unpublish
                  </Button>
                )}
                {material.status !== 'archived' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={statusMutation.isPending}
                    onClick={() => void runAction('archive')}
                  >
                    Archive
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={statusMutation.isPending}
                    onClick={() => void runAction('unarchive')}
                  >
                    Unarchive
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        }
      >
        {detailQuery.isLoading && <p className="text-sm text-text-muted">Loading material…</p>}
        {material && (
          <dl className={styles.list}>
            <div className={styles.item}>
              <dt className={styles.label}>Status</dt>
              <dd>{statusMeta && <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />}</dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Teacher</dt>
              <dd className={styles.value}>{material.teacher_name}</dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Description</dt>
              <dd className={styles.value}>{material.description || '—'}</dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>External Link</dt>
              <dd className={styles.value}>
                {isSafeHttpUrl(material.external_url) ? (
                  <a
                    href={material.external_url as string}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.resourceLink}
                  >
                    Open resource <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>File URL</dt>
              <dd className={styles.value}>
                {isSafeHttpUrl(material.file_url) ? (
                  <a
                    href={material.file_url as string}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.resourceLink}
                  >
                    Open file <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Assigned Batch IDs</dt>
              <dd className={`${styles.value} tabular-nums`}>
                {material.batchIds && material.batchIds.length > 0
                  ? material.batchIds.map((b) => `#${b}`).join(', ')
                  : '—'}
              </dd>
            </div>
            <div className={styles.item}>
              <dt className={styles.label}>Published</dt>
              <dd className={styles.value}>
                {material.published_at ? formatShortDate(material.published_at) : '—'}
              </dd>
            </div>
          </dl>
        )}
      </SideDrawer>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete study material?"
        description="This soft-deletes the study material from the active list."
        confirmLabel="Delete"
        destructive
        onConfirm={() => void runAction('delete')}
      />
    </>
  );
}
