-- Feedback that can earn credits (the promotion banner and the paid-limit report): kept here, not
-- on GitHub, so staff can read it on the admin page and award credits from it. One row per message.
-- An award is a 'grant' in credit_entries with ref 'feedback:<id>', so it is paid at most once.
CREATE TABLE reward_feedback (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  topic TEXT NOT NULL CHECK (topic IN ('promotion', 'paid-limit')),
  message TEXT NOT NULL,
  page TEXT,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'awarded', 'declined')),
  awarded_micro INTEGER,
  decided_at INTEGER,
  decided_by TEXT
);
CREATE INDEX reward_feedback_status ON reward_feedback (status, created_at);
CREATE INDEX reward_feedback_uid ON reward_feedback (uid, created_at);
