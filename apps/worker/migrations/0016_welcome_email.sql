-- The welcome email (welcome-email.ts): one row per account that got one, or was meant to. The row is
-- written before sending (uid is the primary key), so a retry, a second device or a second sign-in can
-- never send it twice. No email address is stored: only the account id and what happened.
CREATE TABLE welcome_emails (
  uid TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'skipped')),
  reason TEXT,
  created_at INTEGER NOT NULL,
  done_at INTEGER
);
CREATE INDEX welcome_emails_created ON welcome_emails (created_at);

-- Switches staff flip on the admin page, as key/value. 'welcome_email' = 'on' | 'off' (no row = on).
CREATE TABLE worker_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
