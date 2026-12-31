-- 015 communication management

CREATE TABLE notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL,
  published_at TEXT,
  FOREIGN KEY(author_id) REFERENCES users(id),
  CHECK(status IN ('draft','published','archived'))
);

CREATE INDEX idx_notices_1 ON notices(author_id);

CREATE TABLE notice_recipients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  notice_id INTEGER NOT NULL,
  batch_id INTEGER NOT NULL,
  FOREIGN KEY(notice_id) REFERENCES notices(id),
  FOREIGN KEY(batch_id) REFERENCES batches(id),
  UNIQUE(notice_id,batch_id)
);

CREATE INDEX idx_notice_recipients_1 ON notice_recipients(notice_id);

CREATE INDEX idx_notice_recipients_2 ON notice_recipients(batch_id);

CREATE TABLE notification_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  language TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL,
  CHECK(status IN ('draft','approved','disabled')),
  UNIQUE(code,language)
);

CREATE TABLE notification_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id INTEGER NOT NULL,
  source_version INTEGER NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  CHECK(status IN ('pending','cancelled','processed','failed','suppressed')),
  UNIQUE(event_type,source_type,source_id,source_version,enrollment_id)
);

CREATE INDEX idx_notification_events_1 ON notification_events(enrollment_id);

CREATE INDEX idx_notification_events_2 ON notification_events(status,due_at);

CREATE TABLE notification_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  guardian_id INTEGER NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_message_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(event_id) REFERENCES notification_events(id),
  FOREIGN KEY(guardian_id) REFERENCES guardians(id),
  CHECK(channel IN ('whatsapp')),
  CHECK(status IN ('pending','accepted','delivered','read','failed','suppressed')),
  CHECK(attempts>=0),
  UNIQUE(event_id,guardian_id,channel),
  UNIQUE(provider_message_id)
);

CREATE INDEX idx_notification_deliveries_1 ON notification_deliveries(event_id);

CREATE INDEX idx_notification_deliveries_2 ON notification_deliveries(guardian_id);

CREATE TABLE whatsapp_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_account_id TEXT NOT NULL,
  phone_number_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  CHECK(enabled IN (0,1)),
  UNIQUE(phone_number_id)
);

CREATE TABLE whatsapp_webhook_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  external_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL,
  processed_at TEXT,
  UNIQUE(external_event_id)
);

CREATE TABLE ptm_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  FOREIGN KEY(batch_id) REFERENCES batches(id)
);

CREATE INDEX idx_ptm_events_1 ON ptm_events(batch_id);

CREATE TABLE ptm_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ptm_id INTEGER NOT NULL,
  teacher_id INTEGER NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  FOREIGN KEY(ptm_id) REFERENCES ptm_events(id),
  FOREIGN KEY(teacher_id) REFERENCES teachers(id),
  CHECK(ends_at>starts_at),
  UNIQUE(teacher_id,starts_at)
);

CREATE INDEX idx_ptm_slots_1 ON ptm_slots(ptm_id);

CREATE INDEX idx_ptm_slots_2 ON ptm_slots(teacher_id);

CREATE TABLE ptm_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slot_id INTEGER NOT NULL,
  enrollment_id INTEGER NOT NULL,
  guardian_id INTEGER NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(slot_id) REFERENCES ptm_slots(id),
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(guardian_id) REFERENCES guardians(id),
  CHECK(status IN ('confirmed','cancelled','completed'))
);

CREATE INDEX idx_ptm_bookings_1 ON ptm_bookings(slot_id);

CREATE INDEX idx_ptm_bookings_2 ON ptm_bookings(enrollment_id);

CREATE INDEX idx_ptm_bookings_3 ON ptm_bookings(guardian_id);

CREATE UNIQUE INDEX idx_ptm_occupied ON ptm_bookings(slot_id) WHERE status IN ('confirmed','completed');

CREATE TRIGGER ptm_guardian_insert BEFORE INSERT ON ptm_bookings WHEN NOT EXISTS (SELECT 1 FROM ptm_slots sl JOIN ptm_events p ON p.id=sl.ptm_id JOIN enrollments e ON e.id=NEW.enrollment_id JOIN student_guardians sg ON sg.student_id=e.student_id AND sg.guardian_id=NEW.guardian_id WHERE sl.id=NEW.slot_id AND p.batch_id=e.batch_id) BEGIN SELECT RAISE(ABORT,'Invalid PTM guardian or batch'); END;

CREATE TRIGGER ptm_guardian_update BEFORE UPDATE ON ptm_bookings WHEN NOT EXISTS (SELECT 1 FROM ptm_slots sl JOIN ptm_events p ON p.id=sl.ptm_id JOIN enrollments e ON e.id=NEW.enrollment_id JOIN student_guardians sg ON sg.student_id=e.student_id AND sg.guardian_id=NEW.guardian_id WHERE sl.id=NEW.slot_id AND p.batch_id=e.batch_id) BEGIN SELECT RAISE(ABORT,'Invalid PTM guardian or batch'); END;

CREATE TABLE in_app_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE INDEX idx_in_app_notifications_1 ON in_app_notifications(user_id);

CREATE INDEX idx_in_app_notifications_2 ON in_app_notifications(user_id,read_at);
