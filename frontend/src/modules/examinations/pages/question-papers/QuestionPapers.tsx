import * as React from 'react';
import { FileText, Plus, SlidersHorizontal } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FormField } from '@/components/forms/FormField';
import { DataTable, SearchInput, type DataTableColumn } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { QuestionFormDrawer } from '../../components/question-papers/QuestionFormDrawer';
import { QuestionPaperDrawer } from '../../components/question-papers/QuestionPaperDrawer';
import { getApiErrorMessage } from '../../components/shared/examFormatters';
import { FilterChips, type ActiveFilterChip } from '../../components/shared/FilterChips';
import { FilterDrawer } from '../../components/shared/FilterDrawer';
import { useQuestionBank } from '../../hooks/useExaminations';
import type {
  ListQuestionBankQuery,
  QuestionBankItem,
  QuestionDifficulty,
  QuestionType,
} from '../../types/examinations.types';
import styles from './QuestionPapers.module.css';

const PAGE_SIZE = 20;

interface QuestionPapersProps {
  canWrite: boolean;
  apiConfigured: boolean;
}

export function QuestionPapers({ canWrite, apiConfigured }: QuestionPapersProps) {
  const [paperLookupId, setPaperLookupId] = React.useState('');
  const [activePaperSubjectId, setActivePaperSubjectId] = React.useState<number | null>(null);
  const [createQuestionOpen, setCreateQuestionOpen] = React.useState(false);

  const [search, setSearch] = React.useState('');
  const [questionType, setQuestionType] = React.useState<QuestionType | 'all'>('all');
  const [difficulty, setDifficulty] = React.useState<QuestionDifficulty | 'all'>('all');
  const [subjectId, setSubjectId] = React.useState('');
  const [chapterId, setChapterId] = React.useState('');
  const [topicId, setTopicId] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [filterOpen, setFilterOpen] = React.useState(false);
  const [draftDiff, setDraftDiff] = React.useState<QuestionDifficulty | 'all'>('all');
  const [draftSubj, setDraftSubj] = React.useState('');
  const [draftChap, setDraftChap] = React.useState('');
  const [draftTopic, setDraftTopic] = React.useState('');

  const query = React.useMemo<ListQuestionBankQuery>(() => {
    const parsePos = (raw: string) => {
      const n = raw.trim() ? Number(raw) : undefined;
      return n && Number.isInteger(n) && n > 0 ? n : undefined;
    };
    return {
      page,
      limit: PAGE_SIZE,
      search: search.trim() || undefined,
      questionType: questionType === 'all' ? undefined : questionType,
      difficulty: difficulty === 'all' ? undefined : difficulty,
      subjectId: parsePos(subjectId),
      chapterId: parsePos(chapterId),
      topicId: parsePos(topicId),
    };
  }, [page, search, questionType, difficulty, subjectId, chapterId, topicId]);

  const bankQuery = useQuestionBank(query, canWrite && apiConfigured);

  const openPaperById = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(paperLookupId.trim());
    if (!Number.isInteger(n) || n <= 0) return;
    setActivePaperSubjectId(n);
  };

  const openFilters = () => {
    setDraftDiff(difficulty);
    setDraftSubj(subjectId);
    setDraftChap(chapterId);
    setDraftTopic(topicId);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setDifficulty(draftDiff);
    setSubjectId(draftSubj);
    setChapterId(draftChap);
    setTopicId(draftTopic);
    setPage(1);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setSearch('');
    setQuestionType('all');
    setDifficulty('all');
    setSubjectId('');
    setChapterId('');
    setTopicId('');
    setDraftDiff('all');
    setDraftSubj('');
    setDraftChap('');
    setDraftTopic('');
    setPage(1);
    setFilterOpen(false);
  };

  const chips = React.useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (questionType !== 'all') {
      list.push({
        key: 'type',
        label: 'Type',
        value: questionType.toUpperCase(),
        onRemove: () => {
          setQuestionType('all');
          setPage(1);
        },
      });
    }
    if (difficulty !== 'all') {
      list.push({
        key: 'difficulty',
        label: 'Difficulty',
        value: difficulty,
        onRemove: () => {
          setDifficulty('all');
          setPage(1);
        },
      });
    }
    if (subjectId.trim()) {
      list.push({
        key: 'subjectId',
        label: 'Subject ID',
        value: subjectId.trim(),
        onRemove: () => {
          setSubjectId('');
          setPage(1);
        },
      });
    }
    if (chapterId.trim()) {
      list.push({
        key: 'chapterId',
        label: 'Chapter ID',
        value: chapterId.trim(),
        onRemove: () => {
          setChapterId('');
          setPage(1);
        },
      });
    }
    if (topicId.trim()) {
      list.push({
        key: 'topicId',
        label: 'Topic ID',
        value: topicId.trim(),
        onRemove: () => {
          setTopicId('');
          setPage(1);
        },
      });
    }
    return list;
  }, [questionType, difficulty, subjectId, chapterId, topicId]);

  type QuestionBankRow = Omit<QuestionBankItem, 'id'> & { id: string; rawId: number };
  const columns: DataTableColumn<QuestionBankRow>[] = [
    {
      key: 'prompt',
      header: 'Question',
      render: (row) => (
        <div className={styles.promptCell}>
          <div className={styles.promptText}>{row.prompt}</div>
          <div className={styles.subText}>
            ID #{row.rawId} · {row.teacher_name}
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (row) => (
        <div>
          <div>{row.subject_name}</div>
          <div className={styles.subText}>
            Subject #{row.subject_id}
            {row.chapter_id ? ` · Ch #${row.chapter_id}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => (
        <StatusBadge
          tone={row.question_type === 'mcq' ? 'info' : 'neutral'}
          label={row.question_type.toUpperCase()}
        />
      ),
    },
    {
      key: 'difficulty',
      header: 'Difficulty',
      render: (row) => (
        <StatusBadge
          tone={
            row.difficulty === 'easy'
              ? 'success'
              : row.difficulty === 'hard'
                ? 'danger'
                : 'warning'
          }
          label={row.difficulty}
        />
      ),
    },
    {
      key: 'marks',
      header: 'Marks',
      align: 'right',
      render: (row) => <span className={styles.numText}>{row.marks}</span>,
    },
  ];

  const rawRows = React.useMemo(() => bankQuery.data?.data ?? [], [bankQuery.data?.data]);
  const rows: QuestionBankRow[] = React.useMemo(
    () => rawRows.map((item) => ({ ...item, id: String(item.id), rawId: item.id })),
    [rawRows],
  );
  const meta = bankQuery.data?.meta;
  const totalCount = meta?.total ?? rawRows.length;
  const totalPages = meta?.totalPages ?? Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const advancedCount =
    (difficulty !== 'all' ? 1 : 0) +
    (subjectId.trim() ? 1 : 0) +
    (chapterId.trim() ? 1 : 0) +
    (topicId.trim() ? 1 : 0);

  return (
    <div className={styles.container}>
      <form className={styles.lookupCard} onSubmit={openPaperById}>
        <div className={styles.lookupInfo}>
          <h3 className={styles.lookupTitle}>Open Question Paper by Exam Subject</h3>
          <p className={styles.lookupDesc}>
            {canWrite
              ? 'Enter an Exam Subject ID to view, configure, or map bank questions to its paper.'
              : 'Enter your Exam Subject ID to view the question paper during its active access window.'}
          </p>
        </div>
        <div className={styles.lookupControls}>
          <Input
            type="number"
            min={1}
            step={1}
            className={styles.lookupInput}
            value={paperLookupId}
            onChange={(e) => setPaperLookupId(e.target.value)}
            placeholder="Exam Subject ID"
            aria-label="Exam Subject ID"
          />
          <Button type="submit" disabled={!apiConfigured || !paperLookupId.trim()}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            Open Paper
          </Button>
        </div>
      </form>

      {canWrite && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.toolbarRow}>
              <div className={styles.primaryFilters}>
                <SearchInput
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search question bank..."
                />
                <div className={styles.typeSelect}>
                  <Select
                    value={questionType}
                    onValueChange={(v) => {
                      setQuestionType(v as QuestionType | 'all');
                      setPage(1);
                    }}
                  >
                    <SelectTrigger aria-label="Filter by question type">
                      <SelectValue placeholder="All types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="theory">Theory</SelectItem>
                      <SelectItem value="mcq">MCQ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className={styles.toolbarActions}>
                <Button type="button" variant="outline" size="sm" onClick={openFilters}>
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Filters{advancedCount > 0 ? ` (${advancedCount})` : ''}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!apiConfigured}
                  onClick={() => setCreateQuestionOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Question
                </Button>
              </div>
            </div>
            <FilterChips chips={chips} onClearAll={resetFilters} />
          </div>

          {bankQuery.isError ? (
            <ErrorState
              title="Unable to load question bank"
              description={getApiErrorMessage(bankQuery.error, 'Could not fetch questions.')}
              onRetry={() => void bankQuery.refetch()}
            />
          ) : (
            <DataTable
              columns={columns}
              data={rows}
              isLoading={bankQuery.isLoading}
              emptyTitle="No questions in bank"
              emptyDescription="Add theory or MCQ questions to map them onto exam subject papers."
              pagination={{
                page,
                pageSize: PAGE_SIZE,
                totalItems: totalCount,
                totalPages,
                onPageChange: (next) => {
                  if (next >= 1 && next <= totalPages) setPage(next);
                },
              }}
            />
          )}

          <FilterDrawer
            open={filterOpen}
            onOpenChange={setFilterOpen}
            onApply={applyFilters}
            onReset={resetFilters}
          >
            <FormField label="Difficulty" id="qf-difficulty">
              <Select
                value={draftDiff}
                onValueChange={(v) => setDraftDiff(v as QuestionDifficulty | 'all')}
              >
                <SelectTrigger id="qf-difficulty">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Difficulties</SelectItem>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Subject ID" id="qf-subject-id">
              <Input
                id="qf-subject-id"
                type="number"
                min={1}
                value={draftSubj}
                onChange={(e) => setDraftSubj(e.target.value)}
                placeholder="Numeric Subject ID"
              />
            </FormField>
            <FormField label="Chapter ID" id="qf-chapter-id">
              <Input
                id="qf-chapter-id"
                type="number"
                min={1}
                value={draftChap}
                onChange={(e) => setDraftChap(e.target.value)}
                placeholder="Numeric Chapter ID"
              />
            </FormField>
            <FormField label="Topic ID" id="qf-topic-id">
              <Input
                id="qf-topic-id"
                type="number"
                min={1}
                value={draftTopic}
                onChange={(e) => setDraftTopic(e.target.value)}
                placeholder="Numeric Topic ID"
              />
            </FormField>
          </FilterDrawer>

          <QuestionFormDrawer
            open={createQuestionOpen}
            onOpenChange={setCreateQuestionOpen}
            apiConfigured={apiConfigured}
          />
        </>
      )}

      <QuestionPaperDrawer
        open={activePaperSubjectId !== null}
        onOpenChange={(open) => {
          if (!open) setActivePaperSubjectId(null);
        }}
        examSubjectId={activePaperSubjectId}
        canWrite={canWrite}
        apiConfigured={apiConfigured}
      />
    </div>
  );
}
