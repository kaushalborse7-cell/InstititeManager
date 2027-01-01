import * as React from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DataTable, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import {
  useCreateSavedReport,
  useDeleteSavedReport,
  useExportsHistory,
  useGenerateExport,
  useSavedReports,
} from '../../hooks/useReports';
import type { ExportFormat, ReportExportItem, ReportKey, SavedReportItem } from '../../types/reports.types';

interface SavedAndExportsProps {
  apiConfigured: boolean;
  isAdmin: boolean;
  isStudent: boolean;
}

const REPORT_OPTIONS: Array<{ key: ReportKey; label: string; adminOnly?: boolean }> = [
  { key: 'fee-collection', label: 'Fee Collection', adminOnly: true },
  { key: 'fee-outstanding', label: 'Fee Outstanding', adminOnly: true },
  { key: 'attendance', label: 'Attendance Summary' },
  { key: 'attendance-shortage', label: 'Attendance Shortage' },
  { key: 'examination', label: 'Examination Report' },
  { key: 'academic', label: 'Academic Summary' },
  { key: 'homework', label: 'Homework Completion' },
  { key: 'syllabus', label: 'Syllabus Progress' },
  { key: 'student', label: 'Student Directory Report' },
  { key: 'batch', label: 'Batch Summary Report' },
  { key: 'teacher', label: 'Teacher Workload', adminOnly: true },
];

export function SavedAndExports({ apiConfigured, isAdmin, isStudent }: SavedAndExportsProps) {
  const [reportKey, setReportKey] = React.useState<ReportKey>(isAdmin ? 'fee-collection' : 'attendance');
  const [format, setFormat] = React.useState<ExportFormat>('pdf');
  const [saveName, setSaveName] = React.useState('');

  const savedQuery = useSavedReports(apiConfigured);
  const exportsQuery = useExportsHistory(apiConfigured, { page: 1, limit: 15 });
  const createSaved = useCreateSavedReport();
  const deleteSaved = useDeleteSavedReport();
  const generateExport = useGenerateExport();

  const availableOptions = REPORT_OPTIONS.filter((opt) => !opt.adminOnly || isAdmin);

  const savedCols: DataTableColumn<Omit<SavedReportItem, 'id'> & { id: string }>[] = [
    {
      key: 'name',
      header: 'Saved Report Name',
      render: (r) => <span className="font-medium text-text-primary">{r.name}</span>,
    },
    {
      key: 'report_key',
      header: 'Report Key',
      render: (r) => <span className="font-mono text-xs text-text-secondary">{r.report_key}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={generateExport.isPending}
            onClick={() =>
              generateExport.mutate({
                reportKey: r.report_key,
                format: 'pdf',
                filters: JSON.parse(r.filters_json || '{}'),
              })
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            PDF
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => deleteSaved.mutate(Number(r.id))}
          >
            <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const exportCols: DataTableColumn<Omit<ReportExportItem, 'id'> & { id: string }>[] = [
    {
      key: 'report_key',
      header: 'Report',
      render: (r) => <span className="font-mono text-xs text-text-primary">{r.report_key}</span>,
    },
    {
      key: 'format',
      header: 'Format',
      render: (r) => <span className="uppercase">{r.format}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === 'ready' ? 'success' : r.status === 'failed' ? 'danger' : 'warning'}
        />
      ),
    },
    {
      key: 'created_at',
      header: 'Generated At',
      render: (r) => <span className="text-xs text-text-secondary tabular-nums">{r.created_at}</span>,
    },
  ];

  const savedRows = (savedQuery.data?.data ?? []).map((s) => ({ ...s, id: String(s.id) }));
  const exportRows = (exportsQuery.data?.data ?? []).map((e) => ({ ...e, id: String(e.id) }));

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h4 className="text-sm font-semibold text-text-primary">Generate Export or Save Preset</h4>
        <p className="mt-0.5 text-xs text-text-muted">
          Stream genuine binary PDF or Excel (.xlsx) files directly from D1 data.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="w-56">
            <Select value={reportKey} onValueChange={(v) => setReportKey(v as ReportKey)}>
              <SelectTrigger>
                <SelectValue placeholder="Report Type" />
              </SelectTrigger>
              <SelectContent>
                {availableOptions.map((opt) => (
                  <SelectItem key={opt.key} value={opt.key}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-32">
            <Select value={format} onValueChange={(v) => setFormat(v as ExportFormat)}>
              <SelectTrigger>
                <SelectValue placeholder="Format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pdf">PDF</SelectItem>
                <SelectItem value="xlsx">Excel (.xlsx)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            disabled={!apiConfigured || generateExport.isPending}
            onClick={() => generateExport.mutate({ reportKey, format, filters: {} })}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {generateExport.isPending ? 'Generating...' : 'Download Now'}
          </Button>
          {!isStudent && (
            <>
              <Input
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Preset name..."
                className="w-48"
              />
              <Button
                variant="outline"
                disabled={!apiConfigured || !saveName.trim() || createSaved.isPending}
                onClick={() => {
                  createSaved.mutate(
                    { reportKey, name: saveName.trim(), filters: {} },
                    { onSuccess: () => setSaveName('') },
                  );
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Save Preset
              </Button>
            </>
          )}
        </div>
      </Card>

      <DataTable
        columns={savedCols}
        data={savedRows}
        isLoading={savedQuery.isLoading}
        emptyTitle="No saved report presets"
        emptyDescription="Save your frequent report filters above for one-click access."
      />

      <DataTable
        columns={exportCols}
        data={exportRows}
        isLoading={exportsQuery.isLoading}
        emptyTitle="No export history yet"
        emptyDescription="Generated PDF and Excel downloads will be logged here."
      />
    </div>
  );
}
