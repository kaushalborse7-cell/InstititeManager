-- 009 timetable and calendar

CREATE TABLE academic_calendar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_id INTEGER NOT NULL,
  event_date TEXT NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  FOREIGN KEY(branch_id) REFERENCES branches(id),
  CHECK(kind IN ('holiday','event','working_day'))
);

CREATE INDEX idx_academic_calendar_1 ON academic_calendar(branch_id);

CREATE TABLE lecture_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_subject_id INTEGER NOT NULL,
  teacher_id INTEGER NOT NULL,
  room_id INTEGER NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(batch_subject_id) REFERENCES batch_subjects(id),
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  FOREIGN KEY(room_id) REFERENCES rooms(id),
  CHECK(ends_at > starts_at),
  CHECK(status IN ('scheduled','completed','cancelled'))
);

CREATE INDEX idx_lecture_schedules_1 ON lecture_schedules(batch_subject_id);

CREATE INDEX idx_lecture_schedules_2 ON lecture_schedules(teacher_id);

CREATE INDEX idx_lecture_schedules_3 ON lecture_schedules(room_id);

CREATE INDEX idx_lecture_schedules_4 ON lecture_schedules(starts_at,status);

CREATE INDEX idx_lecture_schedules_5 ON lecture_schedules(teacher_id,starts_at);

CREATE INDEX idx_lecture_schedules_6 ON lecture_schedules(room_id,starts_at);
