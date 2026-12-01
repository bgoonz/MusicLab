-- Refunds of unused credit (decision 13, 1 December): on request, and automatically when an
-- account is deleted. The Worker takes the unused credit off the balance (an "adjustment" entry,
-- so it can't be spent) and records the request here; the maintainer refunds it in the Stripe
-- dashboard to the card that paid, then marks the row done.
CREATE TABLE refund_requests (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  amount_micro INTEGER NOT NULL,          -- unused credit taken off the balance
  reason TEXT NOT NULL,                   -- 'requested' or 'account_deleted', plus any note
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  created_at INTEGER NOT NULL,
  done_at INTEGER
);
CREATE INDEX refund_requests_open ON refund_requests (status, created_at);
