# Easy leftovers from ideation

_Chosen 5 December 2026. These are the ideation items that are still unbuilt and can be done with the SDK and the app as they are: no new protocol, no model, no Worker, no push service, and no OpenRouter spend._

Sources: [custom tool ideas](../../ideation/custom-tool-ideas.md), [admin and settings](../../ideation/admin-and-settings.md) (the notifications section), and the [Apple report](../../ideation/reports/Apple%20intuitive%20design%20principles.md) (bet 2, the prompt slice only). Status of every idea stays in [proposals](../../../proposals/README.md).

**Status (5 December, not committed):** items 3, 4, and 5 are written. The SDK was not changed. The two new pages borrow an existing share picture until they get their own. Items 1 and 2 are still open.

Do them in this order. Each one can land on its own. Skip a file another session lists under **In flight** in the [session handoff](../../../../HANDOFF.md).

## 1. New tools start easy

The generator prompt (`packages/generator/src/prompt.ts`, under "How to build a good tool") should tell the model three things:

- The tool is playable from the first button press. No setup screen.
- The default is a slow tempo, the click on when the exercise has a beat, and only the notes the exercise is about.
- One setting moves from a guided version (fewer choices, hints on) to a free one.

Assert those sentences in `packages/generator/src/generator.test.ts`. Do not run a live generation to check them.

The host strip of main knobs stays in [tool data and the bridge](../../../proposals/sdk/sdk-tool-data-and-host-bridge.md). This item is the prompt only.

## 2. Add the week's practice to a phone calendar

Reminders in [practice planning](../../../proposals/practice-and-lessons/practice-planning-and-progress.md) start here, because a downloaded calendar file needs no service worker, no email, and no permission prompt. Web push and the weekly email stay where they are.

On the calendar page, **Add to my calendar** downloads `practice-lab.ics` for the visible week and the next three weeks that already have a saved plan. Days marked rest, and days with no routine, are left out. Each practice day is one event:

- It starts at a time the person picks in the download dialog. The default is 9:00 in local time, written as a floating local time (no `Z`, no timezone id).
- It lasts the sum of that day's routine minutes (`totalMinutes` in `apps/web/src/services/routines.ts`).
- The summary lists the routine names. The day's note goes in the description.
- The uid is `practice-lab-{date}-{routine ids}@practicelabmusic.com`, so importing the file again updates the same events instead of stacking copies.

Build the file in a pure function next to `apps/web/src/services/calendar.ts` and unit-test the text. Guests and signed-in people both use the calendar repository the page already has. No repeating rule: next week's plan is whatever was saved, not a copy of this week.

## 3. Name the lit key

**Written.** Keyboard Note Finder's Ask menu: Find the note, or Name the key.

Keyboard Note Finder asks for a note name and waits for the key. Fretboard Finder already does the other direction. Add that direction here: a key lights up, and the person picks its name. Any octave of the same pitch class counts, as it does today.

A presettable setting chooses the direction, so a routine can open either one. Keep the existing "find the named note" mode as the default. Same file: `templates/keyboard-note-finder.html`. The public page stays `/practice/piano-keyboard-notes`.

## 4. Accidental helper

**Written** as `templates/accidental-helper.html`, public page `/practice/accidental-practice`.

A short quiz in the shape of the Roman Numeral Decoder. The question is a note spelling and a key ("In D major, what does F take?"). The answers are sharp, flat, natural, and none. Play the sounding pitch, and bring misses back with `lab.review`.

Use `lab.theory` for the spelling. Declare the key and the quiz length as presettable settings, and report the session with `lab.result`.

The page is registered in `practice-routes.ts` and `seo.ts`. Until it has its own 1200×630 picture, `borrowedArt` points it at `music-theory-flashcards.jpg`. `npm run social-images` draws icons and `social/home.png` only; running it must not replace the jpg files.

## 5. Echo a short phrase

**Written** as `templates/echo-phrase.html`, public page `/practice/echo-a-phrase-by-ear`. Rhythm, pitches, or both.

The remaining custom-tool idea, "Follow the music by ear," cut down to one template. No microphone, no chord-resolution question.

A phrase is three or four notes. In order:

1. The same pitch, in a rhythm. The person taps it back (space bar or a pad). Score with `lab.score.match`.
2. The same rhythm, with the pitches. The person plays them in order on `<lab-keyboard>`.

A setting chooses Rhythm, Pitches, or Both. Both is the default. Then **Next phrase**. Count in, declare presettable settings, and report with `lab.result`.

The public slug is `echo-a-phrase-by-ear`. Until it has its own picture, `borrowedArt` points it at `interval-ear-training.jpg`.

## Already built, so not on this list

Checked against the templates on 5 December. The proposal lines had still said open.

| Idea                   | Where it already is                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hear your timing       | Rhythm Reading, **Hear your timing**: the written rhythm on a rim and the taps or onsets on a clap. A recording of the player's own sound still waits on take recording. |
| One-take sight-reading | Rhythm Reading's One-take mode: seeded passage, reading time, count-in, the beat keeps going.                                                                            |
| Through the keys       | Chord Play-Along's **Through the keys**: the progression moves by a chosen interval each time around, and the next chord is shown in the new key.                        |
| Tap tempo              | `<lab-tempo>` on Gap Click Ramp, and the T key on the Looper.                                                                                                            |

## Left in the proposals

These came up in ideation and stay there.

- **Quick piano, interval builder, scale builder, chord builder.** The keyboard, Chord Voicing Lab, and the ear trainers already cover checking a pitch or hearing a chord or scale. A new catalog page for each would mostly repeat them.
- **Twelve-tone matrix.** Removed from the catalog on 5 December 2026. The page was too complicated. A custom tool can still build one.
- **Printable staff paper, push reminders, weekly email.** Staff paper needs the PDF path. Push needs a service worker, and on iPhone only after the site is added to the home screen. The weekly email needs a scheduled job and an email service.
- **Practice pill, undo toast, tips by behaviour, forgiving streaks.** Larger bets in the Apple report. The pill means lifting a running routine out of its page into the whole app.
- **Modify on every tool, visual pulse, spectrum, chords from the microphone.** More than one surface, or a new protocol, or signal processing.
- **Reaching musicians and the five-person usability round.** Already the [exposure plan](../reaching-musicians/exposure-plan.md). That round is someone's time, not a code change.
- **My Repertoire.** Removed on purpose on 1 December.
