ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1));
CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX audit_time ON audit_log(created_at);
CREATE TABLE app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  community_name TEXT NOT NULL,
  support_email TEXT NOT NULL DEFAULT '',
  allow_registration INTEGER NOT NULL DEFAULT 1 CHECK (allow_registration IN (0, 1))
);
INSERT INTO app_settings VALUES (1, 'JalRakshak', '', 1);
CREATE TABLE water_quality_results (
  id TEXT PRIMARY KEY,
  area_id TEXT NOT NULL REFERENCES areas(id),
  sample_date TEXT NOT NULL,
  lab_name TEXT NOT NULL,
  report_reference TEXT NOT NULL,
  finding TEXT NOT NULL,
  evidence_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'confirmed')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  confirmed_by TEXT REFERENCES users(id),
  confirmed_at TEXT,
  CHECK ((status = 'draft' AND confirmed_by IS NULL AND confirmed_at IS NULL) OR (status = 'confirmed' AND confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL))
);
