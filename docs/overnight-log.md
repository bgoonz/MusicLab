# Overnight build log (branch `overnight-build`)

Started Nov 30, 2026 from `rewrite` at `fe9f424` ("Turn on the Formspree contact and feedback
forms"). `rewrite` and `main` were not touched; `rewrite` is the rollback point.

## How each step was checked

Every commit on this branch passed `npm run typecheck`, `npm test` (Vitest) and
`npm run test:e2e` (Playwright, Chromium) before it was pushed. Two browser tests fail on
`rewrite` itself in this environment and are not counted as regressions:

- `public.spec.ts` "signed out, you can still pick a rating out of 10…" expects the Firebase web
  config (`apps/web/.env.local`), which isn't in the repository, so the app runs local-only and a
  guest can post.
- `models.spec.ts` "the model comparison shows a run's results…" needs the local API server on
  port 8787, which the Playwright config doesn't start.

## Steps

### 1. Sandbox: links and refresh tags can't leave a tool; publish checks

- `apps/sandbox/src/run.ts`: a capture listener installed before tool code runs cancels clicks on
  links to other documents (user or scripted clicks, also after a tool patches
  `Event.prototype.preventDefault` or `Element.prototype.closest`), with a console warning.
  Same-page `#` links still work. `<meta http-equiv>` and `<base>` are stripped from tool HTML.
- Tried first and dropped: cancelling every navigation with the Navigation API's `navigate`
  event. Browsers switch that API's events off in opaque-origin documents, so it never fires in
  the sandbox. Script navigation (`location.href = …`) still can't be cancelled from inside; the
  host's second-load watchdog stops it, after the request is sent. Documented in
  `docs/sandbox-security.md`.
- New lint rule `navigation`: code that sets the page's address, refresh tags and `<base>`. The AI
  generation loop gets told to remove them, like the other lint rules.
- `packages/protocol/src/publish-check.ts`: `checkPublishable` runs the lint rules plus a
  `credentials` rule (password, email, phone, one-time code or payment fields). Publishing from a
  tool page or a library card refuses a tool that fails, and says why.
- `firestore.rules`: `validPublished` repeats the credentials and navigation checks, so a direct
  Firestore write can't skip them. New `npm run test:rules` runs `tests/rules/` against the
  Firestore emulator (needs Java). **Not deployed**: rules go live only with
  `npx firebase deploy --only firestore:rules`.

### 2. SDK: seeded random and performance matching (phase 13)

- `lab.random.seeded(seed)`: same methods as `lab.random`, same sequence for the same seed
  (mulberry32 on a hashed string or number). `lab.random.makeSeed()` makes a short readable seed.
- `lab.score.performance(expected, played, { window, onTime, latency })`: every expected event
  as on time, early, late or missed, extras, a per-bar summary, and rushing/dragging, spread and
  accuracy. Built on `lab.score.timing`'s matching.
- Both documented in `packages/sdk/REFERENCE.md`, which the AI reads when it builds tools.
  Unit tests in `packages/sdk/src/random.test.ts` and `input/performance.test.ts`; a browser test
  in `tests/e2e/sdk.spec.ts` runs both inside the real sandbox.
- Test fix: `settings.spec.ts` read `lab.clock.bpm` before the tool had loaded and failed about
  half the time; it now waits for `lab`.

### 3. SDK: loops over bars, tempo ramps and practice speed (phase 13)

- `lab.clock.loop({ from, to, repeats, then, ramp })` loops a range of bars. Set before
  `start()`, the music starts at `from` after the count-in (bar numbers stay the piece's own).
  `repeats` passes then stop, or `then: "continue"` to play on; `ramp` steps the tempo each pass
  up or down to a target. `lab.clock.looping` and a `"loop"` event report the pass.
- `lab.clock.speed` (0.25–2) is a practice-speed multiplier on every written tempo, ramps
  included; `lab.clock.bpm` stays the written tempo and `effectiveBpm` is what's heard.
- Tone.js skips the first beat of a loop after it wraps; `every()`/`onBeat()` now fire that beat
  themselves (de-duplicated). The pure parts (`packages/sdk/src/loop.ts`, bar numbering from a
  loop's first bar in `position.ts`) have unit tests; `tests/e2e/sdk.spec.ts` runs the real
  audio clock in Chromium: count-in, three ramped passes and a stop; play-on and restart; speed.

### 4. Chord Play-Along: loop the hard part and ramp to performance tempo

- New "Loop the hard part" card: pick a range of chords (by number), and optionally "Speed up
  each pass" from a start tempo to a target by a step. Built on `lab.clock.loop` with a ramp, so
  the count-in leads straight into the loop and each pass is a little faster.
- Shows "Looping G to Am · 180 of 200 BPM" before playing and "Pass 3 · 200 of 200 BPM" while
  playing; the "next chord" hint wraps to the loop's first chord, and a crash marks each pass.
- "Practice speed" slider (50–100%) uses `lab.clock.speed`. The session result now counts the
  tempo heard (so 50% speed counts as half) and the number of loop passes.
- Turning the ramp off returns to the tempo it was working up to. Seven new manifest settings
  (loop, loopFrom, loopTo, ramp, rampStart, rampTarget, rampStep) so a routine can preset a
  loop drill; the starter warm-up lists them with their defaults.
- Browser test: loops chords 2–3 of C G Am F at 180→200 BPM by 10, checks the passes, the
  tempos, practice speed and turning both off. Caught and fixed a CSS bug where the hidden loop
  options still showed (`display: grid` beat `hidden`).

### 5. Workshop: new tool builds keep going across pages, with a History (planned Workshop feature)

- New `BuildsProvider` (`apps/web/src/app/builds.tsx`) sits above the routes and runs every new
  tool build. Leaving `/new` no longer drops a build: it finishes, is saved once through the
  active repository (device or account), and a notice on whatever page you're on links to it
  ("Your new tool Tap Trainer is ready. Open it"). Failures elsewhere get a notice too.
- If you're still on the page that started it (or come back to `/new` while it runs), the
  Workshop follows it as before: progress in the prompt bar, then the tool opens in the editor
  and the automatic error-fix pass still runs. Lesson plan linking moved into the provider.
- **History** on `/new`: one entry per build, newest first, with title or prompt, time and
  Building / Built / Failed / Canceled. Built: Open, Use prompt again. Failed or canceled:
  Restore (puts the prompt and lesson notes back without building). Remove deletes the entry,
  never the tool. Entries are kept per owner in IndexedDB on this device (newest 50); a build
  that was running when the page was closed or reloaded shows as Canceled.
- Not done from the plan's list: a separate "Draft" status for prompts typed but never built.
- Tests: `tests/e2e/builds.spec.ts` (leave during a build across three pages, notice opens it,
  saved exactly once, history survives reload, reuse and open; come back to /new mid-build;
  failure notice, reload-interrupted build, restore without a request, remove) and
  `apps/web/src/services/builds.test.ts`. The existing generate and lesson tests pass unchanged.

### 6. Share a configured drill (phase 14)

- Every built-in tool with settings now has **Share a drill** on its public page
  (`/practice/:slug`) and its template page: choose the settings with the same form routines
  use, then copy a link such as
  `/practice/chord-progression-play-along?_preset&progression=Dm7+G7+Cmaj7&bpm=120&loop=1`.
  Only values that differ from the defaults go in the link.
- Opening the link runs the tool with those settings instead of the ones last used, with a
  banner ("Opened with shared settings: Chord progression: Dm7 G7 Cmaj7 · Tempo: 120 BPM …")
  and "Use my own settings" to go back. No account needed; nothing is stored server-side.
- Values from a link are checked exactly like routine presets (clamped numbers, known options
  only, text length limits). `encodeSharedSettings` / `decodeSharedSettings` /
  `describeSettings` live in `packages/protocol/src/settings.ts` with unit tests;
  `tests/e2e/shared-drill.spec.ts` covers making, opening and leaving a shared drill and a
  link with out-of-range values.
- Your own (private) tools don't get a share button, since their pages only open for you.

### 7. Backing parts and a mixer (phase 13)

- New `lab.parts` in the SDK: any sound can name its part (`{ part: "bass" }`), and each part
  has volume, mute and solo. `lab.parts.set(name, change, { at: "bar" })` makes the change land
  on the next downbeat while the clock plays, so muting the drums doesn't cut a bar in half.
  The logic (`packages/sdk/src/parts.ts`) has no audio nodes and is unit-tested.
- New `<lab-mixer parts="chords bass drums click" at="bar">` component: a row per part with
  M/S buttons and a volume fader. Documented in `packages/sdk/REFERENCE.md`.
- Chord Play-Along now uses it: its drum volume slider and bass/click checkboxes became one
  mixer for chords, bass, drums and click, saved with the tool's other settings. Saves from
  before this change carry over (drum volume, bass off, click on).
- Tests: `parts.test.ts` (6), a template test (mute, solo, volume, kept after reload) and an
  SDK test that a change "at bar" takes effect exactly on the next downbeat.

### 8. Take it through the keys (phase 13)

- Chord Play-Along has a new **Through the keys** choice: stay in one key, around the circle of
  4ths, up a half step, up a whole step, or a new key each time, and **Times through each key**
  (1–8). The band moves to the next key at the top of each pass through the progression, or
  through the loop when looping the hard part. The chord strip, the big chord and the "Next:"
  hint show the new key's chords (the hint names the next key's first chord before it arrives),
  and a "Key:" label shows where you are. Moved chords are spelled the way the new key is
  written (Bb, Eb7/G in flat keys; F#, C# in sharp keys), and slash chords move their bass too.
  Both settings are routine/share presets; the recap counts the keys played.
- Fixed an SDK bug found on the way: `lab.theory.noteName(61)` returned "Db4", not "C#4" as
  documented, and `{ flats: true }` gave sharps (Tonal's `fromMidi` already spells with flats).
  This also affected Note Reader's sharp/flat mix and Pitch Match's labels, which now show the
  sharps they meant to. New `packages/sdk/src/theory.test.ts`.
- Test: "the chord play-along takes the progression through the keys" (fourths with the hint and
  strip, half step from A minor to Bb minor with a slash chord, whole step every 2 passes).

### 9. The band drops out (phase 13)

- Groove Pads has a new **The band drops out** card: the groove plays for 1–8 bars, goes
  silent for 1–8 bars while the pads dim and a countdown says "Keep the beat… 1 bar to go",
  then comes back in. Tap the big **Tap the beat** button (or Space or any letter key) through
  the silence; when the band returns it says how many beats you kept and whether you were
  rushing or dragging ("Back in: 4 of 4 beats, 25 ms behind (dragging)"), using
  `lab.score.performance`. The recap counts dropouts and the share of silent beats kept.
- New presettable settings `dropout`, `playBars`, `silentBars`, so a routine or a shared drill
  link can open it ready to go.
- Test: the silent bar plays no drums and dims, taps on the heard beats score 4 of 4, and the
  settings survive a reload.

### 10. Hear your timing (phase 13)

- After each Rhythm Reading run a **Your timing** card appears: the four tapping bars drawn one
  per row, with the rhythm's notes as dots and every tap as a line (green within 30 ms, amber
  early or late, red where there was no note). **Hear your timing** replays the run, the rhythm
  on a rim click and your taps as a clap over a quiet click, at full or half speed, with a
  playhead moving across the bars. A new rhythm or level clears it.
- Test: a run tapped on every beat draws the notes and taps, and the replay plays exactly one
  rim per note and one clap per tap.
- One unrelated flake seen once under full load (the Scale & Mode ear trainer test timing out);
  it passed on its own four times and on the next full run.

### 11. One-take sight-reading (phase 13)

- Rhythm Reading has a **One take** mode beside the usual "hear it, then play it". Start one
  take shows a fresh four-bar passage, counts down the scan time ("Scan the passage… 8"), gives
  one bar of count-in, then four different bars with no listening bar; the beat keeps going
  through mistakes ("Bar 2 of 4: keep going"). Scoring, the summary and Hear your timing work
  the same way.
- Every passage has a short **passage code**. Type a code to get exactly that passage (with
  seeded random, per level), so a teacher can assign one and a student can retry it; leave it
  empty for a new passage each time. Mode, scan seconds and code are presettable settings, so
  a shared drill link can carry a specific passage. The recap adds one takes and the share of
  their notes hit.
- Test: the same code gives the same four bars, another code gives others, scan then four
  bars then the summary, and the settings survive a reload.
- Steadied a builds test that could release a build before the page had left the Workshop
  under heavy load (it now waits for the new page to be current).

### 12. New built-in tool: Trade Fours (phase 13)

- `templates/trade-fours.html` (Rhythm): trade phrases with a virtual bandmate over a light
  kick/snare/hi-hat groove. The bandmate plays a rhythm on the woodblock for 1, 2 or 4 bars,
  then it's your turn for the same length, then a new phrase, until you stop. **Echo** scores
  your taps against its phrase ("7 of 8 notes, 20 ms behind (dragging)"); **Answer** lets you
  play your own rhythm and scores how much of it lands on the sixteenth grid. Optional notation
  of the bandmate's phrase, three levels, tap by pad, space or any letter key. Presettable
  tempo, bars, level, mode and notation; reports turns, notes and average timing.
- Added its public page (`/practice/trade-fours-rhythm-call-and-response`) to `seo.ts`, which
  the SEO test requires for every built-in tool, and a line in `templates/README.md`.
- Test: one-bar turns at 150 BPM, an exact echo scores every note, then Answer mode is judged
  against the grid. One run of the full suite had an unrelated load flake in the microphone
  pitch test (a timing bound); it passed alone three times and on the next full run.

### 13. Instrument voicings in the SDK, and a Chord Voicing Lab (phase 13)

- `packages/sdk/src/voicings.ts`, exposed as `lab.theory.voicing(symbol, { style, inversion,
  octave })` and `lab.theory.voiceLead(symbols, { style, start, low, high })`. Styles are close,
  drop 2, shells (root, 3rd, 7th) and spread; slash chords put their bass underneath.
  `voiceLead` gives each chord the in-range voicing that moves least from the one before, with a
  light pull back to the starting register so long progressions don't drift. 8 unit tests
  (ii–V–I gives A3 C4 D4 F4 → G3 B3 D4 F4 → G3 B3 C4 E4). Documented in `REFERENCE.md`.
- `templates/chord-voicing-lab.html` (Theory): type a progression or pick a preset, choose a
  style, and see each chord on a C2–C6 keyboard, green for notes held from the last chord and
  blue for the ones that move, with how many semitones the voices travel. Click a chord to hear
  it or loop the changes on the clock, one chord a bar. Its public page and README line added.
- Fixed a unit test I had broken in step 9: the starter routine's Rhythm Reading drill now
  gives the new one-take settings. The check script's summary showed passing counts, so I
  missed it then; it's caught now and every unit test passes (181).

### 14. An interactive score: playhead and note marks (phase 13)

- `<lab-staff>` now reads abcjs's timing for what it draws. After `await staff.ready`,
  `staff.events` lists every note, chord and rest with its bar and where it falls in the bar;
  `mark(indexes, "good" | "bad" | "active" | "hint")`, `markBar` and `clear` color notes; and
  `playhead(bars)` draws a line at any position. With the `follow` attribute the playhead runs
  with the clock, using the new `lab.clock.barsHeard()` (position in bars at what the listener
  hears, so it lines up with the sound, not the scheduler). Documented in `REFERENCE.md`.
- Rhythm Reading uses it: the playhead follows the beat across the score in both modes, and
  after a run each written note turns green if every tap on it landed and red if one was missed.
- Tests: the one-take test checks the playhead appears, moves and hides at the end, and that
  untapped notes are all marked missed; the replay test checks every written note is colored.
  I also checked a screenshot of the playhead and marks lined up with the notes.

### 15. Reusable patterns: grooves, comping and bass lines (phase 13)

- `packages/sdk/src/patterns.ts`, exposed as `lab.patterns`: patterns are hits on a step grid
  within one bar. A shared library (`drums.rock/pop/ballad/swing/bossa/funk/halftime/light`,
  `comping.sustain/pulse/charleston/push`, `bass.root/root-fifth/octaves`), `grid()` to write
  your own from rows like `{ kick: "X...x...", snare: "..X...X." }`, helpers to filter, scale
  and read a pattern, and `play(pattern, { part, chord, when, … })`, which runs it on the clock
  so swing, practice speed and the mixer apply. Bass lines take each bar's chord. Documented in
  `REFERENCE.md` with a call-and-response example.
- Chord Play-Along's grooves and Trade Fours' groove now come from the library (same sounds and
  velocities as before), so the templates show the AI the shared code.
- Tests: 5 unit tests (grid letters and errors, read-only patterns, every library drum exists
  in the kit, bass notes from chords and slash chords) and a browser test that a pattern plays
  only in the bars asked, with the right velocities and bass notes. The full run had the
  microphone test's known load flake; it passed when run alone.

### 16. Guitar shapes, and guitar in the Chord Voicing Lab (phase 13)

- `lab.theory.guitarShapes(symbol, { tuning, maxFret, span, inversions })` finds playable shapes
  for any chord and tuning: root in the bass, the 3rd and 7th present, within one hand span, at
  most four fingers (a barre counts as one), lowest position first with open-position shapes as
  position 0. The familiar ones come first (open C, G, Am, Cmaj7, the F barre).
  `lab.theory.guitarLead(symbols)` picks a shape per chord that keeps the hand close and favours
  fuller shapes; C Am F G comes out as the textbook open shapes and the F barre.
- Chord Voicing Lab has an Instrument choice: on guitar the chips show frets ("x 3 2 0 1 0"),
  a fretboard marks held notes green and moved notes blue string by string, chords strum low to
  high, and the sound switches to a guitar. Its public page now covers guitar too.
- Tests: 4 more unit tests (known shapes, playability rules across chords, drop D tuning, voice
  leading) and the browser test now checks the guitar view. Screenshot checked.

### 17. Roman numerals in the SDK, and a Roman Numeral Decoder (phase 14)

- `lab.theory.romanToChord(numeral, key)`, `chordToRoman(symbol, key)` and
  `diatonicNumerals(key, { sevenths })` in `packages/sdk/src/roman.ts`: case for major or minor,
  `°`, `ø7`, `+`, sus and added-note chords, `b`/`#` degrees and secondary chords like `V7/V`.
  In minor keys the plain numerals follow natural minor except `vii°`, which sits on the raised
  leading tone, as it is usually taught. Documented in `REFERENCE.md`.
- New built-in tool, Roman Numeral Decoder (Theory, from phase 14's musictheory.net-style
  starters): type numerals in a key and hear each chord or the whole line; or a quiz from chord
  to numeral or numeral to chord, with triads, sevenths or chromatic chords (♭VII, ♭VI, iv,
  secondary dominants), a random key option, hearing the I chord before the question's chord,
  and missed numerals coming back through review. It has a public practice page and a README row.
- Tests: 5 unit tests (major and minor keys, qualities, secondaries, round trips, errors) and a
  browser test of decoding, the error line and both quiz directions. Full run: 197 unit tests
  pass; 111 browser tests pass with the 2 failures that were already on `rewrite`.

## Deploy status: not deployed

Nothing on this branch was deployed. This session has no Firebase or Cloudflare credentials
(no `firebase login`, no `wrangler login`, the gcloud token here can't reach
`practice-lab-dev-9d0aa3`, and the repo has no deploy CI), and getting them would mean signing
in to Bryan's accounts, which wasn't done.

A Firebase preview channel on its own wouldn't show this work. The tools run in the sandbox on
`practice-lab-sandbox.pages.dev`, which serves the SDK (all the new `lab.*` features live there)
and only lets the two live app origins in `deploy.json` embed it (`frame-ancestors`). A preview
channel's URL isn't on that list, and the live sandbox still has `rewrite`'s SDK.

### To try it

- Locally, no accounts needed: `git checkout overnight-build && npm ci && npm run dev`.
- Live, from a machine signed in to both (`npx firebase login`, `npx wrangler login`):
  1. `git checkout overnight-build && npm ci`
  2. `npm run deploy:sandbox` first (the new SDK is a superset, so the current app keeps working
     with it), then `npm run deploy:app`.
  3. Optional: `npx firebase deploy --only firestore:rules --project practice-lab-dev-9d0aa3` for
     the publish checks in step 1 of this log. The app works without it; the rules just aren't
     enforced server-side until then.

### To roll back

- `git checkout rewrite && npm ci && npm run deploy:app && npm run deploy:sandbox`
  (app first, so the old app never runs against a missing feature).
- Or in the consoles: Firebase Hosting's release history has a one-click rollback, and
  Cloudflare Pages lets you roll back to the previous production deployment.
- If the rules were deployed, `git checkout rewrite` and run the same `firestore:rules` deploy.
- The branch itself can stay; `rewrite` and `main` were never changed.
