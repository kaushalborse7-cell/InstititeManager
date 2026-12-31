-- Tracks a complete demo import, which is intentionally not repeatable.
CREATE TABLE demo_seed_history (
  version TEXT PRIMARY KEY NOT NULL,
  applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
