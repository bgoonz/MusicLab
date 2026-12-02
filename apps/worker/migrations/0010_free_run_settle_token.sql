-- Security audit, 1 December 2026: settling a free run is claimed with a token, so a late finish and
-- the stale-run reclaimer can't both charge the budget or count the run.
ALTER TABLE free_runs ADD COLUMN settle_token TEXT;
