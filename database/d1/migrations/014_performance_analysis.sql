-- 014 performance analysis

CREATE TABLE performance_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  threshold INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  CHECK(enabled IN (0,1)),
  UNIQUE(code)
);

CREATE TABLE performance_flags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  rule_id INTEGER NOT NULL,
  observed_value INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(rule_id) REFERENCES performance_rules(id),
  CHECK(status IN ('open','reviewed','resolved'))
);

CREATE INDEX idx_performance_flags_1 ON performance_flags(enrollment_id);

CREATE INDEX idx_performance_flags_2 ON performance_flags(rule_id);

CREATE TABLE student_interventions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  flag_id INTEGER NOT NULL,
  teacher_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  follow_up_date TEXT NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(flag_id) REFERENCES performance_flags(id),
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  CHECK(status IN ('planned','completed','cancelled'))
);

CREATE INDEX idx_student_interventions_1 ON student_interventions(flag_id);

CREATE INDEX idx_student_interventions_2 ON student_interventions(teacher_id);

CREATE TABLE teacher_remarks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  teacher_id INTEGER NOT NULL,
  remark TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(teacher_id) REFERENCES teachers(id)
);

CREATE INDEX idx_teacher_remarks_1 ON teacher_remarks(enrollment_id);

CREATE INDEX idx_teacher_remarks_2 ON teacher_remarks(teacher_id);

CREATE TABLE student_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  subject_id INTEGER,
  target TEXT NOT NULL,
  due_date TEXT,
  status TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(subject_id) REFERENCES subjects(id),
  CHECK(status IN ('active','completed','cancelled'))
);

CREATE INDEX idx_student_goals_1 ON student_goals(enrollment_id);

CREATE INDEX idx_student_goals_2 ON student_goals(subject_id);
