> Finished 16 December 2026. Moved from `docs/plans/`. The nine template changes merged at `62d008ce` and are in the live app. Follow-ups still open are in [template quality](../../plans/template-quality.md#left-for-later). Not a task list.

# Template polish, 15–16 December 2026

The nine template changes ship in the app and Worker. The Staff Writer resize fix also needs the
sandbox because it changes the shared staff input in the SDK. No stored data or protocol changes.

Bryan asked for every template to be looked at on a computer and a phone, its code and behaviour read, and
improved where the change is certainly better. The bug hunt of the same day
(`docs/plans/bug-hunt-2026-12-15.md` on `claude/bug-hunt-parallel-subagents-ec8025`)
had already read all 25 templates for bugs and was editing 11 of them, so this pass reviewed the
other 14 and changed nine of them plus `templates/README.md`. The template quality session owns the other 11 as of 16 December.

## How it was looked at

- **Every template, every view.** Desktop in Chromium (1440 wide) and an iPhone 15 Pro in WebKit, light
  and dark, each mode of a merged template, the phone's Settings panel, and on desktop again with every
  `<details>` open. Muted, on spare ports, through `scripts/heavy.sh`.
- **Measured, not only looked at:** sideways overflow, clipped text, touch targets under 44px, and errors
  inside each tool's own frame (Chromium doesn't report a cross-site frame's errors to the page, so an
  init script kept them).
- **Code read** for the 14: keyboard handling, what is saved and restored, phone layout code, styles
  against the design-system tokens and the README conventions.

## What changed

Each fix has a test that fails on `main`'s template and passes here.

| Template (version) | What was wrong | Test |
| --- | --- | --- |
| Looper (9) | A headset's Play started the recorded loop without its click. It now uses the same playback path as the tool, including its saved pause position. Remote Pause and Stop stop the transport. The `?` list includes the pedal, Enter, undo, redo, tempo, click and layer keys. | `hands-free.spec.ts` |
| Staff Paper (3) | Every visit, desktop and phone, threw "ResizeObserver loop completed with undelivered notifications" in the tool's frame, which the app counts as a **tool error** (Admin › Growth) and notes for page help. The preview was redrawn inside its own ResizeObserver, which changed the preview's height there. Now it redraws in the next frame, and only when the width changed. | `template-polish.spec.ts` |
| Ear Trainer (10) | Progressions printed flat numerals as `bVII`, `bVI`, `bIII`, `bII` (about 18 progressions, such as Backdoor "iv–bVII–I–I") beside a hand-written "♭II7": `pretty` only turned a `b` into ♭ before a letter or a digit. Chords mode had Advanced above "Your chords"; every other mode has "Your …" first, and so does it now. | `interval-ear.test.ts`, `template-polish.spec.ts` |
| Random Chord Progression and Rhythm (6) | "I'll play it (click only)" was forgotten on every reload: its change handler called `persist()`, which never saved it. Space on the focused Advanced summary started playback instead of opening it. | `template-polish.spec.ts`, `space-shortcuts.test.ts` |
| Score Player (9) | Holding Space toggled play and stop over and over (key repeat), and Space on the focused "Practice options" summary (or a link) started playback instead of opening it. Now it skips held keys and every focused control, as the SDK's own Space shortcut does. | `space-shortcuts.test.ts` |
| Tab Riff Trainer (8) | Holding Space on the focused tab started and stopped over and over. The edit palette's shadow was a fixed `rgb(0 0 0 / 0.12)`, invisible in dark mode; it uses `--lab-shadow-pop`, which has a dark version. A link with a riff still opens that riff. When a passage or example is selected above it, a button under Riff switches to that music without dropping the link’s other settings. | `space-shortcuts.test.ts`, `template-polish.spec.ts` |
| Staff Writer (5) | After an answer, Check gave way to a plain Next, so no main button was left on screen (and Space, the SDK's start key, pressed nothing unless Next had focus). Next is `lab-primary`, as in Keyboard Shapes, Fretboard Shapes, the Staff Reader and Key Signatures' Read mode. | `template-polish.spec.ts` |
| Keyboard Shapes (4), Fretboard Shapes (4) | In Advanced, "Keyboard", "Key labels", "Note names" and "Interval shapes" were bare words in a `.lab-settings` grid, drawn in body type beside fields named with `.lab-label`. | `settings-labels.test.ts` |
| `templates/README.md` | K-6 from the bug hunt: the `layout="line"` example named the retired Sight-Reading Placement. And one clause: a field's name goes before its control as `<span class="lab-label">` (what the guard test checks, and what the AI builder now reads). | `settings-labels.test.ts` |

`settings-labels.test.ts` checks every template: a select or text field in a `.lab-settings` grid is named
by `.lab-label`. Loop a Passage has ten bare names. Its exception caps that count while the template
quality session works on it.

## Browser checks

The first run passed 294 of 296 tests. The two failures occurred as the frame resized, when answering
an interval and starting the live chord check. Those steps now use Enter on the same buttons. The tests
still require feedback on the answer, C and Cm recognition on a single microphone stream and a clean
stop. Both passed eight consecutive runs with two workers after the change.

## Follow-up for the template quality session (11 templates)

These findings came from the 15 December sweep. Recheck each against the latest template before changing it.

- **Loop a Passage:** ten bare field names in Advanced (both modes): "Start (s)", "End (s)", "Rep goal"
  and the rest. Wrap each in `<span class="lab-label">`, then remove its line from `STILL_BARE`.
- **Polyrhythm Trainer:** on a phone the first dashed circle of the "Low" lane is cut in half at the
  lane's left edge.
- **Rhythm Reading:** on a phone "The first bar is a warm-up." breaks after "warm-", leaving "up." alone.
- **Tuner and Drone:** the Hold checkbox is a 22px target on a phone; its label isn't 44px tall.
- **Timing Trainer:** on a phone about 180px stays blank under the tap pad in Silent bars; check whether
  it is room held for results or left over from a taller mode.
- **Trade Fours:** says "(space)" where every other tool says "(Space)".

## Looked at and left alone

Not certainly better, or not a template's to change:

- **"Practise" or "practice".** Keyboard Shapes, Fretboard Shapes and Key Signatures use the British verb
  ("What to practise", "Practise these", "On neighbouring strings"); the Ear Trainer says "Practice these
  intervals". The app mixes both too (site copy has "practise"). Bryan's call which spelling the product uses.
- **Key Signatures' "no sharps or f…"** in the accuracy list: the name is also the saved tally's key, so
  renaming it would orphan people's progress, and the cut-off still reads.
- **Key Signatures' Write mode "Next key"** stays a plain button: Check stays on screen (disabled) there,
  so a second main button would sit beside it.
- **Segmented switches (40px) and the tempo slider's number field (36px)** on phones come from the SDK's
  own parts, not from templates.
- **Tab Riff Trainer's tempo slider** is very short on a phone; −, + and Tap tempo cover it, and dropping it
  would hide a desktop control (`phone-fit.spec.ts` checks every one is reachable).
- **Staff Writer's five buttons** wrap to two rows on a phone; it still fits one screen.
- **Staff Paper's preview is dark in dark mode** (theme colours, as the conventions ask), though it prints
  black on white.

## Outside the templates

- On a phone, the app's passage bar above a tool that takes your own music (Tab Riff Trainer, Rhythm
  Reading, Play It as Written) cuts its select to "The tool's ow…".
- Staff Writer also triggered a resize loop in WebKit. The SDK staff input replaced its drawing during
  resize notification, changing the height again. It now schedules the drawing for the next frame and
  cancels pending work on disconnect. The phone regression test in `staff-input-webkit.spec.ts` failed
  three times before this fix and passed five times afterward.

## Notes for whoever runs the next sweep

- **Check the port right before each run.** Halfway through, another session's dev server took 5611
  and Playwright's `reuseExistingServer` ran the tests against that session's code. `lsof -iTCP:<port>
  -sTCP:LISTEN -n -P` first (the handoff's gotcha); 5733/5734 were free.
- Phones in WebKit only: Chromium's emulated 2x doesn't reach the cross-site tool frame.
- Errors inside a tool's frame need an init script in every frame (`addInitScript` reaches frames too);
  `page.on("pageerror")` sees them in WebKit only.
- Ear Trainer and Fretboard Shapes are built by merge specs (`scripts/merges/`); re-running
  one rebuilds from the old files and would drop these fixes (the handoff's gotcha).
