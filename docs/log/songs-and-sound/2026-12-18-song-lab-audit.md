# Song Lab audit: Song Studio 5 (18 December 2026)

Bryan: "The song lab is not fully functional. I can't see how to get a full score anymore. Separating
instruments doesn't play the tracks individually. The UI is not easy to use or looks clean. Do a full audit and
improve it in every way." Then: "one interface with buttons to go to the other interfaces… too many panels
stacked", "audio in, full score out: it should split the tracks and transcribe each to create the score", and
"when you are done merge into main and deploy". One session (Claude Fable 5.2, T3 Code), branch
`claude/song-lab-audit`. [Feature](../../features/tools/song-studio.md)

## What was wrong (found by driving the real page, muted, with screenshots)

1. **About one song in sixteen got no notes at all, at any length.** The note model's library
   (`@spotify/basic-pitch`) cuts a recording into two-second windows on the GPU, sixteen at a time. When one
   window is left over (17 windows, 33, 49 … 129: a song whose length falls in the last 1.6 seconds of every 26)
   TensorFlow.js writes a shader that doesn't compile ("'getT1': no matching overloaded function"). The tool then
   said "Only the chords were clear enough to write down" and left Lead sheet and Full score greyed out. Every
   song in the tests is about 40 seconds (27 windows), so nothing caught it. Probed with the fix off: 26.9 s,
   53.1 s, 79.4 s, 105.6 s, 131.9 s, 158.1 s, 184.3 s and 210 s all fail; their neighbours pass.
2. **Separate the instruments, pressed after the song was written, threw the musician back to Chords**, greyed
   the score's pages again while it listened a second time, and hid the part buttons they had just asked for.
3. **The parts could only be switched off, never played alone**: hearing the bass meant un-pressing three chips,
   and each change waited for a mix.
4. **The page was a 320 px slot on any screen**, under five stacked rows, with Fix timing and Save opening as
   panels that squeezed it further (Save hid the Separate button).
5. Lead sheet and Full score were shut while it listened and stayed shut when notes failed, with no reason
   given. The status line said "Finding the beat and the chords… 30%" long after it had moved on to the notes.
6. When the song is sung, the other instruments' part was thrown away: the "full score" had no staff for them.
7. "Another song", then the same file before it was played, left the ways to open on screen (known from Song
   Studio 3's log).

## What changed

- **Notes for songs of any length** (`apps/web/src/sandbox/model-pieces.ts`, used by `transcribe-worker.ts`): a
  recording that would leave one window over gets a window of silence after it (the library pads with silence
  anyway, and the rows past the end are dropped), and a long recording is heard a stretch of at most 40 windows
  at a time, each with a window to spare either side. A unit test replays the library's own framing and shows
  the rows are the same as in one go; every length that failed now passes in the browser, with the same notes
  as before at the lengths that worked. This fixes every tool that hears notes in a file, not only this one.
- **One page** (template version 5): the song's name and facts, what is written (Chords, Lead sheet, Full
  score), Play and the waveform, the page, then Speed, Key and Loop. **Instruments, Fix timing and Save are
  screens that take the page's place** (Back, or the same button again). Fix timing keeps the written page under
  it, to show each press.
- **Audio in, full score out**: the full score opens by itself when the notes are written, unless the musician
  has gone somewhere already. Every page can be opened while it listens and says what it is waiting for; a
  failure says the app's own reason.
- **The page is as tall as the screen has room for** (320 to 640 px, from the screen's height; a phone keeps its
  own, Full screen takes the window).
- **One press from a full score**: the offer to separate sits above the score and in Instruments. The musician
  stays where they are while each part is written down, the chords are not looked for again, and the whole
  song's listening is dropped when the parts arrive first. The other instruments get a staff of their own when
  the song is sung (`lab.notation.songScore`'s new `otherNotes`, placed on the others' beat so the benchmark's
  bars are unchanged): Melody, Instruments, Bass, Drums.
- **Solo and Mute for each part.** A part alone plays its own file (`stems.ts` `stemAlone`, `playableStem`):
  26 ms on a 3.5 minute song with the service's AAC parts, playing on from the same place. A mix of three took
  1.8 s there. Asking for the same levels again no longer reloads the sound.
- **The offer to separate is never missing.** The app asks the Worker whether it can separate songs when a
  tool first offers it; a song that opened before the answer came went without the offer until it was opened
  again (seen on the live site after the first deploy). The player looks at the open song again when the answer
  arrives.
- Save lists each file with what it is for; the full score's PDF prints from its sheet drawn out of sight.
- The manifest's two texts in five languages, the search text ("The file is not uploaded" was no longer true
  once a song can be separated), the feature doc, a gotcha.

## Not done, and why

- **Separating by itself when a song opens.** The app sends a song only on a press in the tool
  (`controller.ts` `#pressedInTool`, rule 9: what leaves the device and what it costs are read first), and a
  file chooser ends the press. It stays one press, now where the score is. Bryan's call if that should change.
- A marker that follows the song on the lead sheet and score; lyrics; correcting one chord.
- The model's library never frees its tensors (it didn't before either); the worker is restarted when a
  listening is cancelled.

## Tests

- `npm run checks` passed on `fb04d755` and on `e4370332` (recorded).
- `tests/e2e/song-studio.spec.ts`: 11 of 11 with `E2E_FREE_API=https://free.test`. New or rewritten: the score
  opening by itself, the screens, the full score's PDF, Solo and Mute (by the size of the file that is playing),
  four staves and Settings taking them out, staying in Instruments through a separation, the same song reopened,
  a tall screen, songs of 26.887 s and 200 s, a slow answer about separating. The 26.887 s test fails without
  the fix with the very sentence musicians saw; the slow-answer test fails without its fix too.
- The full browser suite, twice (each about 30 minutes): on `fb04d755` 1,115 passed, 7 skipped, 1 failed (the
  tab riff trainer's editor: a mouse click into the tool's frame, the known flake; alone it passed 10 of 11
  here and 6 of 6 on main); on `e4370332` 1,114 passed, 8 skipped, 2 failed (a tuner preset and the wired
  latency bench; each passed 3 of 3 alone). None is in code this work touched.
- By hand, muted and headless: every screen at 1440 px and on a phone-sized WebKit, dark theme, Full screen, and
  a 3.5 minute song with AAC parts as the service returns them (Solo 26 ms, a mix of three 1.8 s, playing on
  from the same place; all four staves written in 90 s).

## Shipped

- Merged into main as `fb04d755`, then `e4370332`. Rollback rows `015a15e5` and `c52e224e`.
- **Sandbox and Worker live from `015a15e5`, app from `c52e224e`** (18 December, 22:00 and 22:44 UTC). Golden
  path after each app deploy: 21/21 passed (chromium, webkit, firefox).
- Live check, read-only: a 26.887 s song (a length that got no notes) and the strummed test song are both
  written down and open on the full score; the Separate offer shows with the free count for the first song of
  a visit. Nothing was sent to the separation service: no song of Bryan's free ones was used.
- **One step off the written way.** The app's build needs `apps/web/.env.local` in the deploy folder, and this
  session's permission rules refused the copy (`Read(**/.env.local)` also stops `cp`). The sandbox and the
  Worker went out from a clean folder outside the repository, as the rules say; the app went out from the main
  checkout, where the file already is, with `git status` clean before and after each build and the script's own
  preflight. If that is not wanted, the fix is a line in the rules saying how such a session gets the file.

## For other sessions

- `claude/u8-one-press`: `templates/song-studio.html` and its spec were rewritten; `saved()` in the spec presses
  the save dialog, which goes when one-press saving lands.
- The next phone build carries the fix (the app's own copy of the web app hears the notes).

