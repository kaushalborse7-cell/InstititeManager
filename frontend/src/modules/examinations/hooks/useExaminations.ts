import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryClient';
import {
  bulkEnterMarks,
  correctMark,
  createExam,
  createExamType,
  createQuestion,
  generateCandidates,
  getExam,
  getQuestionPaper,
  getReportCards,
  listCandidates,
  listExams,
  listExamTypes,
  listGradingRules,
  listMarks,
  listQuestionBank,
  previewResults,
  replaceGradingRules,
  scheduleExamSubject,
  transitionExamWorkflow,
  updateCandidateEligibility,
  updateExam,
  updateExamSubject,
  upsertQuestionPaper,
} from '../services/examinations.service';
import type {
  CorrectMarkPayload,
  CreateExamPayload,
  CreateQuestionPayload,
  ExamWorkflowPayload,
  ListExamsQuery,
  ListQuestionBankQuery,
  MarksEntryItemPayload,
  ScheduleExamSubjectPayload,
  UpdateCandidateEligibilityPayload,
  UpdateExamPayload,
  UpdateExamSubjectPayload,
  UpsertGradingRulesPayload,
  UpsertQuestionPaperPayload,
} from '../types/examinations.types';

const examKeys = {
  all: queryKeys.module('examinations').all,
  types: () => [...examKeys.all, 'types'] as const,
  exams: (q?: ListExamsQuery) => [...examKeys.all, 'exams', q ?? {}] as const,
  exam: (id: number | null) => [...examKeys.all, 'exam', id] as const,
  questionBank: (q?: ListQuestionBankQuery) => [...examKeys.all, 'question-bank', q ?? {}] as const,
  paper: (esId: number | null) => [...examKeys.all, 'paper', esId] as const,
  candidates: (examId: number | null) => [...examKeys.all, 'candidates', examId] as const,
  marks: (esId: number | null) => [...examKeys.all, 'marks', esId] as const,
  gradingRules: () => [...examKeys.all, 'grading-rules'] as const,
  resultsPreview: (examId: number | null) => [...examKeys.all, 'results-preview', examId] as const,
  reportCards: (examId: number | null, studentId?: number) =>
    [...examKeys.all, 'report-cards', examId, studentId ?? null] as const,
};

export function useExamTypes(enabled = true) {
  return useQuery({ queryKey: examKeys.types(), queryFn: listExamTypes, enabled });
}

export function useCreateExamType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createExamType(name),
    onSuccess: () => void qc.invalidateQueries({ queryKey: examKeys.types() }),
  });
}

export function useExams(query: ListExamsQuery, enabled = true) {
  return useQuery({
    queryKey: examKeys.exams(query),
    queryFn: () => listExams(query),
    enabled,
  });
}

export function useExam(examId: number | null, enabled = true) {
  return useQuery({
    queryKey: examKeys.exam(examId),
    queryFn: () => getExam(examId as number),
    enabled: enabled && examId !== null,
  });
}

export function useCreateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateExamPayload) => createExam(payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...examKeys.all, 'exams'] }),
  });
}

export function useUpdateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ examId, payload }: { examId: number; payload: UpdateExamPayload }) =>
      updateExam(examId, payload),
    onSuccess: (_, { examId }) => {
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'exams'] });
      void qc.invalidateQueries({ queryKey: examKeys.exam(examId) });
    },
  });
}

export function useScheduleExamSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      examId,
      payload,
    }: {
      examId: number;
      payload: ScheduleExamSubjectPayload;
    }) => scheduleExamSubject(examId, payload),
    onSuccess: (_, { examId }) => void qc.invalidateQueries({ queryKey: examKeys.exam(examId) }),
  });
}

export function useUpdateExamSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      examId,
      examSubjectId,
      payload,
    }: {
      examId: number;
      examSubjectId: number;
      payload: UpdateExamSubjectPayload;
    }) => updateExamSubject(examId, examSubjectId, payload),
    onSuccess: (_, { examId }) => void qc.invalidateQueries({ queryKey: examKeys.exam(examId) }),
  });
}

export function useQuestionBank(query: ListQuestionBankQuery, enabled = true) {
  return useQuery({
    queryKey: examKeys.questionBank(query),
    queryFn: () => listQuestionBank(query),
    enabled,
  });
}

export function useCreateQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateQuestionPayload) => createQuestion(payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...examKeys.all, 'question-bank'] }),
  });
}

export function useQuestionPaper(examSubjectId: number | null, enabled = true) {
  return useQuery({
    queryKey: examKeys.paper(examSubjectId),
    queryFn: () => getQuestionPaper(examSubjectId as number),
    enabled: enabled && examSubjectId !== null,
    retry: 0,
  });
}

export function useUpsertQuestionPaper() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      examSubjectId,
      payload,
    }: {
      examSubjectId: number;
      payload: UpsertQuestionPaperPayload;
    }) => upsertQuestionPaper(examSubjectId, payload),
    onSuccess: (_, { examSubjectId }) =>
      void qc.invalidateQueries({ queryKey: examKeys.paper(examSubjectId) }),
  });
}

export function useCandidates(examId: number | null, enabled = true) {
  return useQuery({
    queryKey: examKeys.candidates(examId),
    queryFn: () => listCandidates(examId as number),
    enabled: enabled && examId !== null,
  });
}

export function useGenerateCandidates() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      examId,
      minAttendancePercent,
    }: {
      examId: number;
      minAttendancePercent?: number;
    }) => generateCandidates(examId, minAttendancePercent),
    onSuccess: (_, { examId }) => {
      void qc.invalidateQueries({ queryKey: examKeys.candidates(examId) });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'marks'] });
    },
  });
}

export function useUpdateCandidateEligibility() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      examId,
      candidateId,
      payload,
    }: {
      examId: number;
      candidateId: number;
      payload: UpdateCandidateEligibilityPayload;
    }) => updateCandidateEligibility(examId, candidateId, payload),
    onSuccess: (_, { examId }) =>
      void qc.invalidateQueries({ queryKey: examKeys.candidates(examId) }),
  });
}

export function useMarks(examSubjectId: number | null, enabled = true) {
  return useQuery({
    queryKey: examKeys.marks(examSubjectId),
    queryFn: () => listMarks(examSubjectId as number),
    enabled: enabled && examSubjectId !== null,
  });
}

export function useBulkEnterMarks(examSubjectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entries: MarksEntryItemPayload[]) =>
      bulkEnterMarks(examSubjectId as number, entries),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: examKeys.marks(examSubjectId) });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'results-preview'] });
    },
  });
}

export function useCorrectMark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ markId, payload }: { markId: number; payload: CorrectMarkPayload }) =>
      correctMark(markId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'marks'] });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'results-preview'] });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'report-cards'] });
    },
  });
}

export function useGradingRules(enabled = true) {
  return useQuery({ queryKey: examKeys.gradingRules(), queryFn: listGradingRules, enabled });
}

export function useReplaceGradingRules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertGradingRulesPayload) => replaceGradingRules(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: examKeys.gradingRules() });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'results-preview'] });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'report-cards'] });
    },
  });
}

export function useResultsPreview(examId: number | null, enabled = true) {
  return useQuery({
    queryKey: examKeys.resultsPreview(examId),
    queryFn: () => previewResults(examId as number),
    enabled: enabled && examId !== null,
  });
}

export function useExamWorkflow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ examId, payload }: { examId: number; payload: ExamWorkflowPayload }) =>
      transitionExamWorkflow(examId, payload),
    onSuccess: (_, { examId }) => {
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'exams'] });
      void qc.invalidateQueries({ queryKey: examKeys.exam(examId) });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'results-preview'] });
      void qc.invalidateQueries({ queryKey: [...examKeys.all, 'report-cards'] });
    },
  });
}

export function useReportCards(examId: number | null, studentId?: number, enabled = true) {
  return useQuery({
    queryKey: examKeys.reportCards(examId, studentId),
    queryFn: () => getReportCards(examId as number, studentId),
    enabled: enabled && examId !== null,
    retry: 0,
  });
}
