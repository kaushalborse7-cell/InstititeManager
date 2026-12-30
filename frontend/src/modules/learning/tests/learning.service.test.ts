import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/apiClient';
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

vi.mock('@/services/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const sampleMaterial = {
  id: 1,
  subject_id: 1,
  subject_name: 'Mathematics',
  subject_code: 'SUB01',
  teacher_id: 1,
  teacher_name: 'Teacher A',
  course_id: null,
  chapter_id: null,
  topic_id: null,
  material_type: 'notes',
  title: 'Notes 1',
  description: null,
  object_key: null,
  external_url: null,
  file_url: null,
  mime_type: null,
  file_size_bytes: null,
  status: 'draft',
  published_at: null,
  deleted_at: null,
  created_at: null,
  updated_at: null,
};

const sampleAssignment = {
  id: 1,
  batch_subject_id: 1,
  batch_id: 1,
  batch_name: 'Batch 1',
  subject_id: 1,
  subject_name: 'Mathematics',
  subject_code: 'SUB01',
  teacher_id: 1,
  teacher_name: 'Teacher A',
  chapter_id: null,
  topic_id: null,
  title: 'HW 1',
  instructions: null,
  object_key: null,
  attachments_json: null,
  published_at: null,
  publish_at: null,
  due_at: '2026-12-31T18:00:00Z',
  max_marks: 10,
  is_ungraded: false,
  allow_late_submission: true,
  is_archived: false,
  status: 'draft',
  effective_status: 'draft',
  attachments: [],
  deleted_at: null,
  created_at: null,
  updated_at: null,
};

const sampleSubmission = {
  id: 1,
  homework_id: 1,
  enrollment_id: 1,
  student_id: 1,
  student_name: 'Student A',
  admission_number: 'ADM-1',
  batch_id: 1,
  attempt: 1,
  submitted_at: '2026-12-30T10:00:00Z',
  object_key: null,
  file_url: null,
  mime_type: null,
  file_size_bytes: null,
  answer_text: 'Done',
  status: 'submitted',
  lifecycle_status: 'submitted',
  is_late: 0,
  marks: null,
  feedback: null,
  graded_by: null,
  graded_at: null,
};

const sampleDoubt = {
  id: 1,
  enrollment_id: 1,
  student_id: 1,
  student_name: 'Student A',
  batch_subject_id: 1,
  batch_id: 1,
  batch_name: 'Batch 1',
  subject_id: 1,
  subject_name: 'Mathematics',
  chapter_id: null,
  topic_id: null,
  question: 'Sample question?',
  status: 'open',
  lifecycle_status: 'open',
  is_reopened: 0,
  file_url: null,
  storage_key: null,
  mime_type: null,
  file_size_bytes: null,
  created_at: '2026-12-30T10:00:00Z',
  resolved_by: null,
  resolved_at: null,
  reopened_by: null,
  reopened_at: null,
  replies: [],
};

const sampleChapter = {
  id: 1,
  subject_id: 1,
  name: 'Ch 1',
  sequence: 1,
  description: null,
  planned_completion_date: null,
};

const sampleTopic = {
  id: 1,
  chapter_id: 1,
  name: 'Topic 1',
  sequence: 1,
  learning_objective: null,
  planned_completion_date: null,
  status: 'pending',
  completed_at: null,
  taught_by: null,
};

describe('learning.service (all 37 endpoints)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('covers all 9 material endpoints', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { data: [sampleMaterial], meta: { total: 1 } } })
      .mockResolvedValueOnce({ data: { data: sampleMaterial, meta: {} } });
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { data: sampleMaterial, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleMaterial, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleMaterial, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleMaterial, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleMaterial, meta: {} } });
    vi.mocked(apiClient.patch).mockResolvedValueOnce({ data: { data: sampleMaterial, meta: {} } });
    vi.mocked(apiClient.delete).mockResolvedValueOnce({ data: { data: { deleted: true, id: 1 }, meta: {} } });

    await listMaterials({ page: 1 });
    await getMaterial(1);
    await createMaterial({ subjectId: 1, title: 'Notes 1' });
    await updateMaterial(1, { title: 'Updated' });
    await publishMaterial(1, [1]);
    await unpublishMaterial(1);
    await archiveMaterial(1);
    await unarchiveMaterial(1);
    await deleteMaterial(1);

    expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/lms/materials/1', {
      withCredentials: false,
    });
  });

  it('covers all 8 assignment endpoints', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { data: [sampleAssignment], meta: { total: 1 } } })
      .mockResolvedValueOnce({ data: { data: sampleAssignment, meta: {} } });
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { data: sampleAssignment, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleAssignment, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleAssignment, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleAssignment, meta: {} } });
    vi.mocked(apiClient.patch).mockResolvedValueOnce({ data: { data: sampleAssignment, meta: {} } });
    vi.mocked(apiClient.delete).mockResolvedValueOnce({ data: { data: { deleted: true, id: 1 }, meta: {} } });

    await listAssignments({ page: 1 });
    await getAssignment(1);
    await createAssignment({ batchSubjectId: 1, title: 'HW 1', dueAt: '2026-12-31T18:00:00Z' });
    await updateAssignment(1, { title: 'HW 1b' });
    await publishAssignment(1);
    await archiveAssignment(1);
    await unarchiveAssignment(1);
    await deleteAssignment(1);

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/lms/assignments/1/publish',
      {},
      { withCredentials: false },
    );
  });

  it('covers all 5 submission endpoints', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: {
          data: {
            items: [sampleSubmission],
            summary: { submitted: 1, reviewed: 0, returned: 0, late: 0 },
          },
          meta: { total: 1 },
        },
      })
      .mockResolvedValueOnce({ data: { data: sampleSubmission, meta: {} } });
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { data: sampleSubmission, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleSubmission, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleSubmission, meta: {} } });

    await listSubmissions(1);
    await submitAssignment(1, { answerText: 'Done' });
    await getSubmission(1);
    await returnSubmission(1, { feedback: 'Revise' });
    await gradeSubmission(1, { score: 8, feedback: 'Good' });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/lms/submissions/1/grade',
      { score: 8, feedback: 'Good' },
      { withCredentials: false },
    );
  });

  it('covers all 6 doubt endpoints', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { data: [sampleDoubt], meta: { total: 1 } } })
      .mockResolvedValueOnce({ data: { data: sampleDoubt, meta: {} } });
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { data: sampleDoubt, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleDoubt, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleDoubt, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleDoubt, meta: {} } });

    await listDoubts({ page: 1 });
    await getDoubt(1);
    await createDoubt({ batchSubjectId: 1, question: 'Sample question?' });
    await addDoubtReply(1, { reply: 'Here is the answer' });
    await resolveDoubt(1);
    await reopenDoubt(1);

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/lms/doubts/1/reopen',
      {},
      { withCredentials: false },
    );
  });

  it('covers all 8 syllabus endpoints and student dashboard feed', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { data: { subjectId: 1, chapters: [] }, meta: {} } })
      .mockResolvedValueOnce({ data: { data: { subjects: [] }, meta: {} } })
      .mockResolvedValueOnce({
        data: {
          data: {
            upcomingAssignments: [],
            pendingOrOverdueCount: 0,
            recentMaterials: [],
            recentDoubts: [],
            syllabusProgress: [],
          },
          meta: {},
        },
      });
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { data: sampleChapter, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleTopic, meta: {} } });
    vi.mocked(apiClient.patch)
      .mockResolvedValueOnce({ data: { data: sampleChapter, meta: {} } })
      .mockResolvedValueOnce({ data: { data: sampleTopic, meta: {} } });
    vi.mocked(apiClient.delete)
      .mockResolvedValueOnce({ data: { data: { deleted: true, id: 1 }, meta: {} } })
      .mockResolvedValueOnce({ data: { data: { deleted: true, id: 1 }, meta: {} } });

    await getSyllabus(1);
    await getSyllabusSummary(1);
    await createChapter({ subjectId: 1, name: 'Ch 1', sequence: 1 });
    await updateChapter(1, { name: 'Ch 1b' });
    await deleteChapter(1);
    await createTopic({ chapterId: 1, name: 'Topic 1', sequence: 1 });
    await updateTopic(1, { status: 'taught' });
    await deleteTopic(1);
    await getStudentLearningDashboard();

    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/lms/student/dashboard', {
      withCredentials: false,
    });
  });
});
