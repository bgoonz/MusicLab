-- Free AI tool builds paid for with the app's OpenRouter key.

-- One row per signed-in user (Firebase uid) who has asked about or used free builds.
CREATE TABLE free_users (
  uid TEXT PRIMARY KEY,
  builds INTEGER NOT NULL DEFAULT 0,      -- tools built or changed (each counts as a free build)
  repairs INTEGER NOT NULL DEFAULT 0,     -- "fix the error" follow-ups, a few allowed per build
  busy_until INTEGER NOT NULL DEFAULT 0,  -- epoch ms; one free run at a time per user
  created_at INTEGER NOT NULL
);

-- Spending per budget period ("launch", then "YYYY-MM"), in millionths of a US dollar.
CREATE TABLE free_budget (
  period TEXT PRIMARY KEY,
  spent_micro INTEGER NOT NULL DEFAULT 0,
  reserved_micro INTEGER NOT NULL DEFAULT 0  -- held for runs in progress
);

-- Every run, for auditing and to release reservations a crashed run never settled.
CREATE TABLE free_runs (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  period TEXT NOT NULL,
  kind TEXT NOT NULL,            -- "build" or "repair"
  reserved_micro INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  ok INTEGER,
  cost_micro INTEGER,
  title TEXT,
  error TEXT
);
CREATE INDEX free_runs_open ON free_runs (finished_at, started_at);
CREATE INDEX free_runs_uid ON free_runs (uid, started_at);
