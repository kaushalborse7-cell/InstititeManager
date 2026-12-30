import * as React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { useCreateQuestion } from '../../hooks/useExaminations';
import { createQuestionFormSchema } from '../../schemas/examinations.schema';
import type { QuestionDifficulty, QuestionType } from '../../types/examinations.types';
import { getApiErrorMessage } from '../shared/examFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './QuestionFormDrawer.module.css';

interface McqOptionDraft {
  id: number;
  optionText: string;
  isCorrect: boolean;
}

interface QuestionFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apiConfigured: boolean;
}

export function QuestionFormDrawer({
  open,
  onOpenChange,
  apiConfigured,
}: QuestionFormDrawerProps) {
  const createMutation = useCreateQuestion();
  const nextOptionId = React.useRef(3);

  const [subjectId, setSubjectId] = React.useState('');
  const [chapterId, setChapterId] = React.useState('');
  const [topicId, setTopicId] = React.useState('');
  const [prompt, setPrompt] = React.useState('');
  const [questionType, setQuestionType] = React.useState<QuestionType>('theory');
  const [marks, setMarks] = React.useState('5');
  const [difficulty, setDifficulty] = React.useState<QuestionDifficulty>('medium');
  const [options, setOptions] = React.useState<McqOptionDraft[]>([
    { id: 1, optionText: '', isCorrect: true },
    { id: 2, optionText: '', isCorrect: false },
  ]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!open) return;
    setSubjectId('');
    setChapterId('');
    setTopicId('');
    setPrompt('');
    setQuestionType('theory');
    setMarks('5');
    setDifficulty('medium');
    setOptions([
      { id: 1, optionText: '', isCorrect: true },
      { id: 2, optionText: '', isCorrect: false },
    ]);
    nextOptionId.current = 3;
    setErrors({});
  }, [open]);

  const addOption = () => {
    setOptions((prev) => [...prev, { id: nextOptionId.current++, optionText: '', isCorrect: false }]);
  };

  const removeOption = (id: number) => {
    setOptions((prev) => prev.filter((o) => o.id !== id));
  };

  const updateOption = (id: number, patch: Partial<McqOptionDraft>) => {
    setOptions((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createQuestionFormSchema.safeParse({
      subjectId,
      chapterId: chapterId || undefined,
      topicId: topicId || undefined,
      prompt,
      questionType,
      marks,
      difficulty,
    });

    const fieldErrors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
    }

    const cleanedOptions =
      questionType === 'mcq'
        ? options
            .map((o) => ({ optionText: o.optionText.trim(), isCorrect: o.isCorrect }))
            .filter((o) => o.optionText.length > 0)
        : undefined;

    if (questionType === 'mcq') {
      if (!cleanedOptions || cleanedOptions.length < 2) {
        fieldErrors.options = 'MCQ questions require at least 2 non-empty options.';
      } else if (!cleanedOptions.some((o) => o.isCorrect)) {
        fieldErrors.options = 'Mark at least one option as correct.';
      }
    }

    if (Object.keys(fieldErrors).length > 0 || !parsed.success) {
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    try {
      await createMutation.mutateAsync({
        subjectId: parsed.data.subjectId,
        chapterId: parsed.data.chapterId ? Number(parsed.data.chapterId) : undefined,
        topicId: parsed.data.topicId ? Number(parsed.data.topicId) : undefined,
        prompt: parsed.data.prompt,
        questionType: parsed.data.questionType,
        marks: parsed.data.marks,
        difficulty: parsed.data.difficulty,
        options: cleanedOptions,
      });
      notifySuccess('Question added', 'Saved to the question bank.');
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to create question', getApiErrorMessage(err, 'Could not save question.'));
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="Add Question to Bank"
      description="Create a theory or multiple-choice question associated with a subject."
      footer={
        <div className={styles.footer}>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={createMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="question-form"
            isLoading={createMutation.isPending}
            disabled={!apiConfigured}
          >
            Save Question
          </Button>
        </div>
      }
    >
      <form
        id="question-form"
        className={styles.form}
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
      >
        <div className={styles.gridThree}>
          <FormField label="Subject ID" id="q-subject-id" required error={errors.subjectId}>
            <Input
              id="q-subject-id"
              type="number"
              min={1}
              step={1}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              placeholder="e.g. 1"
            />
          </FormField>

          <FormField label="Chapter ID" id="q-chapter-id" error={errors.chapterId}>
            <Input
              id="q-chapter-id"
              type="number"
              min={1}
              step={1}
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              placeholder="Optional"
            />
          </FormField>

          <FormField label="Topic ID" id="q-topic-id" error={errors.topicId}>
            <Input
              id="q-topic-id"
              type="number"
              min={1}
              step={1}
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              placeholder="Optional"
            />
          </FormField>
        </div>

        <div className={styles.gridThree}>
          <FormField label="Question Type" id="q-type" required>
            <Select value={questionType} onValueChange={(v) => setQuestionType(v as QuestionType)}>
              <SelectTrigger id="q-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="theory">Theory</SelectItem>
                <SelectItem value="mcq">MCQ</SelectItem>
              </SelectContent>
            </Select>
          </FormField>

          <FormField label="Marks" id="q-marks" required error={errors.marks}>
            <Input
              id="q-marks"
              type="number"
              min={1}
              max={100}
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
            />
          </FormField>

          <FormField label="Difficulty" id="q-difficulty">
            <Select
              value={difficulty}
              onValueChange={(v) => setDifficulty(v as QuestionDifficulty)}
            >
              <SelectTrigger id="q-difficulty">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="easy">Easy</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="hard">Hard</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>

        <FormField label="Question Prompt" id="q-prompt" required error={errors.prompt}>
          <Textarea
            id="q-prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Write the full question prompt..."
            maxLength={5000}
          />
        </FormField>

        {questionType === 'mcq' && (
          <div className={styles.optionsSection}>
            <div className={styles.optionsHeader}>
              <span className={styles.optionsTitle}>Answer Options</span>
              <Button type="button" variant="outline" size="sm" onClick={addOption}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Option
              </Button>
            </div>
            {errors.options && <p className={styles.optionError}>{errors.options}</p>}
            <div className={styles.optionsList}>
              {options.map((opt, idx) => (
                <div key={opt.id} className={styles.optionRow}>
                  <input
                    type="checkbox"
                    className={styles.correctCheck}
                    checked={opt.isCorrect}
                    onChange={(e) => updateOption(opt.id, { isCorrect: e.target.checked })}
                    aria-label={`Mark option ${idx + 1} as correct`}
                    title="Correct answer"
                  />
                  <Input
                    value={opt.optionText}
                    onChange={(e) => updateOption(opt.id, { optionText: e.target.value })}
                    placeholder={`Option ${idx + 1}`}
                  />
                  {options.length > 2 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeOption(opt.id)}
                      aria-label={`Remove option ${idx + 1}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </form>
    </SideDrawer>
  );
}
