-- Sign-in links from the app to the website (handoff.ts, docs/plans/app-to-web-sign-in.md): one row per
-- one-time code. Only the code's SHA-256 is kept, never the code. A code is used at most once (used_at),
-- within 60 seconds (expires_at). Rows older than a day are deleted as new codes are made.
CREATE TABLE sign_in_handoffs (
  code_hash TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX sign_in_handoffs_uid_created ON sign_in_handoffs (uid, created_at);
CREATE INDEX sign_in_handoffs_created ON sign_in_handoffs (created_at);
