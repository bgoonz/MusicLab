-- My files sync (cloud.ts, docs/plans/my-files-sync.md): the key to the musician's own Google Drive folder, so they
-- allow it once. No email address, no file names, nothing of the files.
--
-- cloud_starts: one row per Connect press, for the ten minutes Google's screen may take. Only the state's SHA-256 is
-- kept. A state is used at most once (used_at), which also empties the PKCE verifier. Rows older than a day are
-- deleted as new ones are made.
CREATE TABLE cloud_starts (
  state_hash TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  service TEXT NOT NULL,
  platform TEXT NOT NULL,
  verifier TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX cloud_starts_uid_created ON cloud_starts (uid, created_at);
CREATE INDEX cloud_starts_created ON cloud_starts (created_at);
-- One connection per account and service. connection_id is what devices see: the same again after disconnecting and
-- connecting the same Google account. account_tag is a keyed hash of the Google account, only to tell whether two
-- Practice Lab accounts share one. token is the refresh token, encrypted (AES-GCM, CLOUD_TOKEN_KEY); null once
-- Google has ended it, and the musician has to connect again.
CREATE TABLE cloud_connections (
  uid TEXT NOT NULL,
  service TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  account_tag TEXT NOT NULL,
  token TEXT,
  key_version INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  used_at INTEGER NOT NULL,
  -- Access tokens given out since window_start, for the limit per account.
  window_start INTEGER NOT NULL DEFAULT 0,
  window_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (uid, service)
);
CREATE INDEX cloud_connections_account ON cloud_connections (service, account_tag);
CREATE INDEX cloud_connections_used ON cloud_connections (used_at);
