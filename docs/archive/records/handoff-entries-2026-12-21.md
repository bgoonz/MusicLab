# Handoff entries, 20 and 21 December 2026

The full entries as [HANDOFF.md](../../../HANDOFF.md) held them until 29 December 2026, when each became one line there.
Nothing here is kept up to date.

### 21 December 2026 — Instrument sounds: 16 new free sounds (Claude Opus, side session)
### 21 December 2026 — Instrument sounds: every sound each instrument has had, chosen under Settings (Claude Opus, side session)

Branch `claude/alt-sounds-in-settings` (with `claude/alt-sound-sets` merged in for
`scripts/render-alt-samples.ts`). Parts sandbox and app (the manifest, sets and LICENSE.md are the
sandbox's; /about is the app's).

- **New choices** under Settings › Instrument sounds, files in `sounds/ms-basic/sets/<instrument>/<set>/`
  (358 MP3s, 14 MB; `sets/` is now 27 MB): electric piano Rhodes (jRhodes3d, CC BY 4.0) and Wurlitzer EP200
  (Greg Sullivan, CC BY 3.0); alto Weresax, baritone Bear Sax, tenor VCSL, soprano VCSL saxello; clean guitar
  FSBS jazz, Emilyguitar, Shinyguitar; organ FreePats drawbar, percussive, rock and VCSL pipe organ; VCSL
  vibraphone and marimba; ganjo banjo (all CC0). The Kay 5-string banjo is GPL and left out.
- **Defaults unchanged:** the guitar stays "Recorded, soft takes"; the nine instruments that had only MS
  Basic keep it, now named (`set: "ms-basic"`, "MuseScore Basic") so Settings lists them. Only the choir is
  still unlisted. Manifest 58 → 99 KB (6 → 9 KB gzipped); no set downloads unless chosen, `sets/` stays out
  of the offline copy.
- **Pitch:** `retune-samples --dry --only` on every new file: one note to change, the percussive organ's
  E3 (a lower line left after the render's one comb), retuned; then nothing.
- **Credits:** LICENSE.md ("More sounds to choose") and /about, with the exact CC BY lines for jRhodes3d and
  the Wurlitzer. Tests: `recorded.test.ts` (sets, files, labels), `instrument-sound-choices.test.ts`, a new
  Settings spec in `instrument-sounds.spec.ts` (the Rhodes and Wurlitzer in the list).

Not heard by a person yet. **Next step:** Bryan listens to the new choices under Settings (▶ beside each).

### 21 December 2026 — Clean electric guitar: the recorded guitar is back (Claude Opus, orchestrator)
### 21 December 2026 — Song Studio: separating is free with daily limits, no credits (Claude Opus, side session)

Bryan (voice call, 21 Dec): no Song Studio feature is paywalled any more. Same branch as the Stems solo change
below, its own commit; parts worker and app.

- **Worker** (`apps/worker/src/stems.ts`, `app.ts`, `config.ts`): a use is one song separated (a ticket, the step
  that costs Modal time); notes written on the device don't count. Per UTC day: signed out 2 per browser id and 2
  per network (IPv4 or IPv6 /56), so clearing localStorage on the same network doesn't start over; signed in 10 per
  account; everyone together 50 (failed songs too), refused with "Free separations are used up for today. Try
  again tomorrow." Each check is one `INSERT … SELECT … WHERE` so two requests can't both pass. A failure reported
  by the service gives the person's try back; an unreported ticket after 10 minutes. Nothing is charged: an old
  app's `expect: "credits"` is ignored, and a song paid for before the change gets its held credit back on its
  report. Settings `STEMS_VISITOR_PER_DAY`, `STEMS_ACCOUNT_PER_DAY`, `STEMS_ALL_DAILY` (new names, so an old
  `STEMS_*` value can't change meaning). No D1 migration, no Firestore change. `/free/offer` stems is now
  `{ perDay: 10, visitorPerDay: 2 }`.
- **App:** the player says "N of M free separations left today (without an account)"; the credit price, "Separate
  for 5 cents" and Buy credits are gone (`MediaPanel.tsx`, `stems.ts`, translations in five languages).
- **Docs:** feature doc's limits table, the plan's old rule marked replaced, spend.md, human-tasks A33.
- Tests: worker "Song Studio stems: free a day at a time, no credits" (14: the 2 and 10 a day, clearing the id,
  midnight UTC, the 50 for everyone, failures, old paid holds given back, the public offer), `stems.test.ts`, the
  Song Studio e2e mocks.

**Next step:** after it is live, separate a song signed out on the live site and read the count.

### 21 December 2026 — Song Studio: solo any combination of stems (Claude Opus, side session)

Bryan (voice call, 21 Dec) wanted drums and bass together with everything else silent. Solo was exclusive
(one `alone` string). Branch `claude/distracted-brattain-3702d0`, app only.

- **Solo adds up, as on a mixer** (`templates/song-studio.html`): `soloed` is a set; Solo adds a track,
  pressed again takes it out; with none soloed everything not muted plays. Solo on a muted track unmutes it;
  Mute on a soloed track ends its solo. The status line says "Playing only the drums and the bass."; one
  soloed is still "Playing the bass alone." (its own file, no mixing). `chosenLevels` keeps "other" at full
  when guitar/piano/rest are shown and turns each piece on or off. No new buttons (no Drums + Bass preset),
  so the height is unchanged.
- **Mid-song changes** (`MediaPanel.tsx`, `fadeVolume` in `stems.ts`): a new mix still swaps the player's
  file at the same place, but the element's volume now dips out over 30 ms first and back in over 40 ms
  after, so no click and no restart. A newer fade cancels an older one; the volume before the dip is kept
  in `mixVolume`. An iPhone ignores element volume, so there it is the plain swap as before (a short gap).
  Truly gapless changes would need the stems played in Web Audio with a gain each, not built.
- Tests: `song-studio.spec.ts` solos bass then drums while playing (both pressed, vocals and other silent,
  a mix file, playback carries on from where it was at full volume), un-solos one at a time. Unit tests
  for `fadeVolume`.

**Next step:** Bryan tries drums + bass on the live site.

### 21 December 2026 — iOS 1.0.2 (42) in TestFlight: Score Player phone fixes (Claude Opus, side session)

Uploaded 19:40 UTC from `12d698d4` (bundle and archive), live markers past the Score Player fix `f4726369`:
no stray lines with one stave, the playing notes coloured, the highlight on every note; plus everything live
up to 21 Dec. Not submitted for App Review (1.0.2 (38) is in review). [Log](../../log/releases/2026-12-21-ios-build-42.md).

Bryan checked Score Player on 42 on his phone: "All three pass". Nothing left.

### 21 December 2026 — Chord Play-Along: Next chord, extension buttons, Random progressions (Claude Opus)

Bryan heard the recorded Black And Green guitar and MS Basic side by side (a scratch page, not in the repo)
and chose the recording: "the originals actually sound way better". Branch `claude/guitar-recorded-back`
reverts `3aef53d2` (manifest, credits in LICENSE.md and About, band-sound.md, the render script, sustain
shaping, the layered-instruments test); the archive copy in `docs/archive/sounds/` goes, since the files are
live again. Tuning dry run: 0 of 16 to change. The thin guitar he disliked was most likely Song Studio's
score playback, which plays a guitar part on the Clean electric guitar sound (`packages/sdk/src/sheet-sounds.ts`
`instrumentFor`), then MS Basic; nothing there sends a guitar to another instrument.

Merged with the band sound (VSCO orchestra, `f69e2fcb`): both kept in the manifest, credits and tests.

**Next step:** `claude/sound-choices` (Settings › Instrument sounds, default guitar = these recordings' soft
takes) lands next. Bryan listens to a guitar part in Song Studio again.

### 21 December 2026 — Band sound: ten orchestral instruments from VSCO 2 CE with soft and loud layers (Claude Opus, side session)

Bryan chose to re-render the band from a fuller MuseScore sound set (option B, 20 Dec), then left the route to
this session. **Why not MuseScore:** MuseScore_General-HQ differs from MS Basic only in its string ensembles,
and every MS Basic preset has one loudness layer and 6–18 samples, so a re-render adds bytes, not recordings.
Muse Sounds can't ship. Nine of the 30 instruments were already recorded sets (piano, basses, cello, bowed
bass, clarinet, nylon and steel guitar, trumpet) and are unchanged.

- **New:** `scripts/render-vsco-samples.ts` renders violin, viola, string ensemble (cello, viola and violin
  sections by range), French horn, trombone, tuba, bassoon, flute, oboe and piccolo from VSCO 2 CE (CC0), each
  with a soft (0.5) and loud (0.9) layer for `LayeredSampler` (piccolo: one). Sources in
  `~/.cache/practice-lab-band-sound/src/vsco/` (510 MB, not committed). Notes past the library's range stay MS
  Basic (violin 100; strings 90–96; trombone 70–77; tuba 26, 65; piccolo 74, 107, 108).
- **Checked:** each source's pitch (four files named an octave off left out), then the listening bench's
  reference through `retune-samples.ts` (seven notes retuned; `--dry` now flags none of the new files). Loudness
  against the MS Basic instruments they replace: within 1.4 dB at velocity 0.8 and 0.4 (tuba's loud layer uses
  the middle takes; the loudest capped at the peak limit). Sounds folder 20 → 24 MB. /about and
  [band-sound.md](../../features/tools/band-sound.md) credit and describe it. `recorded.test.ts` lists the layered
  instruments. `npm run checks` passed (`land.test.ts` timed out under load, passes alone); `e2e:changed` see the
  commit.
- **Still MS Basic:** saxes, electric piano, organ, choir, banjo, vibraphone, marimba and the Clean electric
  guitar. No VSCO recording for them; a free, shippable set for each needs its own search and licence check.
### 21 December 2026 — Bug hunt: My files chooser and folder store (Claude Opus)

Read the My files code (`lab.files` in the SDK, the controller's `file.pick`, `files/pick.tsx`, the folder
store, folder memory) for bugs. Two fixed on `claude/bug-hunt-c8663f`, app only:

- **The chooser named nothing for a tool that lists media types** (`accept="image/jpeg,image/png,…"`, `.json,
  application/json`): `acceptWords` dropped exact types, so there was no "Opens …" line, and with no match the
  chooser said "My files is empty" even with a full folder. Now a type is named by its extensions
  (`image/png` → `.png`, `packages/protocol/src/file-pick.ts`), and an accept with nothing nameable says
  "Nothing in My files is a kind this opens". "audio files", "video files" etc. are translated now (they
  showed in English in all five languages).
- **A case-only rename lost the file where the browser has no `move()`** (`directory-store.ts`, the copy
  fallback): it wrote the new name from the original's bytes after deleting the original, which Chrome won't
  read, so only a hidden `.rename-…` copy was left. It copies back from the spare now. The fake folder in the
  unit tests now refuses a deleted file's bytes as Chrome does, and the existing rename test failed without
  the fix.

Checked: `npm run checks` passed; `my-files.spec.ts` 8 of 8 (one test timed out once at load 17 waiting for the
file chooser, then passed twice alone). Seen and left (small): `typeFor`/`kindOf` don't know `.opus`, `.weba`,
`.m4v` (they list as "other" and don't play on My files); `useAllFiles` keeps the old list for a moment when the
folder changes.

**Next step:** Bryan tries it on his phone. Not done: the AI builder's one-tool copy
(`packages/generator/examples/chord-play-along.html`) is still the old picker, as before.
### 20 December 2026 — My files: the account remembers the website's folder (Claude)

- **Why:** Bryan cleared his browser cache and /files forgot his folder. A browser keeps the picked folder
  (a `FileSystemDirectoryHandle`) only in its own IndexedDB: it can't go to a server or another browser,
  and clearing browsing data deletes it. So the account now keeps what it can, `UserSettings.filesFolder`
  (name, the folder it is in, sort order, when picked; `users/{uid}/settings/prefs`, the 19th of the 20
  keys the rules allow, no rules change). On a browser without the folder, My files says "You saved to
  Documents › Practice Lab before" with one press, "Choose Documents again" (the picker opens in
  Documents and reuses the Practice Lab folder inside), plus "Use a different folder". Where the handle is
  still there but needs permission, the existing "Allow access" card already does it in one press.
  Stop using clears the account's note. Code: `apps/web/src/files/remembered.ts`, `MyFilesPage.tsx`.
- **Mobile (read and tested with the app build):** My files there is the app's own folder (iOS
  Documents, also in the Files app; Android private storage), never the folder picker. Recordings, Sheet
  music & MIDI, Notes & data, Tools, Backups and Calendar files all land in their folders (new test in
  `tests/app/app-build.spec.ts`). Gaps, not built: **New folder** is hidden in the app (the native
  plugins have no `makeFolder`; needs Swift + Java and an app release); **Add to calendar** in the app
  saves the .ics into My files › Calendar instead of opening the phone's Calendar; drag and drop is
  computer-only.
- Next: watch for Bryan's report after a cache clear on the live site. Files on every device (website and apps) without paying to host them: plan in
  [docs/plans/my-files-sync.md](../../plans/product/my-files-sync.md); Bryan picks the steps.
### 21 December 2026 — Song Studio separation is BS-RoFormer, Demucs gone (Claude Opus, side session)

Bryan heard Demucs and BS-RoFormer side by side on his neo-soul backing track, found BS-RoFormer "way, way better"
and asked for Demucs to go entirely. Branch `claude/muscriptor-local` (worktree `~/Developer/pl-stems-view`).

- **Live on Modal** since 21 Dec 00:45 UTC: `practice-lab-stems` v8 (`c27dcded`), BS-RoFormer-SW, seven files
  (vocals, drums, bass, other, then guitar, piano, rest). Same address, secret and tickets; no Worker change.
  Checked live: no ticket and a fake ticket get 401; the deployed GPU separated a 2-minute song from cold in 43–45 s
  with all seven parts. Not checked: a song through the Worker's ticket from a real browser (App Check).
  Rollback row in [docs/rollback.md](../../rollback.md) (`modal app rollback practice-lab-stems v6`).
- **Timed on the T4** first (Bryan: "Time it first"): a 6.5-minute song 105 s from cold, 88 s warm (57 s separating,
  22 s encoding), under the front door's 140 s. `Stems.run` logs both times.
- **Demucs removed:** `separator.py`'s four-source fallback and every doc that described Demucs as current
  ([feature doc](../../features/tools/song-studio.md), [services/stems/README.md](../../../services/stems/README.md), E31.3). The app
  still reads four-file sets: browsers keep sets separated before 21 Dec.
- **The dev app:** `localStorage["practice-lab:local-stems"] = "1"` in a development build separates on the Mac
  (`apps/web/src/sandbox/local-stems.ts`, `services/stems/local_server.py`, Mac setup in the README). Unit tests and
  a browser test; `npm run checks` passed, `npm run e2e:changed` 726 passed.
- **Bryan's comparison page:** `~/Downloads/Neo Soul Backing Track Cm 91BPM/Compare stems/index.html` (serve it
  with `python3 -m http.server 8792 --bind 127.0.0.1` in that folder).

**Next step:** Bryan separates a real song on the live site (signed in) to see the guitar and piano parts arrive.
Not done: quality on real recordings beyond his one listen; the full-score benchmark with the new parts.
### 21 December 2026 UTC — Song Studio: a separated song's band written part by part (Claude, Opus)

- Branch `claude/separate-first-notes` (worktree `~/Developer/pl-separate-notes`), landed with `npm run land` (app). Bryan heard
  MuScriptor's notes written after separating sound better than those from the whole song (his neo-soul track;
  the eight test songs agree: keys F1 0.63 → 0.80) and said "Build it".
- When a song is separated and the band named has a bass and something else, the app sends one WAV with a channel
  per part: the bass part with the basses, vocals + other with the other instruments, the drums part with the drums
  (or `-`, for the beat only), as `takes=` ([services/transcription/README.md](../../../services/transcription/README.md#a-separated-song-each-part-on-its-own)).
  Still one ticket; about a quarter more GPU time. Song Studio writes a band again from its parts once separated,
  and keeps the whole-song notes if that fails. A service from before takes mixes the channels back into the song.
- Checked: unit checks (4,135), 121 browser tests the change reaches, two new Song Studio e2e tests, and the new
  `notes.transcribe` with the real model on the neo-soul stems (276 bass, 261 keys, 569 drum hits, 91 BPM).

**Modal notes service redeployed** from this branch on Bryan's OK ("Yes, redeploy it", 21 Dec); it still takes
whole songs. **Next step:** none for this change; check a separated song in Song Studio writes its band part by part.

### 20 December 2026 — About page wider on desktop (Claude Opus, side session)
Bryan found /about a squeezed 540px column on a wide screen. From 861px up it is now 1120px wide (still
`page narrow` on a phone): hero text beside a bigger drawing (up to 400px), the three buttons in one row at
1440 (two plus one at 1024), the six tool cards in two rows of three, running text capped at 72ch. CSS only,
in global.css (`.about-wide`, so it is there at first paint), with the drawing setting the header's height so the
late font swap moves nothing (layout-shift test); checked headless at 1440, 1024 and 375 (375 unchanged). Landed with
the app part. Nothing left.

### 21 December 2026 — `land` rides a merge train and resolves HANDOFF.md and rollback-row conflicts (Claude Opus)

Five app releases one after another took about 2.5 hours on 20–21 Dec (each `checks -- release` 1,100–2,200 s),
and 12 landings stopped on a conflict, almost all in HANDOFF.md and docs/rollback.md.

- **Merge train** (`scripts/land.mjs`, `scripts/land-queue.mjs`): a landing signs up in `land-queue/` in the
  shared folder; whoever takes the land lock merges every signed-up branch onto main in turn, runs the release
  checks once, moves main, writes one rollback row and deploys the union of the parts once. Each waiting process
  then exits with its own result. Parts and `--bryan-ok` are still checked per branch. If the train's checks
  fail, the holder lands alone and the others land alone in turn. Older land processes never sign up and land
  alone, so tonight's line keeps working. `PL_LAND_TRAIN=0` opts out.
- **Automatic merging** (`scripts/land-merge.mjs`): conflicts only in HANDOFF.md or docs/rollback.md keep both
  sides (rollback rows newest first, the table checked); `.gitattributes` unions rollback.md for hand merges too.
  Any other conflict stops that branch as before.
- **Expected:** five branches waiting together take one release run plus one deploy, about 25–45 minutes instead
  of about 2.5 hours. Branches that arrive while a train is running ride the next one.

**Next step:** watch `land.jsonl` for the first real train (lines with `train`). If trains often fail, bisecting
the train instead of falling back to one at a time is the next speed-up.

### 20 December 2026 — Page shimmer (Claude Fable, human-tasks chat)
Bryan asked for a faint silver band that crosses the page background, top left to bottom right: once when a
page opens and every 5 minutes while it stays open (`apps/web/src/app/PageShimmer.tsx`, mounted in App.tsx).
It sits at z-index -1, and `.app` no longer paints its own background (global.css) so the body's shows
through: the band shows only on bare background, never over a tool, a card or text. Grey on the light theme,
silver with `screen` on dark; none for reduced motion; a hidden tab skips its turn. **None on a page with an
iframe** (tool, video, score): while it animated, Chromium routed clicks meant for the tool's frame to the
host page (3 specs failed in the first landing, 21 Dec). The sweep takes 1.8 s. Brightness is
`--shimmer-peak` in PageShimmer.module.css (Bryan tuned it down twice). Spec: tests/e2e/page-shimmer.spec.ts.
Landed with the app part; the iPhone app gets it with its next build. 21 Dec follow-up: on wide screens
(over 960 px) `.app`'s rail gradient (App.module.css) still painted `--bg` beside the rail and hid the band;
that stop is now transparent. Nothing left.
**Next step:** Bryan listens to the strings, horns and winds in any tool or band that plays them. For the Clean electric guitar, decide whether to search for another recorded set.
**Next step:** none; landing as "My files: the chooser names media types, and a case-only rename keeps the
file" (app).
### 21 December 2026 — Phone and iOS app check of the last days' work; Chord Play-Along chart on phones (Claude Opus)

Bryan asked for a check that the recent work is still viewable, usable and intuitive on phone-sized screens and in
the iOS app. Branch `claude/mobile-ios-responsiveness-8eeeb2`.

- **Checked on the live site** in muted headless WebKit at 375×667 and 390×844: Library, Your tools, My files,
  About, Community, Templates, Pricing, Settings, /new, Chord Play-Along, Song Studio, Polyrhythm Trainer, Key
  Signatures. No page or tool scrolls sideways; everything fits.
- **Fixed, Chord Play-Along (template v14):** on a phone, a fifth chord (or any ready-made longer than four bars)
  added a second row to the chart, so the tool grew 48px mid-use and the picker's bottom row went below a
  393×659 iPhone screen. The phone chart is now one strip of four bars that slides sideways
  (`grid-auto-flow: column`, snap): a chord being shaped comes in at the right with the three before it
  (`markPicked` calls `keepInView` when stopped); while the band plays, the bar played moves to the left edge
  so the next bars can be read ahead (`keepInView(cell, true)`). New e2e test for both; unit checks and the
  156 browser tests this change reaches passed.
- **iOS app:** a local Simulator build (placeholder Firebase values, never shipped; the guard blocks copying
  `.env.local`) showed Chord Play-Along fitting with the strip sliding to G Am F D. Pressing a note there made a
  short sound once; don't press sound-making controls in the Simulator.
- **Found, not fixed (pre-existing):** at 375px the website's tool bar leaves the name about 80px beside five
  buttons: "Key S…", "Chord Play-…", and "Polyrhyth/m Trainer" broken mid-word. The app's bar has room.
- **Not covered:** signed-in screens (My files' remembered folder, Admin), Song Studio's stems and parts views
  (need a real song and the paid services), the shimmer on a real phone.

**Next step:** Bryan tries Chord Play-Along on his phone: add chords past four and watch the strip slide.
### 21 December 2026 — Looper: four fixes from Bryan's phone test of 1.0.2 (42) (Claude Opus, side session)

Free mode, headphones in. The phone microphone with headphones (18 Dec) passed and stays. On
`claude/looper-four-fixes`, template v12; details in
[looper-flow.md](../../features/tools/looper-flow.md#testflight-102-42-fixes-21-december-branch-claudelooper-four-fixes)
and the [log](../../log/songs-and-sound/2026-12-21-looper-four-fixes.md).

- **False "phone needed the sound", then it recorded anyway:** `AudioSessionPlugin.swift` sends
  `sinceChangeMs` (its own or the route's last session change) with each interruption; `stopsTheTool`
  ignores a "began" within 2 s of one, or a route gone. ToolFrame calls `LooperHost.interrupt()`, which drops
  a recording still opening its microphone or waiting for the first note (its state said "empty", so it was
  never stopped before).
- **Count-in:** an overdub's clicks and numbers both go by `lab.clock`, polled (numbers on `heardNow()`), so
  the phone pausing its sound as the mic opens holds both; it starts 0.5 s later. New stall test in
  `looper-overdub.spec.ts` (the old template showed "4" 1.19 s before its click).
- **Ring:** `lab.looper.position()` follows the app's `state.position` on the frame's own clock (not
  `state.start` against another document's wall clock); the app sends the heard position; one turn per loop
  in multi-pass overdubs too.
- **Layer names:** numbered by place, renumbered on delete, undo and redo.

**Next step:** after it is live, iOS build 43 (build 42 is on `claude/great-lichterman-0751fb`), then Bryan's
[C27](../../human-tasks.md#c27). The interruption half needs the build (Swift).
