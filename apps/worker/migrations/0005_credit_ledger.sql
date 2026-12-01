-- Paid generation credits (phase 17): an auditable ledger, separate from the free allowance.
-- Amounts are in millionths of a US dollar of model cost ("credit micro-units").

-- One row per account with credits. Available = balance - reserved.
CREATE TABLE credit_accounts (
  uid TEXT PRIMARY KEY,
  balance_micro INTEGER NOT NULL DEFAULT 0 CHECK (balance_micro >= 0),
  reserved_micro INTEGER NOT NULL DEFAULT 0 CHECK (reserved_micro >= 0),
  updated_at INTEGER NOT NULL
);

-- Every change to a balance, never edited. `ref` makes each external event count once: a Stripe
-- event id for purchases and refunds, a hold id for usage, an admin note id for grants.
CREATE TABLE credit_entries (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('grant', 'purchase', 'usage', 'adjustment', 'refund')),
  amount_micro INTEGER NOT NULL,          -- positive adds credit, negative takes it away
  balance_after_micro INTEGER NOT NULL,
  ref TEXT,
  note TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX credit_entries_ref ON credit_entries (kind, ref) WHERE ref IS NOT NULL;
CREATE INDEX credit_entries_uid ON credit_entries (uid, created_at);

-- Credit held for a paid request in progress, settled with its real cost when it ends.
CREATE TABLE credit_holds (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  amount_micro INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  settled_at INTEGER,
  charged_micro INTEGER,
  outcome TEXT                            -- 'ok', 'failed' or 'expired'
);
CREATE INDEX credit_holds_open ON credit_holds (settled_at, created_at);
CREATE INDEX credit_holds_uid ON credit_holds (uid, created_at);
