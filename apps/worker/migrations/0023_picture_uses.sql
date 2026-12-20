-- Drawn pictures of the tools people build (apps/worker/src/picture.ts, Bryan 19 December 2026): one row per
-- picture asked for, so an account has a daily limit and everyone together a monthly one in dollars.
-- `cost_micro` is what is held while it is drawn, then what it cost (0 when it failed before costing anything).
-- Nothing about the tool or the picture is stored.
CREATE TABLE picture_uses (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  month TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  cost_micro INTEGER NOT NULL
);
CREATE INDEX picture_uses_uid ON picture_uses (uid, created_at);
CREATE INDEX picture_uses_month ON picture_uses (month);
