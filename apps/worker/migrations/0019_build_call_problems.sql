-- Why a build call's answer needed a correction, and what kind of errors sent a tool back for a fix
-- (docs/plans/ai-build-cost-and-speed.md, steps 2 and 5): comma-separated labels such as
-- "unknown-sdk-name,lint" or "sdk-not-a-function", never the problems' or errors' text.
ALTER TABLE build_calls ADD COLUMN problems TEXT;
ALTER TABLE build_calls ADD COLUMN error_kinds TEXT;
