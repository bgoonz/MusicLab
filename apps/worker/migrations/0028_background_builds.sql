-- Builds that outlive their page (docs/plans/builds-outlive-the-page.md, 31 December 2026).
-- `keep`: how the app saves this build (JSON: mode, label, basedOn, review, madeWith), so any device the
-- person signs in on can. Only a build run by its own Durable Object has it; such a result waits 30 days.
ALTER TABLE run_results ADD COLUMN keep TEXT;
-- When an app said it has the result (saved the tool, or told the person why it failed).
ALTER TABLE run_results ADD COLUMN seen_at INTEGER;
