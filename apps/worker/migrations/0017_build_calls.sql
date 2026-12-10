-- Every upstream call a hosted tool build makes (Investigation 07, stage 1): usage and cost only, to see
-- the real cache hit rate and cost per build by prompt variant (10 December). No user id, request text,
-- tool or run id: build_id is a random id that only groups one build's calls. Rows older than 90 days
-- are removed as new ones arrive.
CREATE TABLE build_calls (
  build_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  at INTEGER NOT NULL,
  -- create | refine | repair
  mode TEXT NOT NULL,
  paid INTEGER NOT NULL DEFAULT 0,
  -- picker | create | correction ... (AttemptRecord.role) and valid | invalid | error ... (outcome)
  role TEXT NOT NULL,
  outcome TEXT NOT NULL,
  model TEXT NOT NULL,
  resolved_model TEXT,
  provider TEXT,
  prompt_variant TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  cache_read_tokens INTEGER,
  cache_write_tokens INTEGER,
  reasoning_tokens INTEGER,
  -- OpenRouter's reported cost in micro-dollars, or NULL when it didn't say.
  cost_micro INTEGER,
  PRIMARY KEY (build_id, seq)
);
CREATE INDEX build_calls_at ON build_calls (at);
