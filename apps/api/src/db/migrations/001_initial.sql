CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('resident', 'operator', 'admin'))
);
CREATE TABLE areas (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, ward TEXT NOT NULL);
CREATE TABLE operator_areas (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  area_id TEXT NOT NULL REFERENCES areas(id),
  PRIMARY KEY (user_id, area_id)
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE supply_schedules (
  id TEXT PRIMARY KEY,
  area_id TEXT NOT NULL REFERENCES areas(id),
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL CHECK (end_time > start_time),
  note TEXT NOT NULL DEFAULT '',
  published_by TEXT NOT NULL REFERENCES users(id),
  updated_at TEXT NOT NULL,
  UNIQUE (area_id, date, start_time)
);
CREATE TABLE issues (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  area_id TEXT NOT NULL REFERENCES areas(id),
  reporter_id TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('leak', 'low_pressure', 'missed_supply')),
  location TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('reported', 'acknowledged', 'assigned', 'in_progress', 'resolved')),
  assignee_id TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX issues_area_status ON issues(area_id, status);
CREATE INDEX issues_reporter ON issues(reporter_id, created_at);
CREATE TABLE issue_events (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('reported', 'acknowledged', 'assigned', 'in_progress', 'resolved')),
  note TEXT NOT NULL,
  actor_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX events_issue ON issue_events(issue_id, created_at);
