import * as React from 'react';
import { ExternalLink, Send } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { formatShortDate, formatTimeInInstituteTZ } from '@/utils/formatters';
import { useAddDoubtReply, useDoubt, useDoubtStatusAction } from '../../hooks/useLearning';
import { doubtReplyFormSchema } from '../../schemas/learning.schema';
import {
  getApiErrorMessage,
  getDoubtStatusMeta,
  isSafeHttpUrl,
} from '../shared/learningFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './DoubtThreadDrawer.module.css';

interface DoubtThreadDrawerProps {
  doubtId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DoubtThreadDrawer({ doubtId, open, onOpenChange }: DoubtThreadDrawerProps) {
  const doubtQuery = useDoubt(doubtId, open);
  const replyMutation = useAddDoubtReply();
  const statusMutation = useDoubtStatusAction();

  const [reply, setReply] = React.useState('');
  const [fileUrl, setFileUrl] = React.useState('');
  const [error, setError] = React.useState<string | undefined>(undefined);

  const doubt = doubtQuery.data?.data;
  const meta = doubt ? getDoubtStatusMeta(doubt.lifecycle_status) : null;

  const handleReply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!doubtId) return;
    setError(undefined);

    const parsed = doubtReplyFormSchema.safeParse({ reply, fileUrl });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }

    try {
      await replyMutation.mutateAsync({
        doubtId,
        payload: {
          reply: parsed.data.reply,
          fileUrl: parsed.data.fileUrl?.trim() || undefined,
        },
      });
      setReply('');
      setFileUrl('');
      notifySuccess('Reply posted');
    } catch (err) {
      notifyError('Reply failed', getApiErrorMessage(err, 'Unable to send reply.'));
    }
  };

  const handleToggleStatus = async () => {
    if (!doubt) return;
    const action = doubt.status === 'resolved' ? 'reopen' : 'resolve';
    try {
      await statusMutation.mutateAsync({ doubtId: doubt.id, action });
      notifySuccess(action === 'resolve' ? 'Doubt resolved' : 'Doubt reopened');
    } catch (err) {
      notifyError('Status update failed', getApiErrorMessage(err, `Unable to ${action} doubt.`));
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={doubt ? `Doubt Thread #${doubt.id}` : 'Doubt Thread'}
      description={doubt ? `${doubt.batch_name} · ${doubt.subject_name}` : undefined}
      footer={
        <div className={styles.footerActions}>
          {doubt && (
            <Button
              variant={doubt.status === 'resolved' ? 'outline' : 'secondary'}
              size="sm"
              isLoading={statusMutation.isPending}
              onClick={() => void handleToggleStatus()}
            >
              {doubt.status === 'resolved' ? 'Reopen Doubt' : 'Mark Resolved'}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      }
    >
      {doubtQuery.isLoading && <p className="text-sm text-text-muted">Loading thread…</p>}
      {doubt && (
        <div className={styles.container}>
          <div className={styles.questionCard}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-text-secondary">
                {doubt.student_name} · {formatShortDate(doubt.created_at)}
              </span>
              {meta && <StatusBadge label={meta.label} tone={meta.tone} />}
            </div>
            <p className={styles.questionText}>{doubt.question}</p>
            {isSafeHttpUrl(doubt.file_url) && (
              <a
                href={doubt.file_url as string}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                Open attachment <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className={styles.replies}>
            <h3 className="text-sm font-semibold text-text-primary">
              Replies ({doubt.replies.length})
            </h3>
            {doubt.replies.length === 0 ? (
              <p className="text-sm text-text-muted">No replies yet.</p>
            ) : (
              doubt.replies.map((r) => (
                <div key={r.id} className={styles.replyCard}>
                  <div className={styles.replyMeta}>
                    <span>
                      <strong className="text-text-primary">{r.author_name}</strong> ({r.author_role})
                    </span>
                    <span className="tabular-nums">
                      {formatShortDate(r.created_at)} · {formatTimeInInstituteTZ(r.created_at)}
                    </span>
                  </div>
                  <p className={styles.replyBody}>{r.reply}</p>
                  {isSafeHttpUrl(r.file_url) && (
                    <a
                      href={r.file_url as string}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      Open link <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleReply} className={styles.replyForm} noValidate>
            <FormField id="doubt-reply-text" label="Add Reply" required error={error}>
              <Textarea
                id="doubt-reply-text"
                maxLength={5000}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write a helpful response..."
              />
            </FormField>
            <FormField id="doubt-reply-url" label="Attachment URL (optional)">
              <Input
                id="doubt-reply-url"
                type="url"
                placeholder="https://..."
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end">
              <Button type="submit" size="sm" isLoading={replyMutation.isPending}>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Send Reply
              </Button>
            </div>
          </form>
        </div>
      )}
    </SideDrawer>
  );
}
