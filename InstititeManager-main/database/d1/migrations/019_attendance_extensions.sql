-- 019 attendance extensions (PROPOSED — review before applying)
-- Adds missing leave document/decision metadata and default attendance rule settings
-- without modifying previously applied migrations (000-018) or breaking reporting views.
--
-- Note on status enums:
-- - attendance_sessions.status currently uses ('draft', 'submitted', 'cancelled') and
--   v_student_attendance / v_daily_attendance filter on status = 'submitted'.
-- - attendance_records.status currently uses ('present', 'absent', 'late', 'leave') and
--   v_student_attendance excludes 'leave' from the denominator.
--   Supporting 'half-day' in SQLite requires recreating attendance_records with an
--   updated CHECK constraint and updating v_student_attendance denominator weighting.

ALTER TABLE student_leave_requests ADD COLUMN document_key TEXT;
ALTER TABLE student_leave_requests ADD COLUMN decision_note TEXT;
ALTER TABLE student_leave_requests ADD COLUMN decided_by INTEGER REFERENCES users(id);
ALTER TABLE student_leave_requests ADD COLUMN decided_at TEXT;

INSERT INTO institute_settings (key, value) VALUES
  ('correction_window_minutes', '15'),
  ('late_grace_period_minutes', '10'),
  ('working_days', '["mon","tue","wed","thu","fri","sat"]')
ON CONFLICT(key) DO NOTHING;
