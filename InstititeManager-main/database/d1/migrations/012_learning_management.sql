-- 012 learning management

CREATE TABLE syllabus_chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  FOREIGN KEY(subject_id) REFERENCES subjects(id),
  UNIQUE(subject_id,sequence)
);

CREATE INDEX idx_syllabus_chapters_1 ON syllabus_chapters(subject_id);

CREATE TABLE syllabus_topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chapter_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  FOREIGN KEY(chapter_id) REFERENCES syllabus_chapters(id),
  UNIQUE(chapter_id,sequence)
);

CREATE INDEX idx_syllabus_topics_1 ON syllabus_topics(chapter_id);

CREATE TABLE lesson_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lecture_id INTEGER NOT NULL,
  topic_id INTEGER NOT NULL,
  notes TEXT,
  completed INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY(lecture_id) REFERENCES lecture_schedules(id),
  FOREIGN KEY(topic_id) REFERENCES syllabus_topics(id),
  CHECK(completed IN (0,1)),
  UNIQUE(lecture_id,topic_id)
);

CREATE INDEX idx_lesson_logs_1 ON lesson_logs(lecture_id);

CREATE INDEX idx_lesson_logs_2 ON lesson_logs(topic_id);

CREATE TABLE study_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  teacher_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  object_key TEXT,
  external_url TEXT,
  status TEXT NOT NULL,
  published_at TEXT,
  FOREIGN KEY(subject_id) REFERENCES subjects(id),
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  CHECK(status IN ('draft','published','archived'))
);

CREATE INDEX idx_study_materials_1 ON study_materials(subject_id);

CREATE INDEX idx_study_materials_2 ON study_materials(teacher_id);

CREATE TABLE material_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL,
  batch_id INTEGER NOT NULL,
  FOREIGN KEY(material_id) REFERENCES study_materials(id),
  FOREIGN KEY(batch_id) REFERENCES batches(id),
  UNIQUE(material_id,batch_id)
);

CREATE INDEX idx_material_batches_1 ON material_batches(material_id);

CREATE INDEX idx_material_batches_2 ON material_batches(batch_id);

CREATE TABLE homework (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_subject_id INTEGER NOT NULL,
  teacher_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  instructions TEXT,
  object_key TEXT,
  published_at TEXT,
  due_at TEXT NOT NULL,
  max_marks INTEGER NOT NULL DEFAULT 10,
  status TEXT NOT NULL,
  FOREIGN KEY(batch_subject_id) REFERENCES batch_subjects(id),
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  CHECK(max_marks>0),
  CHECK(status IN ('draft','published','closed'))
);

CREATE INDEX idx_homework_1 ON homework(batch_subject_id);

CREATE INDEX idx_homework_2 ON homework(teacher_id);

CREATE INDEX idx_homework_3 ON homework(due_at);

CREATE TABLE homework_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  homework_id INTEGER NOT NULL,
  enrollment_id INTEGER NOT NULL,
  attempt INTEGER NOT NULL,
  submitted_at TEXT NOT NULL,
  object_key TEXT,
  answer_text TEXT,
  status TEXT NOT NULL,
  marks INTEGER,
  feedback TEXT,
  FOREIGN KEY(homework_id) REFERENCES homework(id),
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  CHECK(attempt>0),
  CHECK(marks IS NULL OR marks>=0),
  CHECK(status IN ('submitted','reviewed','returned')),
  UNIQUE(homework_id,enrollment_id,attempt)
);

CREATE INDEX idx_homework_submissions_1 ON homework_submissions(homework_id);

CREATE INDEX idx_homework_submissions_2 ON homework_submissions(enrollment_id);

CREATE TRIGGER homework_batch_insert BEFORE INSERT ON homework_submissions WHEN NOT EXISTS (SELECT 1 FROM homework h JOIN batch_subjects bs ON bs.id=h.batch_subject_id JOIN enrollments e ON e.id=NEW.enrollment_id WHERE h.id=NEW.homework_id AND e.batch_id=bs.batch_id AND (NEW.marks IS NULL OR NEW.marks<=h.max_marks)) BEGIN SELECT RAISE(ABORT,'Invalid homework enrollment or marks'); END;

CREATE TRIGGER homework_batch_update BEFORE UPDATE ON homework_submissions WHEN NOT EXISTS (SELECT 1 FROM homework h JOIN batch_subjects bs ON bs.id=h.batch_subject_id JOIN enrollments e ON e.id=NEW.enrollment_id WHERE h.id=NEW.homework_id AND e.batch_id=bs.batch_id AND (NEW.marks IS NULL OR NEW.marks<=h.max_marks)) BEGIN SELECT RAISE(ABORT,'Invalid homework enrollment or marks'); END;

CREATE TABLE doubts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  batch_subject_id INTEGER NOT NULL,
  question TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(batch_subject_id) REFERENCES batch_subjects(id),
  CHECK(status IN ('open','resolved'))
);

CREATE INDEX idx_doubts_1 ON doubts(enrollment_id);

CREATE INDEX idx_doubts_2 ON doubts(batch_subject_id);

CREATE TABLE doubt_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doubt_id INTEGER NOT NULL,
  author_id INTEGER NOT NULL,
  reply TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(doubt_id) REFERENCES doubts(id),
  FOREIGN KEY(author_id) REFERENCES users(id)
);

CREATE INDEX idx_doubt_replies_1 ON doubt_replies(doubt_id);

CREATE INDEX idx_doubt_replies_2 ON doubt_replies(author_id);
