-- 020 learning management extensions
-- Additive columns for Module 08 (Learning Management) without modifying 000-018
-- or breaking existing triggers (homework_batch_insert/update) and views (v_homework_performance).

-- 1. Study Materials extensions
ALTER TABLE study_materials ADD COLUMN course_id INTEGER REFERENCES courses(id);
ALTER TABLE study_materials ADD COLUMN chapter_id INTEGER REFERENCES syllabus_chapters(id);
ALTER TABLE study_materials ADD COLUMN topic_id INTEGER REFERENCES syllabus_topics(id);
ALTER TABLE study_materials ADD COLUMN material_type TEXT NOT NULL DEFAULT 'notes';
ALTER TABLE study_materials ADD COLUMN description TEXT;
ALTER TABLE study_materials ADD COLUMN file_url TEXT;
ALTER TABLE study_materials ADD COLUMN mime_type TEXT;
ALTER TABLE study_materials ADD COLUMN file_size_bytes INTEGER;
ALTER TABLE study_materials ADD COLUMN deleted_at TEXT;
ALTER TABLE study_materials ADD COLUMN created_at TEXT;
ALTER TABLE study_materials ADD COLUMN updated_at TEXT;

-- 2. Homework & Assignments extensions
ALTER TABLE homework ADD COLUMN chapter_id INTEGER REFERENCES syllabus_chapters(id);
ALTER TABLE homework ADD COLUMN topic_id INTEGER REFERENCES syllabus_topics(id);
ALTER TABLE homework ADD COLUMN attachments_json TEXT;
ALTER TABLE homework ADD COLUMN allow_late_submission INTEGER NOT NULL DEFAULT 1;
ALTER TABLE homework ADD COLUMN publish_at TEXT;
ALTER TABLE homework ADD COLUMN is_ungraded INTEGER NOT NULL DEFAULT 0;
ALTER TABLE homework ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE homework ADD COLUMN deleted_at TEXT;
ALTER TABLE homework ADD COLUMN created_at TEXT;
ALTER TABLE homework ADD COLUMN updated_at TEXT;

-- 3. Homework Submissions extensions
ALTER TABLE homework_submissions ADD COLUMN file_url TEXT;
ALTER TABLE homework_submissions ADD COLUMN mime_type TEXT;
ALTER TABLE homework_submissions ADD COLUMN file_size_bytes INTEGER;
ALTER TABLE homework_submissions ADD COLUMN is_late INTEGER NOT NULL DEFAULT 0;
ALTER TABLE homework_submissions ADD COLUMN graded_by INTEGER REFERENCES users(id);
ALTER TABLE homework_submissions ADD COLUMN graded_at TEXT;

-- 4. Doubts & Replies extensions
ALTER TABLE doubts ADD COLUMN chapter_id INTEGER REFERENCES syllabus_chapters(id);
ALTER TABLE doubts ADD COLUMN topic_id INTEGER REFERENCES syllabus_topics(id);
ALTER TABLE doubts ADD COLUMN file_url TEXT;
ALTER TABLE doubts ADD COLUMN storage_key TEXT;
ALTER TABLE doubts ADD COLUMN mime_type TEXT;
ALTER TABLE doubts ADD COLUMN file_size_bytes INTEGER;
ALTER TABLE doubts ADD COLUMN is_reopened INTEGER NOT NULL DEFAULT 0;
ALTER TABLE doubts ADD COLUMN resolved_by INTEGER REFERENCES users(id);
ALTER TABLE doubts ADD COLUMN resolved_at TEXT;
ALTER TABLE doubts ADD COLUMN reopened_by INTEGER REFERENCES users(id);
ALTER TABLE doubts ADD COLUMN reopened_at TEXT;

ALTER TABLE doubt_replies ADD COLUMN file_url TEXT;
ALTER TABLE doubt_replies ADD COLUMN storage_key TEXT;
ALTER TABLE doubt_replies ADD COLUMN mime_type TEXT;
ALTER TABLE doubt_replies ADD COLUMN file_size_bytes INTEGER;

-- 5. Syllabus Chapters & Topics extensions
ALTER TABLE syllabus_chapters ADD COLUMN description TEXT;
ALTER TABLE syllabus_chapters ADD COLUMN planned_completion_date TEXT;

ALTER TABLE syllabus_topics ADD COLUMN learning_objective TEXT;
ALTER TABLE syllabus_topics ADD COLUMN planned_completion_date TEXT;
ALTER TABLE syllabus_topics ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE syllabus_topics ADD COLUMN completed_at TEXT;
ALTER TABLE syllabus_topics ADD COLUMN taught_by INTEGER REFERENCES users(id);
