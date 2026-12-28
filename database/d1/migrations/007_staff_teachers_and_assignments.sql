-- 007 staff teachers and assignments

CREATE TABLE teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  employee_code TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id),
  UNIQUE(user_id),
  UNIQUE(employee_code)
);

CREATE INDEX idx_teachers_1 ON teachers(user_id);

CREATE TABLE staff_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  employee_code TEXT NOT NULL,
  designation TEXT NOT NULL,
  joined_on TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  FOREIGN KEY(user_id) REFERENCES users(id),
  CHECK(status IN ('active','inactive')),
  UNIQUE(user_id),
  UNIQUE(employee_code)
);

CREATE INDEX idx_staff_profiles_1 ON staff_profiles(user_id);

CREATE TABLE teacher_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id INTEGER NOT NULL,
  batch_subject_id INTEGER NOT NULL,
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  FOREIGN KEY(batch_subject_id) REFERENCES batch_subjects(id),
  UNIQUE(teacher_id,batch_subject_id)
);

CREATE INDEX idx_teacher_assignments_1 ON teacher_assignments(teacher_id);

CREATE INDEX idx_teacher_assignments_2 ON teacher_assignments(batch_subject_id);

CREATE TABLE teacher_leaves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  CHECK(end_date>=start_date),
  CHECK(status IN ('pending','approved','rejected'))
);

CREATE INDEX idx_teacher_leaves_1 ON teacher_leaves(teacher_id);

CREATE TABLE teacher_availability (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id INTEGER NOT NULL,
  weekday INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  CHECK(weekday BETWEEN 1 AND 7),
  CHECK(end_time>start_time),
  UNIQUE(teacher_id,weekday,start_time)
);

CREATE INDEX idx_teacher_availability_1 ON teacher_availability(teacher_id);
