import * as React from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageLoader } from '@/components/feedback/Loading';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getApiErrorMessage } from '../../components/shared/examFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { useGradingRules, useReplaceGradingRules } from '../../hooks/useExaminations';
import { gradingRuleRowSchema } from '../../schemas/examinations.schema';
import styles from './GradingRules.module.css';

interface RuleDraft {
  key: number;
  grade: string;
  minPercent: string;
  maxPercent: string;
  description: string;
  isPassing: boolean;
}

interface GradingRulesProps {
  isAdmin: boolean;
  apiConfigured: boolean;
}

export function GradingRules({ isAdmin, apiConfigured }: GradingRulesProps) {
  const rulesQuery = useGradingRules(apiConfigured);
  const replaceMutation = useReplaceGradingRules();
  const nextKey = React.useRef(1);
  const [drafts, setDrafts] = React.useState<RuleDraft[]>([]);
  const [rowError, setRowError] = React.useState('');

  React.useEffect(() => {
    const items = rulesQuery.data?.data;
    if (items) {
      setDrafts(
        items.map((r) => ({
          key: nextKey.current++,
          grade: r.grade,
          minPercent: String(r.min_percent),
          maxPercent: String(r.max_percent),
          description: r.description ?? '',
          isPassing: Boolean(r.is_passing),
        })),
      );
      setRowError('');
    }
  }, [rulesQuery.data]);

  const addBand = () => {
    setDrafts((prev) => [
      ...prev,
      {
        key: nextKey.current++,
        grade: '',
        minPercent: '0',
        maxPercent: '100',
        description: '',
        isPassing: true,
      },
    ]);
  };

  const removeBand = (key: number) => {
    setDrafts((prev) => prev.filter((d) => d.key !== key));
  };

  const updateBand = (key: number, patch: Partial<RuleDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  const handleSave = async () => {
    if (drafts.length === 0) {
      setRowError('Add at least one grading band before saving.');
      return;
    }

    const validated = [];
    for (let i = 0; i < drafts.length; i += 1) {
      const row = drafts[i];
      const parsed = gradingRuleRowSchema.safeParse({
        grade: row.grade,
        minPercent: row.minPercent,
        maxPercent: row.maxPercent,
        description: row.description || undefined,
        isPassing: row.isPassing,
      });
      if (!parsed.success) {
        setRowError(`Row ${i + 1}: ${parsed.error.issues[0]?.message ?? 'Invalid grading rule.'}`);
        return;
      }
      validated.push({
        grade: parsed.data.grade,
        minPercent: parsed.data.minPercent,
        maxPercent: parsed.data.maxPercent,
        description: parsed.data.description,
        isPassing: parsed.data.isPassing,
      });
    }

    setRowError('');
    try {
      await replaceMutation.mutateAsync({ rules: validated });
      notifySuccess('Grading rules updated', `Saved ${validated.length} grading band(s).`);
    } catch (err) {
      notifyError(
        'Failed to save grading rules',
        getApiErrorMessage(err, 'Check overlapping ranges and try again.'),
      );
    }
  };

  if (rulesQuery.isLoading) return <PageLoader message="Loading grading rules..." />;
  if (rulesQuery.isError) {
    return (
      <ErrorState
        title="Unable to load grading rules"
        description={getApiErrorMessage(rulesQuery.error, 'Request failed.')}
        onRetry={() => void rulesQuery.refetch()}
      />
    );
  }

  const rules = rulesQuery.data?.data ?? [];

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div>
            <h3 className={styles.title}>Grade Bands</h3>
            <p className={styles.subtitle}>
              Backend uses these percentage bands when calculating report card grades.
            </p>
          </div>
          {isAdmin && (
            <div className={styles.headerActions}>
              <Button type="button" variant="outline" size="sm" onClick={addBand}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Band
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSave()}
                isLoading={replaceMutation.isPending}
                disabled={!apiConfigured}
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Rules
              </Button>
            </div>
          )}
        </div>

        {rowError && <p className={styles.errorText}>{rowError}</p>}

        {!isAdmin ? (
          rules.length === 0 ? (
            <EmptyState
              title="No grading rules configured"
              description="An administrator can configure percentage-to-grade mappings here."
            />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Grade</th>
                    <th className={styles.numCol}>Min %</th>
                    <th className={styles.numCol}>Max %</th>
                    <th>Result</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((r) => (
                    <tr key={r.id}>
                      <td className={styles.gradeCell}>{r.grade}</td>
                      <td className={styles.numCol}>{r.min_percent}%</td>
                      <td className={styles.numCol}>{r.max_percent}%</td>
                      <td>
                        <StatusBadge
                          tone={r.is_passing ? 'success' : 'danger'}
                          label={r.is_passing ? 'Pass' : 'Fail'}
                        />
                      </td>
                      <td className={styles.descCell}>{r.description || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : drafts.length === 0 ? (
          <EmptyState
            title="No grading bands"
            description="Click Add Band to configure percentage ranges for grades."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Grade</th>
                  <th>Min %</th>
                  <th>Max %</th>
                  <th>Description</th>
                  <th>Passing</th>
                  <th className={styles.actionCol}>Remove</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((row) => (
                  <tr key={row.key}>
                    <td>
                      <Input
                        value={row.grade}
                        onChange={(e) => updateBand(row.key, { grade: e.target.value })}
                        placeholder="e.g. A+"
                        className={styles.gradeInput}
                      />
                    </td>
                    <td>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={row.minPercent}
                        onChange={(e) => updateBand(row.key, { minPercent: e.target.value })}
                        className={styles.numInput}
                      />
                    </td>
                    <td>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={row.maxPercent}
                        onChange={(e) => updateBand(row.key, { maxPercent: e.target.value })}
                        className={styles.numInput}
                      />
                    </td>
                    <td>
                      <Input
                        value={row.description}
                        onChange={(e) => updateBand(row.key, { description: e.target.value })}
                        placeholder="Optional description"
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={row.isPassing}
                        onChange={(e) => updateBand(row.key, { isPassing: e.target.checked })}
                        aria-label={`Passing band for ${row.grade || 'grade'}`}
                      />
                    </td>
                    <td className={styles.actionCol}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeBand(row.key)}
                        aria-label={`Remove band ${row.grade}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
