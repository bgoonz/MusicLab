# Song Studio 3 (18 December 2026)

Bryan asked for Song Studio to show one thing at a time and for a benchmark: "take a full score with all
instruments including drums and convert that to audio, then feed it into song lab and see if it can reproduce the
score". Later: "Isn't 55% not good enough?" Two sessions did the work: the first (Claude Fable) built it and ran
out of usage (handoff `docs/resume/song-studio-3.md`, search term SONG-STUDIO-3-HANDOFF); the second (Claude
Opus 5.5) finished it, had a Fable 5.2 subagent review the whole branch, fixed what it found and shipped it.
[Plan and findings](../../archive/plans/songs-and-scores/song-studio-3.md) · [feature](../../features/tools/song-studio.md)

**What went out.** Song Studio version 4: one card, one view at a time (Chords, Lead sheet, Full score,
Instruments), its own Play and waveform, Fix timing and Save as panels that open on a press, the rest in
Settings; the app's player tucked away (`compact`, add-only in the protocol). The drums set the bars
(`rhythm.ts`), a lone instrument's notes start and end with its sound (`fitToSound`), drum hits are written on
their nearest sixteenth, and a hi-hat counts by how far its band climbs (`struck` in `drum-hits.ts`).

**The benchmark.** Four CC0 band scores with drums, played with the app's instruments, heard and written by the
app's own code, graded against the score (`tests/bench/roundtrip/band.ts`). Separated: 32 % before the drums set
the bars, 55 % after, **66 %** now (tune 38, bass 77, drums 84). Unseparated: 18 % as opened, 32 % after Fix
timing. The parts are perfect ones, so 66 % is a ceiling until a real separation is measured
([E30](../../human-tasks.md#e30)). Not good enough yet: the tune is the weak line.

**Held out.** The thresholds were set on the four band scores; `tests/bench/song/drums-check.ts` checks them on
the song bench's seven drum stems: kick 92, snare 96, hat 96 F (hat 90 before), bars right on seven of seven.

**The review** (Fable 5.2, read-only, whole branch) found no blocker. Fixed: a loop's Loop choice fell to "Off"
after a timing fix while the song still looped (browser test added, fails without the fix); the arrows seeked
instead of scrolling a wide page; a fitted note could outlast the model's; a separated song with no drum part
now counts its drums as 0; the held-out drum numbers are now printed by a script in the repo. The whole-bar
grading allowance (±2 bars, every line alike) was kept and documented: it changes no headline number.

**Also.** The bench decoded a whole band's tune and bass with the sound's attacks and the app doesn't: it now
decodes as the app does (17/31 became 18/32, so the app needed no change). Song Studio's human tasks were
renumbered E29 → E30 and C25 → C26 (both ids were taken on main). Its new description and instructions are in
five languages, with the i18n session's OK. `lab.view` joined the generator test's left-to-the-reference list.

**Tests.** Checks; the full browser suite (1,108 passed, 7 skipped; two failures under load passed alone);
Song Studio, media and usability browser tests again after the last merge (84 passed).

**Shipped.** Merged into main at `7ef49506`, rollback row `e177b24c`, sandbox, Worker and app live from
`e177b24c` (one release); golden path 21/21 in Chromium, WebKit and Firefox. Live check, headless and silent:
the strummed test song reads C major, 96 BPM, C – G – Am – F, 16 bars, the app's player tucked away, the full
score drawn. On main, `npm run checks` failed one docs test that is not this work (a log file named with dots,
since renamed `2026-12-18-ios-1-0-2-submitted.md`); the orchestrator was told.

**Not done.** "Another song", then the same file before it was played, leaves the start card up ("Back to the
song" still works). `lab.export` could retry a refused save in the SDK itself. Next accuracy work: the tune from
the "other" part, Overture's bass, the unseparated beat (Beat This! is Bryan's call, E30). Safari playback needs a
real iPhone ([C26](../../human-tasks.md#c26)).
