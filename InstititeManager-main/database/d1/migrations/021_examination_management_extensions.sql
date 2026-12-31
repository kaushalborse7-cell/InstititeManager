-- 021 examination management extensions
-- Additive columns for Module 09 (Examination Management) preserving 000-018,
-- existing triggers (exam_candidate_batch_*, exam_marks_range_*), and reporting views.

-- 1. Examinations workflow, locking & rounding
ALTER TABLE examinations ADD COLUMN workflow_state TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE examinations ADD COLUMN is_locked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE examinations ADD COLUMN rounding_mode TEXT NOT NULL DEFAULT 'nearest';
ALTER TABLE examinations ADD COLUMN verified_by INTEGER REFERENCES users(id);
ALTER TABLE examinations ADD COLUMN verified_at TEXT;
ALTER TABLE examinations ADD COLUMN locked_by INTEGER REFERENCES users(id);
ALTER TABLE examinations ADD COLUMN locked_at TEXT;

-- 2. Exam subjects schedule, room & weightage
ALTER TABLE exam_subjects ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 60;
ALTER TABLE exam_subjects ADD COLUMN room_id INTEGER REFERENCES rooms(id);
ALTER TABLE exam_subjects ADD COLUMN weightage REAL NOT NULL DEFAULT 1.0;
ALTER TABLE exam_subjects ADD COLUMN ends_at TEXT;

-- 3. Question bank syllabus links
ALTER TABLE question_bank ADD COLUMN chapter_id INTEGER REFERENCES syllabus_chapters(id);
ALTER TABLE question_bank ADD COLUMN topic_id INTEGER REFERENCES syllabus_topics(id);

-- 4. Question papers file metadata & access window
ALTER TABLE exam_question_papers ADD COLUMN file_url TEXT;
ALTER TABLE exam_question_papers ADD COLUMN mime_type TEXT;
ALTER TABLE exam_question_papers ADD COLUMN file_size_bytes INTEGER;
ALTER TABLE exam_question_papers ADD COLUMN answer_key_url TEXT;
ALTER TABLE exam_question_papers ADD COLUMN answer_key_object_key TEXT;
ALTER TABLE exam_question_papers ADD COLUMN access_starts_at TEXT;
ALTER TABLE exam_question_papers ADD COLUMN access_ends_at TEXT;

-- 5. Exam candidates eligibility tracking
ALTER TABLE exam_candidates ADD COLUMN eligibility_status TEXT NOT NULL DEFAULT 'eligible';
ALTER TABLE exam_candidates ADD COLUMN reason TEXT;
ALTER TABLE exam_candidates ADD COLUMN updated_by INTEGER REFERENCES users(id);
ALTER TABLE exam_candidates ADD COLUMN updated_at TEXT;

-- 6. Exam marks component breakdown, exemption & retest tracking
ALTER TABLE exam_marks ADD COLUMN theory_marks INTEGER;
ALTER TABLE exam_marks ADD COLUMN practical_marks INTEGER;
ALTER TABLE exam_marks ADD COLUMN internal_marks INTEGER;
ALTER TABLE exam_marks ADD COLUMN is_exempted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE exam_marks ADD COLUMN is_retest INTEGER NOT NULL DEFAULT 0;
ALTER TABLE exam_marks ADD COLUMN prior_mark_id INTEGER REFERENCES exam_marks(id);
ALTER TABLE exam_marks ADD COLUMN entered_by INTEGER REFERENCES users(id);
ALTER TABLE exam_marks ADD COLUMN entered_at TEXT;

-- 7. Grading rules metadata
ALTER TABLE grading_rules ADD COLUMN description TEXT;
ALTER TABLE grading_rules ADD COLUMN is_passing INTEGER NOT NULL DEFAULT 1;
