-- 013 examination management

CREATE TABLE exam_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  UNIQUE(name)
);

CREATE TABLE examinations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER NOT NULL,
  exam_type_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(batch_id) REFERENCES batches(id),
  FOREIGN KEY(exam_type_id) REFERENCES exam_types(id),
  CHECK(status IN ('draft','scheduled','completed','published','cancelled'))
);

CREATE INDEX idx_examinations_1 ON examinations(batch_id);

CREATE INDEX idx_examinations_2 ON examinations(exam_type_id);

CREATE TABLE exam_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL,
  batch_subject_id INTEGER NOT NULL,
  max_marks INTEGER NOT NULL,
  pass_marks INTEGER NOT NULL,
  starts_at TEXT NOT NULL,
  FOREIGN KEY(exam_id) REFERENCES examinations(id),
  FOREIGN KEY(batch_subject_id) REFERENCES batch_subjects(id),
  CHECK(max_marks>0),
  CHECK(pass_marks BETWEEN 0 AND max_marks),
  UNIQUE(exam_id,batch_subject_id)
);

CREATE INDEX idx_exam_subjects_1 ON exam_subjects(exam_id);

CREATE INDEX idx_exam_subjects_2 ON exam_subjects(batch_subject_id);

CREATE TABLE exam_candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL,
  enrollment_id INTEGER NOT NULL,
  FOREIGN KEY(exam_id) REFERENCES examinations(id),
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  UNIQUE(exam_id,enrollment_id)
);

CREATE INDEX idx_exam_candidates_1 ON exam_candidates(exam_id);

CREATE INDEX idx_exam_candidates_2 ON exam_candidates(enrollment_id);

CREATE TRIGGER exam_candidate_batch_insert BEFORE INSERT ON exam_candidates WHEN NOT EXISTS (SELECT 1 FROM examinations x JOIN enrollments e ON e.id=NEW.enrollment_id WHERE x.id=NEW.exam_id AND x.batch_id=e.batch_id) BEGIN SELECT RAISE(ABORT,'Candidate must belong to exam batch'); END;

CREATE TRIGGER exam_candidate_batch_update BEFORE UPDATE ON exam_candidates WHEN NOT EXISTS (SELECT 1 FROM examinations x JOIN enrollments e ON e.id=NEW.enrollment_id WHERE x.id=NEW.exam_id AND x.batch_id=e.batch_id) BEGIN SELECT RAISE(ABORT,'Candidate must belong to exam batch'); END;

CREATE TABLE exam_marks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_subject_id INTEGER NOT NULL,
  candidate_id INTEGER NOT NULL,
  marks INTEGER,
  status TEXT NOT NULL,
  remarks TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY(exam_subject_id) REFERENCES exam_subjects(id),
  FOREIGN KEY(candidate_id) REFERENCES exam_candidates(id),
  CHECK((status='scored' AND marks IS NOT NULL AND marks>=0) OR (status IN ('absent','pending') AND marks IS NULL)),
  CHECK(version>0),
  UNIQUE(exam_subject_id,candidate_id)
);

CREATE INDEX idx_exam_marks_1 ON exam_marks(exam_subject_id);

CREATE INDEX idx_exam_marks_2 ON exam_marks(candidate_id);

CREATE TRIGGER exam_marks_range_insert BEFORE INSERT ON exam_marks WHEN NOT EXISTS (SELECT 1 FROM exam_subjects es JOIN exam_candidates ec ON ec.id=NEW.candidate_id WHERE es.id=NEW.exam_subject_id AND es.exam_id=ec.exam_id AND (NEW.marks IS NULL OR NEW.marks<=es.max_marks)) BEGIN SELECT RAISE(ABORT,'Invalid marks or examination candidate'); END;

CREATE TRIGGER exam_marks_range_update BEFORE UPDATE ON exam_marks WHEN NOT EXISTS (SELECT 1 FROM exam_subjects es JOIN exam_candidates ec ON ec.id=NEW.candidate_id WHERE es.id=NEW.exam_subject_id AND es.exam_id=ec.exam_id AND (NEW.marks IS NULL OR NEW.marks<=es.max_marks)) BEGIN SELECT RAISE(ABORT,'Invalid marks or examination candidate'); END;

CREATE TABLE result_publications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_subject_id INTEGER NOT NULL,
  confirmed_by INTEGER NOT NULL,
  confirmed_at TEXT NOT NULL,
  release_at TEXT NOT NULL,
  status TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY(exam_subject_id) REFERENCES exam_subjects(id),
  FOREIGN KEY(confirmed_by) REFERENCES users(id),
  CHECK(release_at>=confirmed_at),
  CHECK(status IN ('pending','published','cancelled')),
  UNIQUE(exam_subject_id,version)
);

CREATE INDEX idx_result_publications_1 ON result_publications(exam_subject_id);

CREATE INDEX idx_result_publications_2 ON result_publications(confirmed_by);

CREATE TABLE marks_corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mark_id INTEGER NOT NULL,
  changed_by INTEGER NOT NULL,
  old_marks INTEGER,
  new_marks INTEGER,
  reason TEXT NOT NULL,
  changed_at TEXT NOT NULL,
  FOREIGN KEY(mark_id) REFERENCES exam_marks(id),
  FOREIGN KEY(changed_by) REFERENCES users(id)
);

CREATE INDEX idx_marks_corrections_1 ON marks_corrections(mark_id);

CREATE INDEX idx_marks_corrections_2 ON marks_corrections(changed_by);

CREATE TABLE grading_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  grade TEXT NOT NULL,
  min_percent INTEGER NOT NULL,
  max_percent INTEGER NOT NULL,
  CHECK(min_percent BETWEEN 0 AND 100),
  CHECK(max_percent BETWEEN min_percent AND 100),
  UNIQUE(grade)
);

CREATE TABLE question_bank (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  teacher_id INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  question_type TEXT NOT NULL,
  marks INTEGER NOT NULL,
  difficulty TEXT NOT NULL,
  FOREIGN KEY(subject_id) REFERENCES subjects(id),
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  CHECK(question_type IN ('theory','mcq')),
  CHECK(difficulty IN ('easy','medium','hard')),
  CHECK(marks>0)
);

CREATE INDEX idx_question_bank_1 ON question_bank(subject_id);

CREATE INDEX idx_question_bank_2 ON question_bank(teacher_id);

CREATE TABLE question_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id INTEGER NOT NULL,
  option_text TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(question_id) REFERENCES question_bank(id),
  CHECK(is_correct IN (0,1))
);

CREATE INDEX idx_question_options_1 ON question_options(question_id);

CREATE TABLE exam_question_papers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_subject_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  object_key TEXT,
  status TEXT NOT NULL,
  FOREIGN KEY(exam_subject_id) REFERENCES exam_subjects(id),
  CHECK(status IN ('draft','approved','archived')),
  UNIQUE(exam_subject_id)
);

CREATE INDEX idx_exam_question_papers_1 ON exam_question_papers(exam_subject_id);

CREATE TABLE exam_paper_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paper_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  sequence INTEGER NOT NULL,
  marks INTEGER NOT NULL,
  FOREIGN KEY(paper_id) REFERENCES exam_question_papers(id),
  FOREIGN KEY(question_id) REFERENCES question_bank(id),
  CHECK(marks>0),
  CHECK(sequence>0),
  UNIQUE(paper_id,sequence),
  UNIQUE(paper_id,question_id)
);

CREATE INDEX idx_exam_paper_questions_1 ON exam_paper_questions(paper_id);

CREATE INDEX idx_exam_paper_questions_2 ON exam_paper_questions(question_id);
