-- Security audit, 1 December 2026: keep what each paid request really cost upstream, including
-- requests that failed or were cancelled and so charged the customer nothing.
ALTER TABLE credit_holds ADD COLUMN upstream_micro INTEGER;
