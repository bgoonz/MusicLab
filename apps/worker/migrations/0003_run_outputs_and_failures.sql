-- Which model made each run's tool, and a fingerprint of the tool, so a "fix" is only free for a
-- tool the free AI made (and uses the model that made it).
ALTER TABLE free_runs ADD COLUMN model TEXT;
ALTER TABLE free_runs ADD COLUMN output_hash TEXT;
CREATE INDEX free_runs_output ON free_runs (uid, output_hash);

-- Runs that didn't finish with a result. They cost the shared budget without using up an allowance,
-- so only a few are allowed per account.
ALTER TABLE free_users ADD COLUMN failures INTEGER NOT NULL DEFAULT 0;
