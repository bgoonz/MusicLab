# Song Studio, first release (17 December)

Live from `18f088e3` (sandbox, Worker, app; rollback row of 17 Dec 01:34 UTC). Golden path 21/21 after the sandbox
and the app deploy. On the live site a 30-second strummed song read as C major, 96 BPM, C – G – Am – F, and the
score drew 16 bars. [Feature](../../features/tools/song-studio.md) · [plan and findings](../../archive/plans/songs-and-scores/song-studio.md)

**What went out.** The template `song-studio` (open or record a song; key, tempo, tuning, sections, chord loop per
section with Roman numerals; loop a section; melody and bass as a score; MusicXML, MIDI and chord-chart export),
its public page `/practice/song-chords-tempo-key-score` in five languages, `lab.theory.songMap` and
`lab.notation.songScore/toMusicXML/toMidiTracks` in the SDK, and the Worker route `POST /free/stems/ticket` with
migration 0021 (answers "not set up" until `STEMS_URL` and `STEMS_SECRET` exist).

**Measured on the song bench** (eight rendered songs with known answers, `npx tsx tests/bench/song/report.ts`):
tempo 8/8, key 8/8, beats 98.8%, bar lines 100%, chord root 98.7%, major/minor 98.2%, section boundaries 96.9%,
section names 85.6%. The score's notes: melody 22 to 76% right from a full mix and 71 to 91% from the instrument
alone; bass 14 to 74% and 28 to 85%. Drum hits from a drum stem: kick 92%, snare 96%, hat 90%; from a mix only the
hat holds. The older real-recording chord set is unchanged (97.2% major/minor).

**Changed for every tool that analyses audio.** The tempo estimate (prior centred on 120 BPM, a line through all
beats) and `media.transcribe`'s sandbox timeout (10 s to 180 s).

**Not built.** Stems: the service `services/stems/app.py` has never run and waits for Bryan
([E27](../../human-tasks.md#e27)); the app side (upload, keeping stems, mixer) is not written. Drum part in the score
(`apps/web/src/sandbox/drum-hits.ts` is not wired in). Import by link and from the iPhone share sheet. The share
picture shows only the opening card.

**Seen in passing.** `tests/e2e/templates.spec.ts:1041` (tab riff trainer editor) failed once in a batch of 123
and passed alone.

## Stems in the app (same day, live from `6acaccb2`)

Sandbox, Worker and app (rollback row of 17 Dec, "Song Studio stems"); golden path 21/21 after the sandbox and the
app deploy; the live Song Studio check passed again (C major, 96 BPM, 16-bar score). The Worker's public offer has
no `stems` yet, so nothing about stems shows to anyone: it appears when Bryan finishes
[E27](../../human-tasks.md#e27).

**What went out.** The media player's Instruments section (asks before the song leaves the device, keeps the four
parts on the device, a level for each), `lab.media.stems`, `separate()`, `setStems()`, `transcribe({ stem })`,
`analyze({ stem })`, a drum part in `lab.notation.songScore` (MusicXML and MIDI), Song Studio version 2 with its
Instruments card. [Feature](../../features/tools/song-studio.md#stems-live-17-december-2026)

**Tested how.** Unit tests for the zip, ticket, upload, mixing and the drum part; a browser test that puts stand-in
stems where the player keeps them, silences a part and gets a drum part in the score. The asking-and-uploading
step has no browser test (the local test app has no accounts and no Worker), and the service has never run.

**Measured.** Chords found without the drums are no better on the bench, so the chord chart stays on the whole
mix ([findings](../../archive/plans/songs-and-scores/song-studio.md#findings-stems-in-the-app-17-december-2026)).

**Not built, and why.** Import by link (the other site must allow the browser to fetch the file, so it would
often fail); the iPhone share sheet (native work, a new build); a better share picture.
