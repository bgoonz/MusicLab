-- The monthly pool of free builds (docs/plans/monthly-build-pool.md; Bryan, 30 December 2026): one row per build or
-- fix paid by the Anthropic key. `period` is the first day of the credit's month ("2027-01-12"), `day` the UTC day.
-- A row counts `reserved_micro` until it is settled, then `cost_micro`, so a run that never settles counts in full.
-- `person` (an account or a browser) and `network` are keyed hashes, never an id or an address, and are emptied after
-- 35 days. `root` is the build a fix belongs to (a build's own id for itself).
CREATE TABLE pool_runs (
  id TEXT PRIMARY KEY,
  root TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('build', 'repair')),
  period TEXT NOT NULL,
  day TEXT NOT NULL,
  person TEXT,
  network TEXT,
  signed_in INTEGER NOT NULL,
  reserved_micro INTEGER NOT NULL,
  cost_micro INTEGER,
  ok INTEGER,
  model TEXT,
  output_hash TEXT,
  error TEXT,
  started_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX pool_runs_period ON pool_runs (period, day);
CREATE INDEX pool_runs_person ON pool_runs (person, period);
CREATE INDEX pool_runs_network ON pool_runs (network, period);
CREATE INDEX pool_runs_root ON pool_runs (root);
CREATE INDEX pool_runs_started ON pool_runs (started_at);

-- One row while Anthropic refuses the key (no credit left, a spending limit, a bad key), so nobody waits for a refusal.
CREATE TABLE pool_stop (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  reason TEXT NOT NULL,
  stopped_at INTEGER NOT NULL,
  until INTEGER NOT NULL
);
