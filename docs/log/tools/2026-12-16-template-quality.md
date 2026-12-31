# 16 December 2026: template quality, the SDK and eleven tools taken up a level

Claude Fable 5.2, then Claude Opus 5.5 for the merge and deploy; branch `claude/template-quality-improvements-35cb93`.
Bryan asked for the templates "exceptional", on a computer and a phone: issues, friction, performance (the SDK
too), rival and open-source research, UI and above all UX. Three Opus 5.5 helper sessions did per-tool work,
one at a time; their diffs were read here before merging. What was done, the rival research and what is left:
[plan](../../archive/plans/tools-and-templates/template-quality.md).

**What changed**

- **SDK** (every tool, and every tool the AI builds): sharps and flats spelled by key (`accidentals` on
  `lab.tuning` and `<lab-tuner>`, which also speaks the note to a screen reader); the count-in clicks like the
  tool (`lab.clock.countInClick`, `start({ click })`); `setRange(range, { countIn: 0 })` jumps with no stop and
  no second count-in; tap tempo from the second tap, ignoring one stray tap (`ui/tap-tempo.ts`); a MIDI
  sustain pedal holds notes and "all notes off" ends them (`createMidiNoteStream`, used by the app's
  `apps/web/src/sandbox/input.ts`); the clock and `<lab-tempo>` start at 70 BPM; 3:1 field borders, 12 px
  stat and tuner labels on phones, a forced-colours block. Pass 3 packages D1, D3 and the SDK half of F1.
- **Tools**: Standard Metronome v7, Timing Trainer v7, Polyrhythm Trainer v7, Tuner and Drone v8, Chord
  Play-Along v8, Chord-Change Minute v9, Groove Pads v6, Rhythm Reading v6, Play It as Written v8, Trade Fours
  v7, Loop a Passage v8 (each one's changes are in the plan's table).
- **70 BPM starts** (Bryan, 16 Dec, relayed by the default-tempo session): the seven templates this branch held
  now start at 70 or less, and `templates/default-tempo.test.ts`'s pending list is empty.

**Commits**: the branch's 20-odd commits from `c4cee971` to `5b3900bc`, merged as `49855030`; rollback row
`bfd14b52`.

**Deployed** `bfd14b52`: sandbox (18:40 UTC), Worker (version `e55b24c6`), app (18:44 UTC). Golden path after
the sandbox and after the app: 21/21 passed (chromium, webkit, firefox) both times; Play not checked: Loop a
Passage, online video in webkit. The app deploy also carried the admin change log's notes-only rule from the
handoff split (`988c9a2e`).

**Checks**: `npm run checks` (typecheck, lint, unit, Worker) passed on the merged tree. Full Playwright on the
merged branch: 910 passed, 8 failed; seven passed alone (the three in these tools three times each), and the
eighth was a test this merge had lost (Groove Pads' ten rows, restored in `5b3900bc`). Not run: `test:app`.

**Not checked**: real phones, real instruments (a B♭ or E♭ player for Play It as Written and Chord
Play-Along), Safari on a device, and how any of it sounds (tests are silent by rule).

**Found on the way**

- **WebKit e2e hangs when the Mac's display is asleep** (now in [gotchas/testing](../../gotchas/testing.md)).
- **Merging `main` in, `git checkout --theirs <file>` takes main's whole file**, not only the conflicted hunk:
  it silently dropped this branch's Groove Pads test change, caught by the full run.
- `git fetch` in the main checkout prints `fatal: bad object refs/heads/main 2`: a stray "main 2" ref,
  probably left by iCloud before the move to ~/Developer. Not touched; told the orchestrator.
- The app deploy printed "The live app still names bfd14b5, not bfd14b5" before its golden path, which then
  ran against `bfd14b5` and passed: the check likely compares a short and a long commit id. Not looked into.
- For other owners (also in status.md): 320 px overflow in Practice Randomizer, Theory Calculator, Tab Riff
  and Looper; Staff Paper and Staff Writer log a ResizeObserver error in WebKit; on a desktop the tool starts
  320 to 500 px down its page. SDK ideas: expose `lab.tuning.transposition`, have `lab.media` and `lab.video`
  setters retry a refused request as `lab.save` does (Loop a Passage retries itself).
