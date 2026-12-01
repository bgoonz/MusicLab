-- Feedback messages forwarded to GitHub issues: when, and from whom (a hash of the sender's IP, never
-- the IP itself), so one sender can't flood the issue queue.
CREATE TABLE feedback_sends (
  sender TEXT NOT NULL,
  sent_at TEXT NOT NULL
);
CREATE INDEX feedback_sends_sender ON feedback_sends (sender, sent_at);
CREATE INDEX feedback_sends_time ON feedback_sends (sent_at);
