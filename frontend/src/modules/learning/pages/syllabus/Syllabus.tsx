import * as React from 'react';
import { BarChart3, Pencil, Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { ConfirmDialog } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  getApiErrorMessage,
  getTopicStatusMeta,
} from '../../components/shared/learningFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { ChapterFormDrawer } from '../../components/syllabus/ChapterFormDrawer';
import { SyllabusSummaryDrawer } from '../../components/syllabus/SyllabusSummaryDrawer';
import { TopicFormDrawer } from '../../components/syllabus/TopicFormDrawer';
import {
  useDeleteChapter,
  useDeleteTopic,
  useSyllabus,
} from '../../hooks/useLearning';
import type { SyllabusChapter, SyllabusTopic } from '../../types/learning.types';
import styles from './Syllabus.module.css';

export function Syllabus({
  canWrite,
  apiConfigured,
}: {
  canWrite: boolean;
  apiConfigured: boolean;
}) {
  const [subjectInput, setSubjectInput] = React.useState('1');
  const parsedSubjectId = React.useMemo(() => {
    const n = Number(subjectInput);
    return Number.isInteger(n) && n > 0 ? n : null;
  }, [subjectInput]);

  const syllabusQuery = useSyllabus(parsedSubjectId, apiConfigured && parsedSubjectId !== null);
  const deleteChapterMutation = useDeleteChapter();
  const deleteTopicMutation = useDeleteTopic();

  const [summaryOpen, setSummaryOpen] = React.useState(false);
  const [chapterDrawer, setChapterDrawer] = React.useState<{
    open: boolean;
    editing: SyllabusChapter | null;
  }>({ open: false, editing: null });
  const [topicDrawer, setTopicDrawer] = React.useState<{
    open: boolean;
    chapterId: number | null;
    editing: SyllabusTopic | null;
  }>({ open: false, chapterId: null, editing: null });
  const [deleteTarget, setDeleteTarget] = React.useState<{
    kind: 'chapter' | 'topic';
    id: number;
    label: string;
  } | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'chapter') {
        await deleteChapterMutation.mutateAsync(deleteTarget.id);
      } else {
        await deleteTopicMutation.mutateAsync(deleteTarget.id);
      }
      notifySuccess(`${deleteTarget.kind === 'chapter' ? 'Chapter' : 'Topic'} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      notifyError('Delete failed', getApiErrorMessage(err, 'Unable to delete item.'));
      setDeleteTarget(null);
    }
  };

  const chapters = syllabusQuery.data?.data.chapters ?? [];

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="syllabus-subject-id" className="text-[13px] font-medium text-text-secondary">
            Subject ID
          </label>
          <Input
            id="syllabus-subject-id"
            type="number"
            min={1}
            step={1}
            className={styles.subjectInput}
            value={subjectInput}
            onChange={(e) => setSubjectInput(e.target.value)}
          />
        </div>

        <div className={styles.toolbarActions}>
          <Button
            variant="secondary"
            size="sm"
            disabled={!apiConfigured}
            onClick={() => setSummaryOpen(true)}
          >
            <BarChart3 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Syllabus Summary
          </Button>
          {canWrite && (
            <Button
              size="sm"
              disabled={!apiConfigured}
              onClick={() => setChapterDrawer({ open: true, editing: null })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Chapter
            </Button>
          )}
        </div>
      </div>

      {!apiConfigured ? (
        <EmptyState
          title="Backend API URL not configured"
          description="Configure VITE_API_BASE_URL to view syllabus chapters and topics."
        />
      ) : syllabusQuery.isError ? (
        <ErrorState
          title="Could not load syllabus"
          description={getApiErrorMessage(syllabusQuery.error, 'Unable to fetch syllabus.')}
          onRetry={() => void syllabusQuery.refetch()}
        />
      ) : chapters.length === 0 && !syllabusQuery.isLoading ? (
        <EmptyState
          title="No syllabus chapters found"
          description={`No chapters exist yet for Subject #${parsedSubjectId ?? '—'}.`}
        />
      ) : (
        chapters.map((chapter) => (
          <section key={chapter.id} className={styles.chapterCard}>
            <div className={styles.chapterHeader}>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">
                  {chapter.sequence}. {chapter.name}
                </h3>
                <p className="text-xs text-text-muted">
                  Chapter #{chapter.id}
                  {chapter.planned_completion_date
                    ? ` · Planned: ${chapter.planned_completion_date}`
                    : ''}
                </p>
              </div>
              {canWrite && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setTopicDrawer({ open: true, chapterId: chapter.id, editing: null })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Topic
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setChapterDrawer({ open: true, editing: chapter })}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDeleteTarget({ kind: 'chapter', id: chapter.id, label: chapter.name })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>

            {chapter.topics.length === 0 ? (
              <div className="p-4 text-xs text-text-muted">No topics added to this chapter yet.</div>
            ) : (
              <div className={styles.topicsWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Seq</th>
                      <th scope="col">Topic</th>
                      <th scope="col">Planned Date</th>
                      <th scope="col">Status</th>
                      {canWrite && <th scope="col" className="text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {chapter.topics.map((topic) => {
                      const meta = getTopicStatusMeta(topic.status);
                      return (
                        <tr key={topic.id}>
                          <td className="tabular-nums">{topic.sequence}</td>
                          <td>
                            <div className="font-medium text-text-primary">{topic.name}</div>
                            {topic.learning_objective && (
                              <div className="text-xs text-text-muted">{topic.learning_objective}</div>
                            )}
                          </td>
                          <td className="tabular-nums">{topic.planned_completion_date ?? '—'}</td>
                          <td>
                            <StatusBadge label={meta.label} tone={meta.tone} />
                          </td>
                          {canWrite && (
                            <td className="text-right">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setTopicDrawer({
                                      open: true,
                                      chapterId: chapter.id,
                                      editing: topic,
                                    })
                                  }
                                >
                                  Edit
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'topic',
                                      id: topic.id,
                                      label: topic.name,
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                                </Button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))
      )}

      <SyllabusSummaryDrawer
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        subjectId={parsedSubjectId ?? undefined}
      />

      <ChapterFormDrawer
        open={chapterDrawer.open}
        onOpenChange={(open) => setChapterDrawer((s) => ({ ...s, open }))}
        defaultSubjectId={parsedSubjectId}
        editing={chapterDrawer.editing}
      />

      <TopicFormDrawer
        open={topicDrawer.open}
        onOpenChange={(open) => setTopicDrawer((s) => ({ ...s, open }))}
        defaultChapterId={topicDrawer.chapterId}
        editing={topicDrawer.editing}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.kind ?? 'item'}?`}
        description={`Are you sure you want to delete "${deleteTarget?.label ?? ''}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
