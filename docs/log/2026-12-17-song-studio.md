# Song Studio, first release (17 December)

Live from `18f088e3` (sandbox, Worker, app; rollback row of 17 Dec 01:34 UTC). Golden path 21/21 after the sandbox
and the app deploy. On the live site a 30-second strummed song read as C major, 96 BPM, C – G – Am – F, and the
score drew 16 bars. [Feature](../features/song-studio.md) · [plan and findings](../plans/song-studio.md)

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
([E27](../human-tasks.md#e27)); the app side (upload, keeping stems, mixer) is not written. Drum part in the score
(`apps/web/src/sandbox/drum-hits.ts` is not wired in). Import by link and from the iPhone share sheet. The share
picture shows only the opening card.

**Seen in passing.** `tests/e2e/templates.spec.ts:1041` (tab riff trainer editor) failed once in a batch of 123
and passed alone.
