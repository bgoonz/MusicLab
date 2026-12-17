-- Song Studio stems (docs/plans/song-studio.md): one row per ticket to the separation service, so each
-- account has a daily limit and the service a monthly one. Nothing about the song is stored. Rows older
-- than the monthly window are deleted when a ticket is taken.
CREATE TABLE stems_tickets (
  uid TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX stems_tickets_uid ON stems_tickets (uid, created_at);
CREATE INDEX stems_tickets_time ON stems_tickets (created_at);
