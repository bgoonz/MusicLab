-- Each free or paid AI request's outcome, keyed by the run id the app sent (9 December). When the
-- browser's stream breaks (iOS drops it while Safari is in the background: "Load failed"), the run
-- keeps going and the app asks GET /free/run/:id for the result instead of showing an error.
-- Rows older than a day are removed as new runs start.
CREATE TABLE run_results (
  uid TEXT NOT NULL,
  run_id TEXT NOT NULL,
  -- running | done | failed
  status TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  -- The final event (the tool, lesson notes or plan) as JSON, once done.
  result TEXT,
  error TEXT,
  error_code TEXT,
  paid INTEGER NOT NULL DEFAULT 0,
  -- What was charged in credits (paid runs), in micro-dollars.
  charged_micro INTEGER,
  -- Set by POST /free/run/:id/cancel; the run checks it and stops.
  cancel INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (uid, run_id)
);
CREATE INDEX run_results_started ON run_results (uid, started_at);
