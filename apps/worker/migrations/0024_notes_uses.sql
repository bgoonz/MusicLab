-- Song Studio notes (MuScriptor on Modal, services/transcription/app.py; Bryan 20 December 2026): free for everyone,
-- signed in or not, up to a monthly budget. One row per ticket to the transcription service. `uid` for an account,
-- else `device` and `network`, keyed hashes (never the address itself). `outcome` is what the service reported:
-- NULL until then, 'ok' or 'failed'. Nothing about the song is stored.
CREATE TABLE notes_uses (
  id TEXT PRIMARY KEY,
  uid TEXT,
  device TEXT,
  network TEXT,
  created_at INTEGER NOT NULL,
  outcome TEXT CHECK (outcome IN ('ok', 'failed'))
);
CREATE INDEX notes_uses_created ON notes_uses (created_at);
CREATE INDEX notes_uses_uid ON notes_uses (uid, created_at);
CREATE INDEX notes_uses_device ON notes_uses (device, created_at);
CREATE INDEX notes_uses_network ON notes_uses (network, created_at);
