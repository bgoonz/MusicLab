-- Security audit, 1 December 2026: Stripe events are recorded and reconciled, not just acted on.

-- Every Checkout session the Worker starts, so a completed payment is matched to what was sold.
CREATE TABLE stripe_checkouts (
  id TEXT PRIMARY KEY,                     -- Stripe's Checkout session id
  uid TEXT NOT NULL,
  pack TEXT NOT NULL,
  credit_micro INTEGER NOT NULL,
  price_cents INTEGER NOT NULL,            -- before tax
  currency TEXT NOT NULL,
  payment_intent TEXT,                     -- filled in when it's paid
  created_at INTEGER NOT NULL,
  paid_at INTEGER
);
CREATE INDEX stripe_checkouts_payment ON stripe_checkouts (payment_intent);

-- Each verified webhook event, once.
CREATE TABLE stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  payment_intent TEXT,
  note TEXT,
  processed_at INTEGER NOT NULL
);

-- Changes to one payment happen one at a time (refunds and disputes can arrive together).
CREATE TABLE payment_locks (
  payment_intent TEXT PRIMARY KEY,
  locked_at INTEGER NOT NULL
);

-- Credit that should have been taken back (a refund or dispute) but was already spent.
CREATE TABLE credit_shortfalls (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  payment_intent TEXT NOT NULL,
  amount_micro INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);
CREATE INDEX credit_shortfalls_open ON credit_shortfalls (resolved_at, created_at);
