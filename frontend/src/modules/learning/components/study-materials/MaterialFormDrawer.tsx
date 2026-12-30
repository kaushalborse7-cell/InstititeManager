import * as React from 'react';
import { FormField } from '@/components/forms/FormField';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCreateMaterial, useUpdateMaterial } from '../../hooks/useLearning';
import { materialFormSchema } from '../../schemas/learning.schema';
import type { MaterialType, StudyMaterial } from '../../types/learning.types';
import {
  getApiErrorMessage,
  MATERIAL_TYPE_LABELS,
  parseBatchIdsCsv,
} from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './MaterialFormDrawer.module.css';

interface MaterialFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: StudyMaterial | null;
}

export function MaterialFormDrawer({ open, onOpenChange, editing }: MaterialFormDrawerProps) {
  const isEdit = Boolean(editing);
  const [subjectId, setSubjectId] = React.useState('');
  const [courseId, setCourseId] = React.useState('');
  const [chapterId, setChapterId] = React.useState('');
  const [topicId, setTopicId] = React.useState('');
  const [materialType, setMaterialType] = React.useState<MaterialType>('notes');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [externalUrl, setExternalUrl] = React.useState('');
  const [fileUrl, setFileUrl] = React.useState('');
  const [storageKey, setStorageKey] = React.useState('');
  const [batchIdsInput, setBatchIdsInput] = React.useState('');
  const [publishNow, setPublishNow] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const createMutation = useCreateMaterial();
  const updateMutation = useUpdateMaterial();
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setFieldErrors({});
    if (editing) {
      setSubjectId(String(editing.subject_id));
      setCourseId(editing.course_id !== null ? String(editing.course_id) : '');
      setChapterId(editing.chapter_id !== null ? String(editing.chapter_id) : '');
      setTopicId(editing.topic_id !== null ? String(editing.topic_id) : '');
      setMaterialType(editing.material_type);
      setTitle(editing.title);
      setDescription(editing.description ?? '');
      setExternalUrl(editing.external_url ?? '');
      setFileUrl(editing.file_url ?? '');
      setStorageKey(editing.object_key ?? '');
      setBatchIdsInput(editing.batchIds ? editing.batchIds.join(', ') : '');
      setPublishNow(false);
    } else {
      setSubjectId('');
      setCourseId('');
      setChapterId('');
      setTopicId('');
      setMaterialType('notes');
      setTitle('');
      setDescription('');
      setExternalUrl('');
      setFileUrl('');
      setStorageKey('');
      setBatchIdsInput('');
      setPublishNow(false);
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = materialFormSchema.safeParse({
      subjectId,
      courseId,
      chapterId,
      topicId,
      materialType,
      title,
      description,
      externalUrl,
      fileUrl,
      storageKey,
      batchIdsInput,
      publishNow,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    const batchIds = parseBatchIdsCsv(parsed.data.batchIdsInput);
    const toOptNum = (v?: string) => (v && v.trim() ? Number(v) : undefined);

    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            courseId: toOptNum(parsed.data.courseId) ?? null,
            chapterId: toOptNum(parsed.data.chapterId) ?? null,
            topicId: toOptNum(parsed.data.topicId) ?? null,
            materialType: parsed.data.materialType,
            title: parsed.data.title,
            description: parsed.data.description?.trim() ? parsed.data.description.trim() : null,
            externalUrl: parsed.data.externalUrl?.trim() ? parsed.data.externalUrl.trim() : null,
            fileUrl: parsed.data.fileUrl?.trim() ? parsed.data.fileUrl.trim() : null,
            storageKey: parsed.data.storageKey?.trim() ? parsed.data.storageKey.trim() : null,
            ...(batchIds !== undefined ? { batchIds } : {}),
          },
        });
        notifySuccess('Material updated', `"${parsed.data.title}" has been saved.`);
      } else {
        await createMutation.mutateAsync({
          subjectId: parsed.data.subjectId,
          courseId: toOptNum(parsed.data.courseId),
          chapterId: toOptNum(parsed.data.chapterId),
          topicId: toOptNum(parsed.data.topicId),
          materialType: parsed.data.materialType,
          title: parsed.data.title,
          description: parsed.data.description?.trim() || undefined,
          externalUrl: parsed.data.externalUrl?.trim() || undefined,
          fileUrl: parsed.data.fileUrl?.trim() || undefined,
          storageKey: parsed.data.storageKey?.trim() || undefined,
          batchIds,
          publishNow: parsed.data.publishNow,
        });
        notifySuccess(
          parsed.data.publishNow ? 'Material published' : 'Material saved as draft',
          `"${parsed.data.title}" created successfully.`,
        );
      }
      onOpenChange(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to save study material.');
      setError(msg);
      notifyError('Save failed', msg);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEdit ? 'Edit Study Material' : 'Share Study Material'}
      description="Share notes or external resource links (such as Google Drive) supported by the backend."
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="material-form" isLoading={isPending} loadingText="Saving...">
            {isEdit ? 'Save Changes' : 'Save Material'}
          </Button>
        </div>
      }
    >
      <form id="material-form" onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && (
          <InlineAlert variant="danger" title="Could not save material">
            {error}
          </InlineAlert>
        )}

        <FormField id="mat-title" label="Title" required error={fieldErrors.title}>
          <Input
            id="mat-title"
            value={title}
            maxLength={200}
            placeholder="e.g. Quadratic Equations Notes"
            onChange={(e) => setTitle(e.target.value)}
            hasError={Boolean(fieldErrors.title)}
          />
        </FormField>

        <div className={styles.twoCol}>
          <FormField id="mat-subject-id" label="Subject ID" required error={fieldErrors.subjectId}>
            <Input
              id="mat-subject-id"
              type="number"
              min={1}
              step={1}
              disabled={isEdit}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              hasError={Boolean(fieldErrors.subjectId)}
            />
          </FormField>

          <FormField id="mat-type" label="Material Type" required error={fieldErrors.materialType}>
            <Select value={materialType} onValueChange={(v) => setMaterialType(v as MaterialType)}>
              <SelectTrigger id="mat-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(MATERIAL_TYPE_LABELS).map(([val, label]) => (
                  <SelectItem key={val} value={val}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>

        <FormField id="mat-external-url" label="External URL (e.g. Google Drive)" error={fieldErrors.externalUrl}>
          <Input
            id="mat-external-url"
            type="url"
            placeholder="https://drive.google.com/..."
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            hasError={Boolean(fieldErrors.externalUrl)}
          />
        </FormField>

        <FormField id="mat-file-url" label="File URL (Optional)" error={fieldErrors.fileUrl}>
          <Input
            id="mat-file-url"
            type="url"
            placeholder="https://..."
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            hasError={Boolean(fieldErrors.fileUrl)}
          />
        </FormField>

        <FormField id="mat-batches" label="Batch IDs (comma-separated)" helperText="Optional, e.g. 1, 2" error={fieldErrors.batchIdsInput}>
          <Input
            id="mat-batches"
            placeholder="e.g. 1, 2"
            value={batchIdsInput}
            onChange={(e) => setBatchIdsInput(e.target.value)}
          />
        </FormField>

        <div className={styles.twoCol}>
          <FormField id="mat-course-id" label="Course ID" error={fieldErrors.courseId}>
            <Input
              id="mat-course-id"
              type="number"
              min={1}
              step={1}
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            />
          </FormField>

          <FormField id="mat-storage-key" label="Storage Key" error={fieldErrors.storageKey}>
            <Input
              id="mat-storage-key"
              maxLength={255}
              value={storageKey}
              onChange={(e) => setStorageKey(e.target.value)}
            />
          </FormField>
        </div>

        <div className={styles.twoCol}>
          <FormField id="mat-chapter-id" label="Chapter ID" error={fieldErrors.chapterId}>
            <Input
              id="mat-chapter-id"
              type="number"
              min={1}
              step={1}
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
            />
          </FormField>

          <FormField id="mat-topic-id" label="Topic ID" error={fieldErrors.topicId}>
            <Input
              id="mat-topic-id"
              type="number"
              min={1}
              step={1}
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="mat-desc" label="Description" error={fieldErrors.description}>
          <Textarea
            id="mat-desc"
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional summary or study instructions..."
          />
        </FormField>

        {!isEdit && (
          <label className={styles.checkboxRow}>
            <Checkbox checked={publishNow} onCheckedChange={(v) => setPublishNow(v === true)} />
            <span>Publish immediately after saving</span>
          </label>
        )}
      </form>
    </SideDrawer>
  );
}
