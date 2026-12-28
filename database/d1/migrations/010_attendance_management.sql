-- 010 attendance management

CREATE TABLE attendance_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lecture_id INTEGER,
  batch_id INTEGER REFERENCES batches(id),
  attendance_date TEXT,
  submitted_by INTEGER NOT NULL,
  submitted_at TEXT NOT NULL,
  status TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY(lecture_id) REFERENCES lecture_schedules(id),
  FOREIGN KEY(submitted_by) REFERENCES users(id),
  CHECK(status IN ('draft','submitted','cancelled')),
  CHECK(version>0),
  CHECK((lecture_id IS NOT NULL AND batch_id IS NULL AND attendance_date IS NULL) OR (lecture_id IS NULL AND batch_id IS NOT NULL AND attendance_date IS NOT NULL)),
  UNIQUE(lecture_id),
  UNIQUE(batch_id,attendance_date)
);

CREATE INDEX idx_attendance_sessions_1 ON attendance_sessions(lecture_id);

CREATE INDEX idx_attendance_sessions_2 ON attendance_sessions(submitted_by);

CREATE TABLE attendance_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  enrollment_id INTEGER NOT NULL,
  status TEXT NOT NULL,
  arrival_at TEXT,
  remarks TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY(session_id) REFERENCES attendance_sessions(id),
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  CHECK(status IN ('present','absent','late','leave')),
  CHECK(version>0),
  UNIQUE(session_id,enrollment_id)
);

CREATE INDEX idx_attendance_records_1 ON attendance_records(session_id);

CREATE INDEX idx_attendance_records_2 ON attendance_records(enrollment_id);

CREATE INDEX idx_attendance_records_3 ON attendance_records(enrollment_id,status);

CREATE TRIGGER attendance_batch_insert BEFORE INSERT ON attendance_records WHEN NOT EXISTS (SELECT 1 FROM attendance_sessions s LEFT JOIN lecture_schedules l ON l.id=s.lecture_id LEFT JOIN batch_subjects bs ON bs.id=l.batch_subject_id JOIN enrollments e ON e.id=NEW.enrollment_id WHERE s.id=NEW.session_id AND COALESCE(bs.batch_id,s.batch_id)=e.batch_id) BEGIN SELECT RAISE(ABORT,'Attendance enrollment must belong to session batch'); END;

CREATE TRIGGER attendance_batch_update BEFORE UPDATE ON attendance_records WHEN NOT EXISTS (SELECT 1 FROM attendance_sessions s LEFT JOIN lecture_schedules l ON l.id=s.lecture_id LEFT JOIN batch_subjects bs ON bs.id=l.batch_subject_id JOIN enrollments e ON e.id=NEW.enrollment_id WHERE s.id=NEW.session_id AND COALESCE(bs.batch_id,s.batch_id)=e.batch_id) BEGIN SELECT RAISE(ABORT,'Attendance enrollment must belong to session batch'); END;

CREATE TABLE student_leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  from_date TEXT NOT NULL,
  to_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  CHECK(to_date>=from_date),
  CHECK(status IN ('pending','approved','rejected'))
);

CREATE INDEX idx_student_leave_requests_1 ON student_leave_requests(enrollment_id);

CREATE TABLE attendance_corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id INTEGER NOT NULL,
  changed_by INTEGER NOT NULL,
  old_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  changed_at TEXT NOT NULL,
  FOREIGN KEY(record_id) REFERENCES attendance_records(id),
  FOREIGN KEY(changed_by) REFERENCES users(id)
);

CREATE INDEX idx_attendance_corrections_1 ON attendance_corrections(record_id);

CREATE INDEX idx_attendance_corrections_2 ON attendance_corrections(changed_by);
