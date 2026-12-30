import type { z } from 'zod';
import { apiClient } from '@/services/apiClient';
import type { ApiErrorResponse } from '@/types/common';
import {
  assignmentSchema,
  deleteResultSchema,
  doubtDetailSchema,
  doubtSchema,
  homeworkSubmissionSchema,
  lmsMetaSchema,
  studentDashboardResponseSchema,
  studyMaterialSchema,
  submissionsListDataSchema,
  syllabusChapterSchema,
  syllabusResponseSchema,
  syllabusSummaryResponseSchema,
  syllabusTopicSchema,
} from '../schemas/learning.schema';
import type {
  Assignment,
  CreateAssignmentPayload,
  CreateChapterPayload,
  CreateDoubtPayload,
  CreateDoubtReplyPayload,
  CreateMaterialPayload,
  CreateSubmissionPayload,
  CreateTopicPayload,
  DeleteResult,
  Doubt,
  DoubtDetail,
  GradeSubmissionPayload,
  HomeworkSubmission,
  ListAssignmentsQuery,
  ListDoubtsQuery,
  ListMaterialsQuery,
  ListSubmissionsData,
  ListSubmissionsQuery,
  LmsEnvelope,
  ReturnSubmissionPayload,
  StudentDashboardResponse,
  StudyMaterial,
  SyllabusChapter,
  SyllabusResponse,
  SyllabusSummaryResponse,
  SyllabusTopic,
  UpdateAssignmentPayload,
  UpdateChapterPayload,
  UpdateMaterialPayload,
  UpdateTopicPayload,
} from '../types/learning.types';

const BASE = '/api/v1/lms';
const REQUEST_CONFIG = { withCredentials: false } as const;

function stripEmptyParams<T extends object>(params?: T): Record<string, string | number> {
  if (!params) return {};
  const cleaned: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value as string | number;
    }
  }
  return cleaned;
}

function parseEnvelope<T>(
  raw: unknown,
  dataSchema: z.ZodType<T>,
  endpointLabel: string,
): LmsEnvelope<T> {
  if (!raw || typeof raw !== 'object' || !('data' in raw)) {
    const err: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: `Invalid response format received from ${endpointLabel}.`,
    };
    throw err;
  }
  const record = raw as { data: unknown; meta?: unknown };
  const parsed = dataSchema.safeParse(record.data);
  if (!parsed.success) {
    const err: ApiErrorResponse = {
      status: 502,
      code: 'INVALID_RESPONSE_SCHEMA',
      message: `Unexpected response data received from ${endpointLabel}.`,
      details: parsed.error.issues,
    };
    throw err;
  }
  const meta = lmsMetaSchema.safeParse(record.meta ?? {});
  return { data: parsed.data, meta: meta.success ? meta.data : {} };
}

// ---------------------------------------------------------------------------
// 1. Study Materials (9 endpoints)
// ---------------------------------------------------------------------------
export async function listMaterials(query?: ListMaterialsQuery): Promise<LmsEnvelope<StudyMaterial[]>> {
  const res = await apiClient.get(`${BASE}/materials`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(res.data, studyMaterialSchema.array(), 'GET /api/v1/lms/materials');
}

export async function getMaterial(materialId: number): Promise<LmsEnvelope<StudyMaterial>> {
  const res = await apiClient.get(`${BASE}/materials/${materialId}`, REQUEST_CONFIG);
  return parseEnvelope(res.data, studyMaterialSchema, `GET /api/v1/lms/materials/${materialId}`);
}

export async function createMaterial(
  payload: CreateMaterialPayload,
): Promise<LmsEnvelope<StudyMaterial>> {
  const res = await apiClient.post(`${BASE}/materials`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, studyMaterialSchema, 'POST /api/v1/lms/materials');
}

export async function updateMaterial(
  materialId: number,
  payload: UpdateMaterialPayload,
): Promise<LmsEnvelope<StudyMaterial>> {
  const res = await apiClient.patch(`${BASE}/materials/${materialId}`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, studyMaterialSchema, `PATCH /api/v1/lms/materials/${materialId}`);
}

export async function publishMaterial(
  materialId: number,
  batchIds?: number[],
): Promise<LmsEnvelope<StudyMaterial>> {
  const res = await apiClient.post(
    `${BASE}/materials/${materialId}/publish`,
    batchIds && batchIds.length > 0 ? { batchIds } : {},
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    studyMaterialSchema,
    `POST /api/v1/lms/materials/${materialId}/publish`,
  );
}

export async function unpublishMaterial(materialId: number): Promise<LmsEnvelope<StudyMaterial>> {
  const res = await apiClient.post(`${BASE}/materials/${materialId}/unpublish`, {}, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    studyMaterialSchema,
    `POST /api/v1/lms/materials/${materialId}/unpublish`,
  );
}

export async function archiveMaterial(materialId: number): Promise<LmsEnvelope<StudyMaterial>> {
  const res = await apiClient.post(`${BASE}/materials/${materialId}/archive`, {}, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    studyMaterialSchema,
    `POST /api/v1/lms/materials/${materialId}/archive`,
  );
}

export async function unarchiveMaterial(materialId: number): Promise<LmsEnvelope<StudyMaterial>> {
  const res = await apiClient.post(`${BASE}/materials/${materialId}/unarchive`, {}, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    studyMaterialSchema,
    `POST /api/v1/lms/materials/${materialId}/unarchive`,
  );
}

export async function deleteMaterial(materialId: number): Promise<LmsEnvelope<DeleteResult>> {
  const res = await apiClient.delete(`${BASE}/materials/${materialId}`, REQUEST_CONFIG);
  return parseEnvelope(res.data, deleteResultSchema, `DELETE /api/v1/lms/materials/${materialId}`);
}

// ---------------------------------------------------------------------------
// 2. Homework & Assignments (8 endpoints)
// ---------------------------------------------------------------------------
export async function listAssignments(
  query?: ListAssignmentsQuery,
): Promise<LmsEnvelope<Assignment[]>> {
  const res = await apiClient.get(`${BASE}/assignments`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(res.data, assignmentSchema.array(), 'GET /api/v1/lms/assignments');
}

export async function getAssignment(assignmentId: number): Promise<LmsEnvelope<Assignment>> {
  const res = await apiClient.get(`${BASE}/assignments/${assignmentId}`, REQUEST_CONFIG);
  return parseEnvelope(res.data, assignmentSchema, `GET /api/v1/lms/assignments/${assignmentId}`);
}

export async function createAssignment(
  payload: CreateAssignmentPayload,
): Promise<LmsEnvelope<Assignment>> {
  const res = await apiClient.post(`${BASE}/assignments`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, assignmentSchema, 'POST /api/v1/lms/assignments');
}

export async function updateAssignment(
  assignmentId: number,
  payload: UpdateAssignmentPayload,
): Promise<LmsEnvelope<Assignment>> {
  const res = await apiClient.patch(`${BASE}/assignments/${assignmentId}`, payload, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    assignmentSchema,
    `PATCH /api/v1/lms/assignments/${assignmentId}`,
  );
}

export async function publishAssignment(
  assignmentId: number,
  publishAt?: string,
): Promise<LmsEnvelope<Assignment>> {
  const res = await apiClient.post(
    `${BASE}/assignments/${assignmentId}/publish`,
    publishAt ? { publishAt } : {},
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    assignmentSchema,
    `POST /api/v1/lms/assignments/${assignmentId}/publish`,
  );
}

export async function archiveAssignment(assignmentId: number): Promise<LmsEnvelope<Assignment>> {
  const res = await apiClient.post(
    `${BASE}/assignments/${assignmentId}/archive`,
    {},
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    assignmentSchema,
    `POST /api/v1/lms/assignments/${assignmentId}/archive`,
  );
}

export async function unarchiveAssignment(assignmentId: number): Promise<LmsEnvelope<Assignment>> {
  const res = await apiClient.post(
    `${BASE}/assignments/${assignmentId}/unarchive`,
    {},
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    assignmentSchema,
    `POST /api/v1/lms/assignments/${assignmentId}/unarchive`,
  );
}

export async function deleteAssignment(assignmentId: number): Promise<LmsEnvelope<DeleteResult>> {
  const res = await apiClient.delete(`${BASE}/assignments/${assignmentId}`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    deleteResultSchema,
    `DELETE /api/v1/lms/assignments/${assignmentId}`,
  );
}

// ---------------------------------------------------------------------------
// 3. Student Submissions (5 endpoints)
// ---------------------------------------------------------------------------
export async function listSubmissions(
  assignmentId: number,
  query?: ListSubmissionsQuery,
): Promise<LmsEnvelope<ListSubmissionsData>> {
  const res = await apiClient.get(`${BASE}/assignments/${assignmentId}/submissions`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(
    res.data,
    submissionsListDataSchema,
    `GET /api/v1/lms/assignments/${assignmentId}/submissions`,
  );
}

export async function submitAssignment(
  assignmentId: number,
  payload: CreateSubmissionPayload,
): Promise<LmsEnvelope<HomeworkSubmission>> {
  const res = await apiClient.post(
    `${BASE}/assignments/${assignmentId}/submissions`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    homeworkSubmissionSchema,
    `POST /api/v1/lms/assignments/${assignmentId}/submissions`,
  );
}

export async function getSubmission(submissionId: number): Promise<LmsEnvelope<HomeworkSubmission>> {
  const res = await apiClient.get(`${BASE}/submissions/${submissionId}`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    homeworkSubmissionSchema,
    `GET /api/v1/lms/submissions/${submissionId}`,
  );
}

export async function returnSubmission(
  submissionId: number,
  payload: ReturnSubmissionPayload,
): Promise<LmsEnvelope<HomeworkSubmission>> {
  const res = await apiClient.post(
    `${BASE}/submissions/${submissionId}/return`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    homeworkSubmissionSchema,
    `POST /api/v1/lms/submissions/${submissionId}/return`,
  );
}

export async function gradeSubmission(
  submissionId: number,
  payload: GradeSubmissionPayload,
): Promise<LmsEnvelope<HomeworkSubmission>> {
  const res = await apiClient.post(
    `${BASE}/submissions/${submissionId}/grade`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    homeworkSubmissionSchema,
    `POST /api/v1/lms/submissions/${submissionId}/grade`,
  );
}

// ---------------------------------------------------------------------------
// 4. Doubt Management (6 endpoints)
// ---------------------------------------------------------------------------
export async function listDoubts(query?: ListDoubtsQuery): Promise<LmsEnvelope<Doubt[]>> {
  const res = await apiClient.get(`${BASE}/doubts`, {
    ...REQUEST_CONFIG,
    params: stripEmptyParams(query),
  });
  return parseEnvelope(res.data, doubtSchema.array(), 'GET /api/v1/lms/doubts');
}

export async function getDoubt(doubtId: number): Promise<LmsEnvelope<DoubtDetail>> {
  const res = await apiClient.get(`${BASE}/doubts/${doubtId}`, REQUEST_CONFIG);
  return parseEnvelope(res.data, doubtDetailSchema, `GET /api/v1/lms/doubts/${doubtId}`);
}

export async function createDoubt(payload: CreateDoubtPayload): Promise<LmsEnvelope<DoubtDetail>> {
  const res = await apiClient.post(`${BASE}/doubts`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, doubtDetailSchema, 'POST /api/v1/lms/doubts');
}

export async function addDoubtReply(
  doubtId: number,
  payload: CreateDoubtReplyPayload,
): Promise<LmsEnvelope<DoubtDetail>> {
  const res = await apiClient.post(`${BASE}/doubts/${doubtId}/replies`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, doubtDetailSchema, `POST /api/v1/lms/doubts/${doubtId}/replies`);
}

export async function resolveDoubt(doubtId: number): Promise<LmsEnvelope<DoubtDetail>> {
  const res = await apiClient.post(`${BASE}/doubts/${doubtId}/resolve`, {}, REQUEST_CONFIG);
  return parseEnvelope(res.data, doubtDetailSchema, `POST /api/v1/lms/doubts/${doubtId}/resolve`);
}

export async function reopenDoubt(doubtId: number): Promise<LmsEnvelope<DoubtDetail>> {
  const res = await apiClient.post(`${BASE}/doubts/${doubtId}/reopen`, {}, REQUEST_CONFIG);
  return parseEnvelope(res.data, doubtDetailSchema, `POST /api/v1/lms/doubts/${doubtId}/reopen`);
}

// ---------------------------------------------------------------------------
// 5. Syllabus & Learning Plan (8 endpoints)
// ---------------------------------------------------------------------------
export async function getSyllabus(subjectId: number): Promise<LmsEnvelope<SyllabusResponse>> {
  const res = await apiClient.get(`${BASE}/syllabus`, {
    ...REQUEST_CONFIG,
    params: { subjectId },
  });
  return parseEnvelope(res.data, syllabusResponseSchema, 'GET /api/v1/lms/syllabus');
}

export async function getSyllabusSummary(
  subjectId?: number,
): Promise<LmsEnvelope<SyllabusSummaryResponse>> {
  const res = await apiClient.get(`${BASE}/syllabus/summary`, {
    ...REQUEST_CONFIG,
    params: subjectId !== undefined ? { subjectId } : undefined,
  });
  return parseEnvelope(
    res.data,
    syllabusSummaryResponseSchema,
    'GET /api/v1/lms/syllabus/summary',
  );
}

export async function createChapter(
  payload: CreateChapterPayload,
): Promise<LmsEnvelope<SyllabusChapter>> {
  const res = await apiClient.post(`${BASE}/syllabus/chapters`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, syllabusChapterSchema, 'POST /api/v1/lms/syllabus/chapters');
}

export async function updateChapter(
  chapterId: number,
  payload: UpdateChapterPayload,
): Promise<LmsEnvelope<SyllabusChapter>> {
  const res = await apiClient.patch(
    `${BASE}/syllabus/chapters/${chapterId}`,
    payload,
    REQUEST_CONFIG,
  );
  return parseEnvelope(
    res.data,
    syllabusChapterSchema,
    `PATCH /api/v1/lms/syllabus/chapters/${chapterId}`,
  );
}

export async function deleteChapter(chapterId: number): Promise<LmsEnvelope<DeleteResult>> {
  const res = await apiClient.delete(`${BASE}/syllabus/chapters/${chapterId}`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    deleteResultSchema,
    `DELETE /api/v1/lms/syllabus/chapters/${chapterId}`,
  );
}

export async function createTopic(
  payload: CreateTopicPayload,
): Promise<LmsEnvelope<SyllabusTopic>> {
  const res = await apiClient.post(`${BASE}/syllabus/topics`, payload, REQUEST_CONFIG);
  return parseEnvelope(res.data, syllabusTopicSchema, 'POST /api/v1/lms/syllabus/topics');
}

export async function updateTopic(
  topicId: number,
  payload: UpdateTopicPayload,
): Promise<LmsEnvelope<SyllabusTopic>> {
  const res = await apiClient.patch(`${BASE}/syllabus/topics/${topicId}`, payload, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    syllabusTopicSchema,
    `PATCH /api/v1/lms/syllabus/topics/${topicId}`,
  );
}

export async function deleteTopic(topicId: number): Promise<LmsEnvelope<DeleteResult>> {
  const res = await apiClient.delete(`${BASE}/syllabus/topics/${topicId}`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    deleteResultSchema,
    `DELETE /api/v1/lms/syllabus/topics/${topicId}`,
  );
}

// ---------------------------------------------------------------------------
// 6. Student Dashboard Feed (1 endpoint)
// ---------------------------------------------------------------------------
export async function getStudentLearningDashboard(): Promise<
  LmsEnvelope<StudentDashboardResponse>
> {
  const res = await apiClient.get(`${BASE}/student/dashboard`, REQUEST_CONFIG);
  return parseEnvelope(
    res.data,
    studentDashboardResponseSchema,
    'GET /api/v1/lms/student/dashboard',
  );
}
