import * as React from 'react';
import { Eye, Search } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageLoader } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getApiErrorMessage, getOutcomeMeta } from '../../components/shared/examFormatters';
import { useReportCards, useResultsPreview } from '../../hooks/useExaminations';
import type { ReportCard } from '../../types/examinations.types';
import styles from './Results.module.css';

interface ResultsProps {
  canWrite: boolean;
  apiConfigured: boolean;
  initialExamId?: number | null;
}

export function Results({ canWrite, apiConfigured, initialExamId = null }: ResultsProps) {
  const [examIdInput, setExamIdInput] = React.useState(initialExamId ? String(initialExamId) : '');
  const [studentIdInput, setStudentIdInput] = React.useState('');
  const [activeExamId, setActiveExamId] = React.useState<number | null>(initialExamId);
  const [activeStudentId, setActiveStudentId] = React.useState<number | undefined>(undefined);
  const [mode, setMode] = React.useState<'preview' | 'report'>(canWrite ? 'preview' : 'report');
  const [detailCard, setDetailCard] = React.useState<ReportCard | null>(null);

  React.useEffect(() => {
    if (initialExamId) {
      setExamIdInput(String(initialExamId));
      setActiveExamId(initialExamId);
    }
  }, [initialExamId]);

  const previewQuery = useResultsPreview(
    activeExamId,
    canWrite && mode === 'preview' && apiConfigured,
  );
  const reportCardsQuery = useReportCards(
    activeExamId,
    activeStudentId,
    (mode === 'report' || !canWrite) && apiConfigured,
  );

  const handleLoad = (e: React.FormEvent) => {
    e.preventDefault();
    const id = Number(examIdInput.trim());
    if (!Number.isInteger(id) || id <= 0) return;
    setActiveExamId(id);
    if (studentIdInput.trim()) {
      const sId = Number(studentIdInput.trim());
      setActiveStudentId(Number.isInteger(sId) && sId > 0 ? sId : undefined);
    } else {
      setActiveStudentId(undefined);
    }
  };

  const activeQuery = canWrite && mode === 'preview' ? previewQuery : reportCardsQuery;

  const cards: ReportCard[] = React.useMemo(() => {
    if (canWrite && mode === 'preview') {
      return previewQuery.data?.data.cards ?? [];
    }
    const resp = reportCardsQuery.data?.data;
    if (!resp) return [];
    if (resp.reportCards) return resp.reportCards;
    if (resp.reportCard) return [resp.reportCard];
    return [];
  }, [canWrite, mode, previewQuery.data, reportCardsQuery.data]);

  return (
    <div className={styles.container}>
      <form className={styles.selectorCard} onSubmit={handleLoad}>
        <div className={styles.selectorRow}>
          <div className={styles.inputs}>
            <FormField label="Examination ID" id="res-exam-id">
              <Input
                id="res-exam-id"
                type="number"
                min={1}
                step={1}
                value={examIdInput}
                onChange={(e) => setExamIdInput(e.target.value)}
                placeholder="e.g. 1"
                className={styles.idInput}
              />
            </FormField>

            {canWrite && mode === 'report' && (
              <FormField label="Student ID (Optional)" id="res-student-id">
                <Input
                  id="res-student-id"
                  type="number"
                  min={1}
                  step={1}
                  value={studentIdInput}
                  onChange={(e) => setStudentIdInput(e.target.value)}
                  placeholder="All students"
                  className={styles.idInput}
                />
              </FormField>
            )}

            <div className={styles.loadBtnWrap}>
              <Button type="submit" disabled={!apiConfigured || !examIdInput.trim()}>
                <Search className="h-4 w-4" aria-hidden="true" />
                Load Results
              </Button>
            </div>
          </div>

          {canWrite && (
            <div className={styles.modeToggle} role="group" aria-label="Results view mode">
              <Button
                type="button"
                variant={mode === 'preview' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setMode('preview')}
              >
                Preview Results
              </Button>
              <Button
                type="button"
                variant={mode === 'report' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setMode('report')}
              >
                Report Cards
              </Button>
            </div>
          )}
        </div>
      </form>

      {!activeExamId ? (
        <EmptyState
          title="Enter an examination ID"
          description={
            canWrite
              ? 'Preview calculated results before publication or inspect published report cards.'
              : 'Enter an examination ID to view your published report card.'
          }
        />
      ) : activeQuery.isLoading ? (
        <PageLoader message="Loading results..." />
      ) : activeQuery.isError ? (
        <ErrorState
          title="Unable to load results"
          description={getApiErrorMessage(
            activeQuery.error,
            canWrite
              ? 'Could not retrieve results for this examination.'
              : 'Results are not published yet or you do not have access.',
          )}
          onRetry={() => void activeQuery.refetch()}
        />
      ) : cards.length === 0 ? (
        <EmptyState
          title="No results available"
          description={
            mode === 'preview'
              ? 'Generate candidates and enter marks to preview examination results.'
              : 'No published report cards were returned for this query.'
          }
        />
      ) : (
        <div className={styles.tableCard}>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.numCol}>Rank</th>
                  <th>Student</th>
                  <th className={styles.numCol}>Marks</th>
                  <th className={styles.numCol}>Percentage</th>
                  <th>Grade</th>
                  <th>Outcome</th>
                  <th className={styles.actionCol}>Breakdown</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((card) => {
                  const outcomeMeta = getOutcomeMeta(card.outcome);
                  return (
                    <tr key={card.candidateId}>
                      <td className={styles.numCol}>{card.rank ?? '—'}</td>
                      <td>
                        <div className={styles.primaryText}>{card.studentName}</div>
                        <div className={styles.subText}>
                          {card.admissionNumber} · ID #{card.studentId}
                        </div>
                      </td>
                      <td className={styles.numCol}>
                        {card.totalMarksObtained} / {card.totalMaxMarks}
                      </td>
                      <td className={styles.numCol}>
                        {card.roundedPercentage}%{' '}
                        <span className={styles.subText}>({card.percentage.toFixed(2)}%)</span>
                      </td>
                      <td className={styles.gradeText}>{card.grade ?? '—'}</td>
                      <td>
                        <StatusBadge tone={outcomeMeta.tone} label={outcomeMeta.label} />
                      </td>
                      <td className={styles.actionCol}>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDetailCard(card)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SideDrawer
        open={Boolean(detailCard)}
        onOpenChange={(open) => {
          if (!open) setDetailCard(null);
        }}
        size="summary"
        title={detailCard ? `Report Card — ${detailCard.studentName}` : 'Report Card Details'}
        description={
          detailCard
            ? `${detailCard.admissionNumber} · Backend-calculated subject breakdown`
            : undefined
        }
      >
        {detailCard && (
          <div className={styles.detailWrap}>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Total</span>
                <span className={styles.summaryVal}>
                  {detailCard.totalMarksObtained} / {detailCard.totalMaxMarks}
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Percentage</span>
                <span className={styles.summaryVal}>{detailCard.roundedPercentage}%</span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Grade</span>
                <span className={styles.summaryVal}>{detailCard.grade ?? '—'}</span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Outcome</span>
                <StatusBadge
                  tone={getOutcomeMeta(detailCard.outcome).tone}
                  label={getOutcomeMeta(detailCard.outcome).label}
                />
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th className={styles.numCol}>Marks</th>
                    <th className={styles.numCol}>Pass</th>
                    <th className={styles.numCol}>Theory / Prac / Int</th>
                    <th className={styles.numCol}>%</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {detailCard.subjects.map((sub) => {
                    const subMeta = getOutcomeMeta(sub.outcome);
                    return (
                      <tr key={sub.examSubjectId}>
                        <td>
                          <div className={styles.primaryText}>{sub.subjectName}</div>
                          <div className={styles.subText}>
                            {sub.subjectCode} · Weight {sub.weightage}
                            {sub.isRetest ? ' · Retest' : ''}
                          </div>
                        </td>
                        <td className={styles.numCol}>
                          {sub.marks !== null ? `${sub.marks} / ${sub.maxMarks}` : '—'}
                        </td>
                        <td className={styles.numCol}>{sub.passMarks}</td>
                        <td className={styles.numCol}>
                          {sub.theoryMarks ?? '—'} / {sub.practicalMarks ?? '—'} /{' '}
                          {sub.internalMarks ?? '—'}
                        </td>
                        <td className={styles.numCol}>
                          {sub.percentage !== null ? `${sub.percentage.toFixed(1)}%` : '—'}
                        </td>
                        <td>
                          <StatusBadge tone={subMeta.tone} label={subMeta.label} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
}
