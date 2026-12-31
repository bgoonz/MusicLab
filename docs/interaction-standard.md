# Interaction standard

How every page and tool behaves, so a musician learns it once. The [design system](design-system.md) says how
things look; this file says how they work. Both apply to the app, the templates and the tools the AI builds.

Written 17 December 2026 (U0 of the [intuitive app plan](archive/plans/tools-and-templates/intuitive-app.md), which has the findings behind
it). It is drawn from Apple's Human Interface Guidelines (clarity, consistency, feedback, direct manipulation,
forgiveness), applied to a practice tool. It replaces the
[friction review's eight rules](archive/plans/tools-and-templates/friction-review-leftovers.md#the-rules-were-designing-to) and keeps their content.
Change it only when Bryan decides, and say so in a [log](log/README.md) file.

## Every page

1. **One bright button**, and it does the thing the page is for. On a tool page that is the tool's own Start, so
   the page around it has none.
2. **The thing comes before words about it.** One line of description at most above a tool; the rest is under
   "How to practice".
3. **The same command has the same name, icon and place everywhere.** Less-used commands are in one "⋯" menu,
   in a fixed order, with Delete last and apart.
4. **Say what is true.** "Practiced" means practice was recorded; "Opened" means opened. Never promise a hidden
   feature.
5. **Undo, don't ask.** Removing something small happens at once with an Undo message. Ask first only when it
   can't be brought back, and name what will go.
6. **Save by itself and say so** ("Saved"). Where a person must press Save, leaving with unsaved work asks.
7. **Ask at the moment of need**: microphone, sign-in and files never before the button that needs them.
8. **Every overlay closes the same ways**: Escape, outside click or tap, and a visible Close. A dialog with
   unsaved typing doesn't close on an outside click.
9. **One press does it** (Bryan, 17 December 2026). A button does what its label says at once. It never leads
   to a second button, somewhere else, that confirms the same thing ("Answer in the player: press Send the song
   and separate it" was the example). Whatever a second step would have told, the first button or the line
   beside it says before the press: what leaves the device ("The song is sent to…"), what it costs ("Separate
   for 5 cents", "3 of 5 free left"). Rule 5 still holds: undo afterwards; a question first only for what can't
   be brought back. When the app can't tell a tool's request was the musician's wish (no press, or a tool the
   app didn't write: community, AI-built or edited, whose press could have been on any button), the app shows
   its own button for it: that is the one press, not a second.
   Applied everywhere since 18 December (U8): a built-in template's Save (lab.export, a take, the loop)
   saves on its press; `<lab-shelf>` and the riff trainer delete at once with Undo. The questions the app
   still asks, each with its reason, are listed in `apps/web/src/app/interaction/one-press.test.ts`; a new one fails
   there until it is one press or has its reason.

## Every tool, top to bottom

| Place | Rule |
| --- | --- |
| Mode switch | First, if there is one. Segmented control; never a menu. |
| Start | One button, the only bright one, visible on arrival at 1280x800 and 375x812. **Play ▸ / Stop ■** when the app makes the music; **Start / Stop** when the musician is tested or listened to; **Record / Stop** only when a recording is kept. It becomes Stop in the same spot. It never becomes Next. |
| Next | A separate button, shown after an answer. A wrong answer waits for it. |
| Tempo | The shared tempo control (`<lab-tempo>`), beside Start. |
| Content | Staff, fretboard, chart, pads. Nothing moves when Start is pressed. |
| Settings on screen | One phone page is the test (Bryan, 19 December): every setting a musician changes between two goes is in view, as long as the whole tool fits the 393 × 659 page iPhone Safari shows, without scrolling (`phone-fit.spec.ts`). The same settings sit beside Start on a wide screen. |
| Settings | Only what doesn't fit that page, in one closed section named **Settings**, the same word the phone button already uses. No "Advanced", "Options" or "Practice options". Meters and mixing live here (Bryan, 10 December). |
| Progress | One row (Score, Streak, Best), then one closed section named **Your progress**. |

- **Timing:** a note inside the tool's own "good" window (How strict sets it; 35 ms where there is no setting)
  gets "You got it" and a green circle, with no figure. Only a note further off says "N ms late" or "N ms early"
  (Bryan, 20 December). `lab.score.words(offsetMs, goodMs)` gives the words.
- **Answers:** "Correct" and "Not quite. It's X." A finished run ends with the result, then "Again".
- **Keys:** Space is Start/Stop; Enter is Next. Tapping tools may use Space to tap while running, since the hands
  are busy; Escape then stops. Looper keeps Space as its pedal. Every tool lists its keys in the "?" overlay.
- **Microphone:** asked for by Start or by choosing the mic as input, with one shared message when refused.
- **Start works with nothing changed**: it makes sound, or asks the first question.

Tools with nothing to start (Staff Paper, Theory Calculator, Staff Writer) skip Start and keep the rest. A tool
that needs something different says why in a comment, and the test lists it as an exception.

In a tool's file the Settings section is `<lab-settings-section>` (since U3), which builds
`<details id="advanced"><summary>Settings</summary>…</details>` (the id is what the SDK moves into the phone's
Settings panel; a hand-written one still works), or a `.lab-settings` grid, or elements marked
`data-lab-settings` ([templates/README.md](../templates/README.md#conventions)).

## Words

One word per thing, everywhere: the app, the templates, the help and the AI's tools.

| Say | For | Not |
| --- | --- | --- |
| Tool | Anything you practice with | drill, exercise, practice page (except for a step inside a routine: "step") |
| Your tools | Tools you made or kept | my library, your library |
| Open | Go to a tool | Use, Try, Run |
| Customize | Change a tool, with AI or by hand | Edit, Change with AI, Customize with AI (Bryan, D3, 17 December) |
| Add to your tools | Keep a template or community tool | Add a copy to my library |
| Share | Send a link, with or without your settings | Link with settings, Copy link |
| Publish | Put it in Community | Share to community |
| Delete / Remove | Gone / taken out of a list, still exists | either for the other |
| Settings | A tool's or the app's extra settings | Advanced, Options, Practice options, More options |
| Correct / Not quite | An answer | Wrong, Incorrect |

Spelling (US or UK) is still open (pass 3's D5). Until then, follow the US spelling most of the app uses
("practice" for the verb too).

## What a test checks

`templates/interaction-standard.test.ts` reads each template's file for what can be read without running it:

| Check | Counts |
| --- | --- |
| Settings name | A whole label (summary, button, heading, aria-label, or a capitalised string in the script) that is "Advanced", "Options", "Practice options", "More options" or the like. |
| Banned labels | A whole label from the "Not" column of the words above that can turn up in a tool: "Wrong", "Incorrect", "Customize with AI", "my library", "Link with settings"... |
| One transport | Every `<lab-play-button>` plus every hand-written button named Start, Play, Stop, Pause, Resume, Record or Listen. One at most. |
| Start never becomes Next | A script that writes "Next" into a start or play button. |

The offenders found on 17 December (21 templates, every one for "Advanced") were fixed in U3 stage B. The test's
exceptions now hold only named cases with a reason: a file with several modes has one Start per mode, a second
control that listens or records (Check my chord, Listen, Start the take), and the Looper's pedal. Each number may only go down: the test fails when a file has more, and
also when it has fewer. A template that isn't listed
fails as soon as it gains an "Advanced" section.

The rest (one bright button, Start on the first screen, nothing moves on Start) needs a browser: `tests/e2e/usability.spec.ts` checks it
(U7, from the [measuring script](archive/usability-2026-12-17-evidence/README.md)); its `MOVES_ON_START` lists the tools
that still move on Start (empty since 18 December; it may only shrink).
