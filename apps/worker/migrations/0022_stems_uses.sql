-- Song Studio stems behind credits (docs/plans/song-studio.md, Bryan 17 December 2026): one row per ticket
-- to the separation service. `kind` is who pays: 'visitor' (a free song signed out), 'free' (one of an
-- account's free songs) or 'paid' (credit held as `stems:<id>` in credit_holds). `outcome` is what the
-- service reported: NULL until then, 'ok' or 'failed'. A visitor's browser id and network are keyed
-- hashes, never the address itself. Nothing about the song is stored. Replaces stems_tickets (0021),
-- which is no longer written.
CREATE TABLE stems_uses (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('visitor', 'free', 'paid')),
  uid TEXT,
  device TEXT,
  network TEXT,
  created_at INTEGER NOT NULL,
  outcome TEXT CHECK (outcome IN ('ok', 'failed'))
);
CREATE INDEX stems_uses_uid ON stems_uses (uid, created_at);
CREATE INDEX stems_uses_device ON stems_uses (device);
CREATE INDEX stems_uses_network ON stems_uses (network, created_at);
CREATE INDEX stems_uses_kind ON stems_uses (kind, created_at);
