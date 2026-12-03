-- Security audit, 1 December 2026 (task 32): a TURN relay purchase can carry an idempotency key, so a
-- retried request returns the hour it already paid for instead of paying twice. One row per account
-- and key, pointing at the credit hold that bought it; a retry after a failed attempt moves the row
-- to the new hold. No credential is stored: a replay asks Cloudflare for a new one that ends when the
-- paid hour does. Rows are only needed for a day or two and are deleted after that.
CREATE TABLE turn_requests (
  uid TEXT NOT NULL,
  request_key TEXT NOT NULL,
  hold_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (uid, request_key)
);
CREATE INDEX turn_requests_time ON turn_requests (created_at);
-- The relay's per-account and service-wide daily counts read relay holds by time.
CREATE INDEX credit_holds_created ON credit_holds (created_at);
