import * as React from 'react';
import { CheckCircle2, ExternalLink, RefreshCw, Send, SkipForward, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  useConfirmManualSent,
  useFailManualMessage,
  useGenerateWhatsAppLink,
  useRetryManualMessage,
  useSkipManualMessage,
  useUpdateRecipientPhone,
} from '../hooks/useCommunication';
import type { ManualDispatchRecord, ManualDispatchStatus } from '../types/communication.types';

interface WhatsAppDispatchDrawerProps {
  record: ManualDispatchRecord | null;
  onClose: () => void;
}

export function toneForDispatchStatus(
  status: ManualDispatchStatus,
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'MANUALLY_SENT') return 'success';
  if (status === 'LINK_GENERATED' || status === 'READY') return 'info';
  if (status === 'SCHEDULED' || status === 'SKIPPED') return 'warning';
  if (status === 'FAILED' || status === 'CANCELLED') return 'danger';
  return 'neutral';
}

export function WhatsAppDispatchDrawer({ record, onClose }: WhatsAppDispatchDrawerProps) {
  const [localRecord, setLocalRecord] = React.useState<ManualDispatchRecord | null>(record);
  const [generatedUrl, setGeneratedUrl] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [phoneInput, setPhoneInput] = React.useState('');
  const [guardianNameInput, setGuardianNameInput] = React.useState('');
  const [showPhoneForm, setShowPhoneForm] = React.useState(false);

  React.useEffect(() => {
    setLocalRecord(record);
    setGeneratedUrl(null);
    setReason('');
    setErrorMsg(null);
    setPhoneInput('');
    setGuardianNameInput('');
    setShowPhoneForm(
      Boolean(record && (record.dispatchStatus === 'SUPPRESSED' || !record.recipientMasked)),
    );
  }, [record]);

  const generateLink = useGenerateWhatsAppLink();
  const confirmSent = useConfirmManualSent();
  const skipMsg = useSkipManualMessage();
  const failMsg = useFailManualMessage();
  const retryMsg = useRetryManualMessage();
  const updatePhone = useUpdateRecipientPhone();

  const activeRecord = localRecord ?? record;
  if (!activeRecord) return null;

  const canGenerateLink =
    activeRecord.dispatchStatus === 'READY' ||
    activeRecord.dispatchStatus === 'LINK_GENERATED' ||
    activeRecord.dispatchStatus === 'SCHEDULED';
  const canConfirmSent =
    activeRecord.dispatchStatus === 'LINK_GENERATED' || activeRecord.dispatchStatus === 'READY';
  const canRetry =
    activeRecord.dispatchStatus === 'FAILED' ||
    activeRecord.dispatchStatus === 'SKIPPED' ||
    activeRecord.dispatchStatus === 'CANCELLED';

  const handleGenerate = () => {
    setErrorMsg(null);
    generateLink.mutate(activeRecord.id, {
      onSuccess: (res) => {
        setGeneratedUrl(res.data.whatsappUrl);
        window.open(res.data.whatsappUrl, '_blank', 'noopener,noreferrer');
      },
      onError: (err: unknown) => {
        const msg =
          (err as { message?: string })?.message ?? 'Unable to generate WhatsApp Click-to-Chat link.';
        setErrorMsg(msg);
        setShowPhoneForm(true);
      },
    });
  };

  const handleSavePhoneAndSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim()) return;
    setErrorMsg(null);
    try {
      const updated = await updatePhone.mutateAsync({
        messageId: activeRecord.id,
        phone: phoneInput.trim(),
        guardianName: guardianNameInput.trim() || undefined,
      });
      setLocalRecord(updated.data);
      setShowPhoneForm(false);
      setPhoneInput('');

      const linkRes = await generateLink.mutateAsync(updated.data.id);
      setGeneratedUrl(linkRes.data.whatsappUrl);
      window.open(linkRes.data.whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      setErrorMsg(
        (err as { message?: string })?.message ??
          'Unable to save WhatsApp number or generate link.',
      );
    }
  };

  return (
    <SideDrawer
      open={Boolean(record)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`WhatsApp Dispatch #${activeRecord.id}`}
      description={`${activeRecord.studentName} · ${activeRecord.batchName} (${activeRecord.messageType})`}
      size="md"
      footer={
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge
            label={activeRecord.dispatchStatus}
            tone={toneForDispatchStatus(activeRecord.dispatchStatus)}
          />
          <span className="text-xs text-text-muted">
            Links generated: {activeRecord.linkGenerationCount} · v{activeRecord.version}
          </span>
        </div>

        <Card className="space-y-2 p-4 text-xs">
          <div className="flex justify-between">
            <span className="text-text-muted">Primary Guardian</span>
            <span className="font-medium text-text-primary">{activeRecord.guardianName ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Recipient Phone</span>
            <span className="font-mono text-text-primary">{activeRecord.recipientMasked ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Eligibility</span>
            <span className="text-text-secondary">{activeRecord.eligibilityStatus}</span>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
            Rendered Message
          </p>
          <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-text-primary">
            {activeRecord.renderedMessage}
          </p>
        </Card>

        {(activeRecord.dispatchStatus === 'SUPPRESSED' || showPhoneForm) && (
          <div className="space-y-3 rounded-lg border border-warning/40 bg-warning/5 p-4">
            <InlineAlert variant="warning" title="WhatsApp number missing or not opted in">
              Add the guardian&apos;s WhatsApp number below to enable Click-to-Chat and send this
              message immediately.
            </InlineAlert>
            <form onSubmit={handleSavePhoneAndSend} className="space-y-3">
              {!activeRecord.guardianName && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-text-secondary">
                    Guardian Name (optional)
                  </label>
                  <Input
                    value={guardianNameInput}
                    onChange={(e) => setGuardianNameInput(e.target.value)}
                    placeholder="e.g. Rajesh Patil"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-text-secondary">
                  WhatsApp Phone Number
                </label>
                <Input
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+91 98765 43210 or 9876543210"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={updatePhone.isPending || generateLink.isPending}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {updatePhone.isPending || generateLink.isPending
                  ? 'Saving & Opening WhatsApp...'
                  : 'Save Number & Send on WhatsApp'}
              </Button>
            </form>
          </div>
        )}

        {errorMsg && (
          <InlineAlert variant="danger" title="Action failed">
            {errorMsg}
          </InlineAlert>
        )}

        {generatedUrl && (
          <InlineAlert variant="info" title="WhatsApp link ready">
            <a
              href={generatedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium underline"
            >
              Open in WhatsApp <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </InlineAlert>
        )}

        <div className="flex flex-wrap gap-2">
          {canGenerateLink && (
            <Button
              size="sm"
              disabled={generateLink.isPending}
              onClick={handleGenerate}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {generateLink.isPending ? 'Generating...' : 'Open WhatsApp Link'}
            </Button>
          )}
          {canConfirmSent && (
            <Button
              variant="outline"
              size="sm"
              disabled={confirmSent.isPending}
              onClick={() =>
                confirmSent.mutate(
                  { messageId: activeRecord.id },
                  {
                    onSuccess: () => onClose(),
                    onError: (e: unknown) =>
                      setErrorMsg((e as { message?: string })?.message ?? 'Failed'),
                  },
                )
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              Confirm Sent
            </Button>
          )}
          {canRetry && (
            <Button
              variant="outline"
              size="sm"
              disabled={retryMsg.isPending}
              onClick={() =>
                retryMsg.mutate(activeRecord.id, {
                  onSuccess: () => onClose(),
                  onError: (e: unknown) =>
                    setErrorMsg((e as { message?: string })?.message ?? 'Failed'),
                })
              }
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          )}
        </div>

        {(canGenerateLink || canConfirmSent) && (
          <div className="space-y-2 border-t border-divider pt-3">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional reason for skip or failure..."
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!reason.trim() || skipMsg.isPending}
                onClick={() =>
                  skipMsg.mutate(
                    { messageId: activeRecord.id, reason: reason.trim() },
                    { onSuccess: () => onClose() },
                  )
                }
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                Skip
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!reason.trim() || failMsg.isPending}
                onClick={() =>
                  failMsg.mutate(
                    { messageId: activeRecord.id, reason: reason.trim() },
                    { onSuccess: () => onClose() },
                  )
                }
              >
                <XCircle className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                Mark Failed
              </Button>
            </div>
          </div>
        )}
      </div>
    </SideDrawer>
  );
}
