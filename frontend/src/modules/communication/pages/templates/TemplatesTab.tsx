import * as React from 'react';
import { Plus } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/modals/Overlays';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCreateTemplate, useTemplates, useUpdateTemplate } from '../../hooks/useCommunication';
import type { MessageType, NotificationTemplateDto, TemplateStatus } from '../../types/communication.types';

interface TemplatesTabProps {
  apiConfigured: boolean;
  isAdmin: boolean;
}

export function TemplatesTab({ apiConfigured, isAdmin }: TemplatesTabProps) {
  const [createOpen, setCreateOpen] = React.useState(false);
  const [code, setCode] = React.useState('');
  const [category, setCategory] = React.useState<MessageType>('notice');
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');

  const templatesQuery = useTemplates(apiConfigured, { page: 1, limit: 25 });
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();

  const cols: DataTableColumn<Omit<NotificationTemplateDto, 'id'> & { id: string }>[] = [
    {
      key: 'code',
      header: 'Template',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-text-primary">{r.code}</p>
          <p className="text-xs text-text-muted">{r.title ?? r.category}</p>
        </div>
      ),
    },
    {
      key: 'body',
      header: 'Body',
      render: (r) => <p className="max-w-md truncate text-xs text-text-secondary">{r.body}</p>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === 'approved' ? 'success' : r.status === 'draft' ? 'warning' : 'neutral'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) =>
        isAdmin && r.status !== 'approved' ? (
          <Button
            variant="outline"
            size="sm"
            disabled={updateTemplate.isPending}
            onClick={() =>
              updateTemplate.mutate({
                templateId: Number(r.id),
                payload: { status: 'approved' as TemplateStatus },
              })
            }
          >
            Approve
          </Button>
        ) : null,
    },
  ];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createTemplate.mutate(
      {
        code: code.trim(),
        category,
        title: title.trim() || undefined,
        body: body.trim(),
        status: 'draft',
      },
      {
        onSuccess: () => {
          setCode('');
          setTitle('');
          setBody('');
          setCreateOpen(false);
        },
      },
    );
  };

  return (
    <>
      <div className="space-y-4">
        {isAdmin && (
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Template
            </Button>
          </div>
        )}

        <DataTable
          columns={cols}
          data={(templatesQuery.data?.data ?? []).map((t) => ({ ...t, id: String(t.id) }))}
          isLoading={templatesQuery.isLoading}
          emptyTitle="No notification templates"
          emptyDescription="Approved message templates for WhatsApp Click-to-Chat appear here."
        />
      </div>

      <Modal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New Message Template"
        description="Use safe {{variable}} placeholders (no raw URLs or scripts)."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              Code (lowercase_underscore)
            </label>
            <Input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g., notice_general_v2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Category</label>
            <Select value={category} onValueChange={(v) => setCategory(v as MessageType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="notice">Notice</SelectItem>
                <SelectItem value="absence">Absence</SelectItem>
                <SelectItem value="result">Result</SelectItem>
                <SelectItem value="fee_due">Fee Due</SelectItem>
                <SelectItem value="ptm">PTM</SelectItem>
                <SelectItem value="individual">Individual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="General Batch Notice"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Body</label>
            <Textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Dear {{guardianName}}, notice for {{studentName}}: {{noticeBody}}"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createTemplate.isPending}>
              {createTemplate.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
