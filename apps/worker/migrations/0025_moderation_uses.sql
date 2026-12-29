-- The publish-time check (POST /free/moderate, apps/worker/src/moderation-uses.ts): one row per check asked for,
-- so one account can't spend the shared free AI budget on it (E1, Bryan 20 December 2026). Rows older than a day
-- are deleted as new ones are written. Nothing about the tool is stored.
CREATE TABLE moderation_uses (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX moderation_uses_uid ON moderation_uses (uid, created_at);
CREATE INDEX moderation_uses_created ON moderation_uses (created_at);
