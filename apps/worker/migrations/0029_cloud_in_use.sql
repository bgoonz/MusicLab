-- Which of an account's connections My files uses (cloud.ts, docs/plans/product/move-between-clouds.md#data-changes): the time
-- of the last "Use Dropbox" or "Use Google Drive" press for this one. Null for every row there is, and for good unless
-- someone moves: then the one connected longest is in use, as before. Nothing about the files is kept.
ALTER TABLE cloud_connections ADD COLUMN chosen_at INTEGER;
