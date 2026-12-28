-- 008 admissions students and enrollments

CREATE TABLE enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  course_id INTEGER NOT NULL,
  branch_id INTEGER NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(course_id) REFERENCES courses(id),
  FOREIGN KEY(branch_id) REFERENCES branches(id),
  CHECK(status IN ('new','contacted','demo','converted','closed'))
);

CREATE INDEX idx_enquiries_1 ON enquiries(course_id);

CREATE INDEX idx_enquiries_2 ON enquiries(branch_id);

CREATE INDEX idx_enquiries_3 ON enquiries(status,created_at);

CREATE TABLE students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  admission_number TEXT NOT NULL,
  name TEXT NOT NULL,
  school TEXT,
  board TEXT,
  status TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id),
  CHECK(status IN ('active','inactive','graduated')),
  UNIQUE(user_id),
  UNIQUE(admission_number)
);

CREATE INDEX idx_students_1 ON students(user_id);

CREATE TABLE guardians (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  verified_at TEXT,
  whatsapp_opt_in INTEGER NOT NULL DEFAULT 0,
  CHECK(whatsapp_opt_in IN (0,1)),
  CHECK(whatsapp_opt_in=0 OR (phone IS NOT NULL AND verified_at IS NOT NULL))
);

CREATE TABLE student_guardians (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  guardian_id INTEGER NOT NULL,
  relationship TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(student_id) REFERENCES students(id),
  FOREIGN KEY(guardian_id) REFERENCES guardians(id),
  CHECK(is_primary IN (0,1)),
  UNIQUE(student_id,guardian_id)
);

CREATE INDEX idx_student_guardians_1 ON student_guardians(student_id);

CREATE INDEX idx_student_guardians_2 ON student_guardians(guardian_id);

CREATE UNIQUE INDEX idx_primary_guardian ON student_guardians(student_id) WHERE is_primary=1;

CREATE TABLE enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  batch_id INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  status TEXT NOT NULL,
  FOREIGN KEY(student_id) REFERENCES students(id),
  FOREIGN KEY(batch_id) REFERENCES batches(id),
  CHECK(status IN ('active','completed','transferred','withdrawn')),
  CHECK(end_date IS NULL OR end_date >= start_date),
  UNIQUE(student_id,batch_id,start_date)
);

CREATE INDEX idx_enrollments_1 ON enrollments(student_id);

CREATE INDEX idx_enrollments_2 ON enrollments(batch_id);

CREATE TABLE enquiry_followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enquiry_id INTEGER NOT NULL,
  owner_id INTEGER NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL,
  remarks TEXT,
  FOREIGN KEY(enquiry_id) REFERENCES enquiries(id),
  FOREIGN KEY(owner_id) REFERENCES users(id),
  CHECK(status IN ('pending','completed','cancelled'))
);

CREATE INDEX idx_enquiry_followups_1 ON enquiry_followups(enquiry_id);

CREATE INDEX idx_enquiry_followups_2 ON enquiry_followups(owner_id);

CREATE TABLE demo_classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enquiry_id INTEGER NOT NULL,
  batch_id INTEGER NOT NULL,
  scheduled_at TEXT NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(enquiry_id) REFERENCES enquiries(id),
  FOREIGN KEY(batch_id) REFERENCES batches(id),
  CHECK(status IN ('scheduled','attended','missed','cancelled'))
);

CREATE INDEX idx_demo_classes_1 ON demo_classes(enquiry_id);

CREATE INDEX idx_demo_classes_2 ON demo_classes(batch_id);

CREATE TABLE admissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  enrollment_id INTEGER NOT NULL,
  enquiry_id INTEGER,
  approved_by INTEGER,
  status TEXT NOT NULL,
  admitted_at TEXT NOT NULL,
  FOREIGN KEY(student_id) REFERENCES students(id),
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(enquiry_id) REFERENCES enquiries(id),
  FOREIGN KEY(approved_by) REFERENCES users(id),
  CHECK(status IN ('pending','approved','rejected')),
  UNIQUE(enrollment_id)
);

CREATE INDEX idx_admissions_1 ON admissions(student_id);

CREATE INDEX idx_admissions_2 ON admissions(enrollment_id);

CREATE INDEX idx_admissions_3 ON admissions(enquiry_id);

CREATE INDEX idx_admissions_4 ON admissions(approved_by);

CREATE TABLE student_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  document_type TEXT NOT NULL,
  object_key TEXT NOT NULL,
  uploaded_at TEXT NOT NULL,
  FOREIGN KEY(student_id) REFERENCES students(id)
);

CREATE INDEX idx_student_documents_1 ON student_documents(student_id);

CREATE TABLE student_transfers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  new_enrollment_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  transferred_at TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(new_enrollment_id) REFERENCES enrollments(id)
);

CREATE INDEX idx_student_transfers_1 ON student_transfers(enrollment_id);

CREATE INDEX idx_student_transfers_2 ON student_transfers(new_enrollment_id);
