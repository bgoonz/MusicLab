-- 8 December 2026: paid requests failed upstream (OpenRouter's account was out of credit) and D1
-- only showed a failed hold. Keep a short reason for a hold that failed: the HTTP status, OpenRouter's
-- error code and message (never the prompt). Null for holds that succeeded or settled before this.
ALTER TABLE credit_holds ADD COLUMN failure_reason TEXT;
