-- 022 communication manual dispatch & extensions
-- Creates manual_whatsapp_dispatches, adds backward-compatible columns to
-- notices, ptm_events, and notification_templates, and seeds default settings.

CREATE TABLE IF NOT EXISTS manual_whatsapp_dispatches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES notification_events(id),
  notice_id INTEGER REFERENCES notices(id),
  ptm_booking_id INTEGER REFERENCES ptm_bookings(id),
  enrollment_id INTEGER NOT NULL REFERENCES enrollments(id),
  guardian_id INTEGER REFERENCES guardians(id),
  template_id INTEGER REFERENCES notification_templates(id),
  message_type TEXT NOT NULL CHECK(message_type IN (
    'absence','result','fee_due','receipt','ptm','ptm_reminder',
    'notice','homework','exam_reminder','individual'
  )),
  language TEXT NOT NULL DEFAULT 'en',
  source_type TEXT NOT NULL,
  source_id INTEGER NOT NULL,
  source_version INTEGER NOT NULL DEFAULT 1,
  rendered_message TEXT NOT NULL,
  recipient_masked TEXT,
  eligibility_status TEXT NOT NULL CHECK(eligibility_status IN (
    'eligible','missing_guardian','missing_phone','invalid_phone',
    'missing_consent','unverified_phone','suppressed','stale_source'
  )),
  dispatch_status TEXT NOT NULL CHECK(dispatch_status IN (
    'SCHEDULED','READY','LINK_GENERATED','MANUALLY_SENT',
    'CANCELLED','FAILED','SUPPRESSED','SKIPPED'
  )),
  scheduled_at TEXT,
  link_generated_at TEXT,
  link_generated_by INTEGER REFERENCES users(id),
  link_generation_count INTEGER NOT NULL DEFAULT 0 CHECK(link_generation_count >= 0),
  confirmed_sent_at TEXT,
  confirmed_sent_by INTEGER REFERENCES users(id),
  failure_reason TEXT,
  cancellation_reason TEXT,
  skip_reason TEXT,
  claimed_by INTEGER REFERENCES users(id),
  claimed_at TEXT,
  created_by INTEGER REFERENCES users(id),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(message_type, source_type, source_id, source_version, enrollment_id)
);

CREATE INDEX IF NOT EXISTS idx_mwd_status_sched ON manual_whatsapp_dispatches(dispatch_status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_mwd_enrollment ON manual_whatsapp_dispatches(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_mwd_guardian ON manual_whatsapp_dispatches(guardian_id);
CREATE INDEX IF NOT EXISTS idx_mwd_notice ON manual_whatsapp_dispatches(notice_id);
CREATE INDEX IF NOT EXISTS idx_mwd_event ON manual_whatsapp_dispatches(event_id);
CREATE INDEX IF NOT EXISTS idx_mwd_ptm_booking ON manual_whatsapp_dispatches(ptm_booking_id);
CREATE INDEX IF NOT EXISTS idx_mwd_source ON manual_whatsapp_dispatches(source_type, source_id, source_version);

-- Backward-compatible extensions to existing Module 11 tables
ALTER TABLE notices ADD COLUMN audience_type TEXT NOT NULL DEFAULT 'batch';
ALTER TABLE notices ADD COLUMN scheduled_at TEXT;
ALTER TABLE notices ADD COLUMN created_at TEXT;

ALTER TABLE ptm_events ADD COLUMN location TEXT;
ALTER TABLE ptm_events ADD COLUMN instructions TEXT;
ALTER TABLE ptm_events ADD COLUMN status TEXT NOT NULL DEFAULT 'scheduled';
ALTER TABLE ptm_events ADD COLUMN slot_duration_minutes INTEGER NOT NULL DEFAULT 15;

ALTER TABLE notification_templates ADD COLUMN category TEXT NOT NULL DEFAULT 'notice';
ALTER TABLE notification_templates ADD COLUMN title TEXT;
ALTER TABLE notification_templates ADD COLUMN updated_at TEXT;

INSERT INTO institute_settings (key, value) VALUES
  ('country_code', '91'),
  ('result_include_marks', '1'),
  ('manual_whatsapp_enabled', '1'),
  ('fee_reminder_enabled', '1'),
  ('ptm_reminder_minutes_before', '60')
ON CONFLICT(key) DO NOTHING;
