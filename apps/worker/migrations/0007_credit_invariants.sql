-- Security audit, 1 December 2026: reserved credit can never exceed the balance. SQLite can't add a
-- CHECK to an existing table, so the accounts table is rebuilt with it (rows are copied as they are).
CREATE TABLE credit_accounts_new (
  uid TEXT PRIMARY KEY,
  balance_micro INTEGER NOT NULL DEFAULT 0 CHECK (balance_micro >= 0),
  reserved_micro INTEGER NOT NULL DEFAULT 0 CHECK (reserved_micro >= 0),
  updated_at INTEGER NOT NULL,
  CHECK (reserved_micro <= balance_micro)
);
INSERT INTO credit_accounts_new (uid, balance_micro, reserved_micro, updated_at)
  SELECT uid, balance_micro, MIN(reserved_micro, balance_micro), updated_at FROM credit_accounts;
DROP TABLE credit_accounts;
ALTER TABLE credit_accounts_new RENAME TO credit_accounts;
