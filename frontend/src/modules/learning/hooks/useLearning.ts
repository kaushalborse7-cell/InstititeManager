import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { queryKeys } from '@/services/queryClient';
import {
  addDoubtReply,
  archiveAssignment,
  archiveMaterial,
  createAssignment,
  createChapter,
  createDoubt,
  createMaterial,
  createTopic,
  deleteAssignment,
  deleteChapter,
  deleteMaterial,
  deleteTopic,
  getAssignment,
  getDoubt,
  getMaterial,
  getStudentLearningDashboard,
  getSubmission,
  getSyllabus,
  getSyllabusSummary,
  gradeSubmission,
  listAssignments,
  listDoubts,
  listMaterials,
  listSubmissions,
  publishAssignment,
  publishMaterial,
  reopenDoubt,
  resolveDoubt,
  returnSubmission,
  submitAssignment,
  unarchiveAssignment,
  unarchiveMaterial,
  unpublishMaterial,
  updateAssignment,
  updateChapter,
  updateMaterial,
  updateTopic,
} from '../services/learning.service';
import type {
  CreateAssignmentPayload,
  CreateChapterPayload,
  CreateDoubtPayload,
  CreateDoubtReplyPayload,
  CreateMaterialPayload,
  CreateSubmissionPayload,
  CreateTopicPayload,
  GradeSubmissionPayload,
  ListAssignmentsQuery,
  ListDoubtsQuery,
  ListMaterialsQuery,
  ListSubmissionsQuery,
  ReturnSubmissionPayload,
  UpdateAssignmentPayload,
  UpdateChapterPayload,
  UpdateMaterialPayload,
  UpdateTopicPayload,
} from '../types/learning.types';

const lmsKeys = {
  all: queryKeys.module('learning').all,
  materials: (q?: ListMaterialsQuery) => [...lmsKeys.all, 'materials', q ?? {}] as const,
  material: (id: number | null) => [...lmsKeys.all, 'material', id] as const,
  assignments: (q?: ListAssignmentsQuery) => [...lmsKeys.all, 'assignments', q ?? {}] as const,
  assignment: (id: number | null) => [...lmsKeys.all, 'assignment', id] as const,
  submissions: (assignmentId: number | null, q?: ListSubmissionsQuery) =>
    [...lmsKeys.all, 'submissions', assignmentId, q ?? {}] as const,
  submission: (id: number | null) => [...lmsKeys.all, 'submission', id] as const,
  doubts: (q?: ListDoubtsQuery) => [...lmsKeys.all, 'doubts', q ?? {}] as const,
  doubt: (id: number | null) => [...lmsKeys.all, 'doubt', id] as const,
  syllabus: (subjectId: number | null) => [...lmsKeys.all, 'syllabus', subjectId] as const,
  syllabusSummary: (subjectId?: number) =>
    [...lmsKeys.all, 'syllabus-summary', subjectId ?? null] as const,
  studentDashboard: () => [...lmsKeys.all, 'student-dashboard'] as const,
};

// Materials
export function useMaterials(query: ListMaterialsQuery, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.materials(query),
    queryFn: () => listMaterials(query),
    enabled,
  });
}

export function useMaterial(materialId: number | null, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.material(materialId),
    queryFn: () => getMaterial(materialId as number),
    enabled: enabled && materialId !== null,
  });
}

export function useCreateMaterial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMaterialPayload) => createMaterial(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'materials'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

export function useUpdateMaterial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateMaterialPayload }) =>
      updateMaterial(id, payload),
    onSuccess: (_, { id }) => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'materials'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.material(id) });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

export function useMaterialStatusAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
      batchIds,
    }: {
      id: number;
      action: 'publish' | 'unpublish' | 'archive' | 'unarchive' | 'delete';
      batchIds?: number[];
    }): Promise<unknown> => {
      switch (action) {
        case 'publish':
          return publishMaterial(id, batchIds);
        case 'unpublish':
          return unpublishMaterial(id);
        case 'archive':
          return archiveMaterial(id);
        case 'unarchive':
          return unarchiveMaterial(id);
        case 'delete':
          return deleteMaterial(id);
      }
    },
    onSuccess: (_, { id }) => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'materials'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.material(id) });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

// Assignments
export function useAssignments(query: ListAssignmentsQuery, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.assignments(query),
    queryFn: () => listAssignments(query),
    enabled,
  });
}

export function useAssignment(assignmentId: number | null, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.assignment(assignmentId),
    queryFn: () => getAssignment(assignmentId as number),
    enabled: enabled && assignmentId !== null,
  });
}

export function useCreateAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAssignmentPayload) => createAssignment(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'assignments'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

export function useUpdateAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateAssignmentPayload }) =>
      updateAssignment(id, payload),
    onSuccess: (_, { id }) => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'assignments'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.assignment(id) });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

export function useAssignmentStatusAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
      publishAt,
    }: {
      id: number;
      action: 'publish' | 'archive' | 'unarchive' | 'delete';
      publishAt?: string;
    }): Promise<unknown> => {
      switch (action) {
        case 'publish':
          return publishAssignment(id, publishAt);
        case 'archive':
          return archiveAssignment(id);
        case 'unarchive':
          return unarchiveAssignment(id);
        case 'delete':
          return deleteAssignment(id);
      }
    },
    onSuccess: (_, { id }) => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'assignments'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.assignment(id) });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

// Submissions
export function useSubmissions(
  assignmentId: number | null,
  query: ListSubmissionsQuery,
  enabled = true,
) {
  return useQuery({
    queryKey: lmsKeys.submissions(assignmentId, query),
    queryFn: () => listSubmissions(assignmentId as number, query),
    enabled: enabled && assignmentId !== null,
  });
}

export function useSubmission(submissionId: number | null, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.submission(submissionId),
    queryFn: () => getSubmission(submissionId as number),
    enabled: enabled && submissionId !== null,
  });
}

export function useSubmitAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      assignmentId,
      payload,
    }: {
      assignmentId: number;
      payload: CreateSubmissionPayload;
    }) => submitAssignment(assignmentId, payload),
    onSuccess: (_, { assignmentId }) => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'submissions', assignmentId] });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

export function useReturnSubmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      submissionId,
      payload,
    }: {
      submissionId: number;
      payload: ReturnSubmissionPayload;
    }) => returnSubmission(submissionId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'submissions'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

export function useGradeSubmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      submissionId,
      payload,
    }: {
      submissionId: number;
      payload: GradeSubmissionPayload;
    }) => gradeSubmission(submissionId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'submissions'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

// Doubts
export function useDoubts(query: ListDoubtsQuery, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.doubts(query),
    queryFn: () => listDoubts(query),
    enabled,
  });
}

export function useDoubt(doubtId: number | null, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.doubt(doubtId),
    queryFn: () => getDoubt(doubtId as number),
    enabled: enabled && doubtId !== null,
  });
}

export function useCreateDoubt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDoubtPayload) => createDoubt(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'doubts'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

export function useAddDoubtReply() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      doubtId,
      payload,
    }: {
      doubtId: number;
      payload: CreateDoubtReplyPayload;
    }) => addDoubtReply(doubtId, payload),
    onSuccess: (_, { doubtId }) => {
      void qc.invalidateQueries({ queryKey: lmsKeys.doubt(doubtId) });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'doubts'] });
    },
  });
}

export function useDoubtStatusAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ doubtId, action }: { doubtId: number; action: 'resolve' | 'reopen' }) =>
      action === 'resolve' ? resolveDoubt(doubtId) : reopenDoubt(doubtId),
    onSuccess: (_, { doubtId }) => {
      void qc.invalidateQueries({ queryKey: lmsKeys.doubt(doubtId) });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'doubts'] });
      void qc.invalidateQueries({ queryKey: lmsKeys.studentDashboard() });
    },
  });
}

// Syllabus
export function useSyllabus(subjectId: number | null, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.syllabus(subjectId),
    queryFn: () => getSyllabus(subjectId as number),
    enabled: enabled && subjectId !== null,
  });
}

export function useSyllabusSummary(subjectId?: number, enabled = true) {
  return useQuery({
    queryKey: lmsKeys.syllabusSummary(subjectId),
    queryFn: () => getSyllabusSummary(subjectId),
    enabled,
  });
}

export function useCreateChapter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateChapterPayload) => createChapter(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus'] });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus-summary'] });
    },
  });
}

export function useUpdateChapter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateChapterPayload }) =>
      updateChapter(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus'] });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus-summary'] });
    },
  });
}

export function useDeleteChapter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (chapterId: number) => deleteChapter(chapterId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus'] });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus-summary'] });
    },
  });
}

export function useCreateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTopicPayload) => createTopic(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus'] });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus-summary'] });
    },
  });
}

export function useUpdateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateTopicPayload }) =>
      updateTopic(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus'] });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus-summary'] });
    },
  });
}

export function useDeleteTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (topicId: number) => deleteTopic(topicId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus'] });
      void qc.invalidateQueries({ queryKey: [...lmsKeys.all, 'syllabus-summary'] });
    },
  });
}

// Student Dashboard
export function useStudentLearningDashboard(enabled = true) {
  return useQuery({
    queryKey: lmsKeys.studentDashboard(),
    queryFn: getStudentLearningDashboard,
    enabled,
  });
}
