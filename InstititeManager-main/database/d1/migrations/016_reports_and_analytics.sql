-- 016 reports and analytics

CREATE TABLE saved_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  report_key TEXT NOT NULL,
  name TEXT NOT NULL,
  filters_json TEXT NOT NULL,
  FOREIGN KEY(owner_id) REFERENCES users(id),
  CHECK(json_valid(filters_json))
);

CREATE INDEX idx_saved_reports_1 ON saved_reports(owner_id);

CREATE TABLE report_exports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  report_key TEXT NOT NULL,
  format TEXT NOT NULL,
  status TEXT NOT NULL,
  object_key TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(owner_id) REFERENCES users(id),
  CHECK(format IN ('pdf','csv','xlsx')),
  CHECK(status IN ('pending','ready','failed'))
);

CREATE INDEX idx_report_exports_1 ON report_exports(owner_id);
