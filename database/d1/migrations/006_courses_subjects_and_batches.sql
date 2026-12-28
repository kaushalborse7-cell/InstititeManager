-- 006 courses subjects and batches

CREATE TABLE courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  UNIQUE(code)
);

CREATE TABLE subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  UNIQUE(code)
);

CREATE TABLE course_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL,
  subject_id INTEGER NOT NULL,
  FOREIGN KEY(course_id) REFERENCES courses(id),
  FOREIGN KEY(subject_id) REFERENCES subjects(id),
  UNIQUE(course_id,subject_id)
);

CREATE INDEX idx_course_subjects_1 ON course_subjects(course_id);

CREATE INDEX idx_course_subjects_2 ON course_subjects(subject_id);

CREATE TABLE rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  FOREIGN KEY(branch_id) REFERENCES branches(id),
  CHECK(capacity > 0),
  UNIQUE(branch_id,name)
);

CREATE INDEX idx_rooms_1 ON rooms(branch_id);

CREATE TABLE batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_id INTEGER NOT NULL,
  academic_year_id INTEGER NOT NULL,
  course_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  FOREIGN KEY(branch_id) REFERENCES branches(id),
  FOREIGN KEY(academic_year_id) REFERENCES academic_years(id),
  FOREIGN KEY(course_id) REFERENCES courses(id),
  CHECK(capacity > 0),
  CHECK(status IN ('active','archived')),
  UNIQUE(branch_id,academic_year_id,name)
);

CREATE INDEX idx_batches_1 ON batches(branch_id);

CREATE INDEX idx_batches_2 ON batches(academic_year_id);

CREATE INDEX idx_batches_3 ON batches(course_id);

CREATE TABLE batch_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER NOT NULL,
  subject_id INTEGER NOT NULL,
  FOREIGN KEY(batch_id) REFERENCES batches(id),
  FOREIGN KEY(subject_id) REFERENCES subjects(id),
  UNIQUE(batch_id,subject_id)
);

CREATE INDEX idx_batch_subjects_1 ON batch_subjects(batch_id);

CREATE INDEX idx_batch_subjects_2 ON batch_subjects(subject_id);
