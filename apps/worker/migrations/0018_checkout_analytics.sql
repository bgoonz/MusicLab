-- Investigation 06 (credit funnel, 10 December 2026). Each checkout gets one random analytics order id,
-- made by the Worker when the checkout is created, so the browser can send one stable GA4 `purchase`
-- transaction id after the Worker confirms the order was paid. It is not a Stripe id and isn't linked to
-- the buyer in Analytics. `placement` is where the Buy button was (a fixed word), for reconciling
-- checkouts by placement without Analytics. Both are NULL on checkouts made before this migration.
ALTER TABLE stripe_checkouts ADD COLUMN analytics_id TEXT;
ALTER TABLE stripe_checkouts ADD COLUMN placement TEXT;
CREATE UNIQUE INDEX stripe_checkouts_analytics ON stripe_checkouts (analytics_id);
