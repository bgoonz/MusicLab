# Professional tool plan (11 December 2026)

**Status, checked 29 December 2026: in progress.** Bryan answered the [nine decisions](#decisions-for-bryan) on 11 December.

- **Phase 0 is done:** the [listening bench](../../features/tools/listening-bench.md), the [sound review](../../features/tools/sound-review.md),
  the golden-path check, [practice time](../../features/app/practice-time.md), the return and error counters, and the speed checks.
- **Shipped since:** the tuner fixes and sound round 1 (1.1, 1.2), chord charts (1.4), one vocabulary and tools that
  share one shape (2.2, 2.3, through the [intuitive app plan](../../archive/plans/tools-and-templates/intuitive-app.md)), the practice-first home page
  with Continue (2.6, 3.2), [named setups](../../features/tools/setups.md) (3.1) and sound with the screen locked (3.5).
- **Left, in order:** pedals, the main knobs and the pulse (2.1), the 2.5 s speed goal (2.5), a display readable from the
  music stand (2.7), accessibility as a test (2.8), then the circle of five and
  Phase 6. No new template until the daily five pass [the bar](#the-bar).

Bryan asked for a plan to make Practice Lab "as professional as possible. Something people will really want
to use instead of a novelty." This is that plan. It does not replace the
[ranked proposals](../../proposals/README.md#ranked) or the plans it names. It says which of them come first,
which wait, and what is missing from all of them.

Checked against `main` at `63be1e69` and brought up to date with `5186b002` (AI edits went on the same
day). Facts about the code come from a read-only inventory (a Sonnet subagent's, with the "absent" findings
checked again by hand), and a second Sonnet pass checked the finished plan's facts against the repository.

## The short version

Practice Lab is not short of features. It has 25 templates (29 until round 3 of the template reduction, 12 December), routines, a calendar, lessons, a lesson room,
a community, an AI builder and an iPhone app. A novelty is something people try once. A professional tool
is something they depend on, and a musician depends on a tool only when four things are true: the basics
are provably right, the surface is finished, their own practice lives in it, and other musicians vouch
for it. None of the four is true yet, and no amount of new features makes them true.

The plan is five moves, in this order:

1. **Make quality measurable without ears.** Nobody has listened to most of what shipped, and tests are
   muted by rule. Build a listening bench: tests that capture what a tool really plays and hears, and score
   it. This is the highest-value piece of the plan, because every later session can then check music the way
   it checks types today.
2. **Hold a daily five to the full bar first.** Metronome, tuner and drone, play-along, loop a passage,
   record and loop. These are what a musician opens every day, and they are the heart of the iPhone app.
3. **Put professional behaviour in the frame, not in each tool.** Pedals, the main knobs, the pulse,
   setups and the practice log are built once in the app and the SDK, and all 25 templates and every
   AI-made tool get them.
4. **Make the practice the musician's own.** Saved setups, a Continue row, and a log that writes itself.
5. **Recast the AI as "make any tool yours", then earn proof.** Five real players and teachers before any
   reach.

Ads and outreach stay off "for another few weeks after the app is greatly improved" (Bryan, 11 December).
The [scoreboard](#scoreboard) is how sessions show that it has improved; Bryan decides when.

**If only three things get done:** the listening bench and the fixes it finds (Phase 0 and 1), the frame
wave with the friction leftovers (Phase 2), and setups, Continue and the log (Phase 3).

## Why it reads as a novelty today

| #   | What a musician meets                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Evidence                                                                                                                                                                                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **The front door sells a trick.** The page title is "Practice Lab Music · AI Builds Your Practice Tool" and the headline is "From lesson notes to a daily routine, in minutes." A tool built from a sentence impresses once. The routine, lessons and calendar the headline promises are Beta pages hidden from the sidebar by default. The phone app has no builder at all, so there the ready-made tools are the whole product.                                                                                                                                | `site-meta.ts`, `LibraryPage.tsx`, `app/nav.ts`; [what the app ships](../phone-apps/capacitor-app.md#what-the-app-ships-bryans-scope-6-december)                                                                                                                                                                          |
| 2   | **Wide, not deep.** For each job a serious player already owns a specialist: TonalEnergy to tune, iReal Pro to play along, a slow-downer to transcribe, forScore for scores. Nothing here is yet the tool a player would name as the best at one job, so "why switch?" has no answer.                                                                                                                                                                                                                                                                            | 25 templates in seven groups ([templates/README.md](../../../templates/README.md)); [competition](../reaching-musicians/competition-and-monetization.md#competitive-landscape)                                                                                                                                                       |
| 3   | **Nobody has heard it.** Every browser test is muted. Every pitch, onset and chord test uses made-up signals; no test listens to a real instrument. The listening, phone, hardware and VoiceOver sittings (C1, C3, C4, C6) are all open. The docs say it line by line: "nobody has listened to the new grooves, comping or bass", the pitch trace is "unverified with a real voice", and log entries for sound work end "not checked: by ear" or "on a phone". A musician needs seconds to dismiss a tuner needle that jumps an octave or a click that stumbles. | [rules](../../rules.md#the-shared-checkout-and-worktrees), `packages/sdk/src/input/*.test.ts`, [Bryan's list, section C](../../human-tasks.md#c-test-sittings-batch-these-real-phones-two-devices-ears), [timing and sound](../../proposals/sdk/sdk-timing-and-sound.md#2-richer-backing-styles-ireal-pro-band-in-a-box) |
| 4   | **Nothing brings anyone back.** Practice time is recorded only when a routine is played, and routines are made on the Calendar page, a hidden Beta page. Thirty minutes in the metronome leaves only "last opened" on its card. The one "Practiced N of the last 7 days" line is on that hidden page and counts routines only. There is no Continue row and no reminder, and return visits are not measured.                                                                                                                                                     | `PlayRoutinePage.tsx` (the only place a new session is saved), `services/tools/recent.ts`, `CalendarPage.tsx`; [investigation 05](../../investigations/05-practice-discovery.md#measurement-plan)                                                                                                                    |
| 5   | **The last tenth shows.** Two Resets, mixed verbs (Start, Play, Start listening, Roll), settings open by default, Start buttons below the fold, a phone video panel taller than the screen, "Membership … Coming later" in billing. Each one says "unfinished".                                                                                                                                                                                                                                                                                                  | [friction review](../../archive/plans/tools-and-templates/friction-review-leftovers.md#5-patterns-across-the-tools), handoff Open tasks, `Credits.messages.ts`                                                                                                                                                                                                |
| 6   | **An AI build is a lottery ticket.** The historical count was 14 failures in 48 starts. In the 11 December test runs every new tool was valid, yet only 12 of 18, then 7 of 12, started and ran with no errors the first time, before the automatic fix. The live rate since the 7 December guards has not been read. Even a build that works puts its controls wherever the model chose.                                                                                                                                                                        | [investigation 03](../../investigations/03-build-quality.md#evidence-from-the-code-and-earlier-incidents), [build failures](../ai-and-money/build-reliability.md), [the test runs](../ai-and-money/ai-build-cost-and-speed.md#status-11-december)                                                                                              |
| 7   | **Nobody vouches for it.** No named player or teacher, no published accuracy, no "what's new" page a visitor can read.                                                                                                                                                                                                                                                                                                                                                                                                                                           | About page; [adoption plan](../reaching-musicians/adoption-plan.md)                                                                                                                                                                                                                |

Points 3 and 4 matter most. Point 3 means the product's musical truth is unknown, to us as much as to
visitors. Point 4 means even a musician who liked it has no reason to open it tomorrow.

## Who it is for, and the promise

**The serious practicer:** someone who practices four or more days a week, with a teacher or a goal, on any
instrument, and already owns a tuner and a metronome app. Teachers are in this group twice, as players and
as the people who tell students what to open. It is not the beginner who wants a course (Yousician,
Simply Piano) and not the producer.

**The promise:** open it and you are practicing in seconds, with tools you can trust, set up the way you
left them. When your lesson needs something that doesn't exist, you make it.

Practice Lab has three things the specialists don't, and the plan leans on them instead of chasing each
specialist's feature list:

- **A link is the tool, set up.** No install. A teacher sends the exact drill at the exact tempo.
- **Any tool can be reshaped.** The AI changes a trusted tool to fit this week's lesson.
- **The tools report to the app.** The app knows what was played, for how long, at what tempo and how
  accurately, so the practice log can write itself. A journal app can't do that, and a metronome app
  doesn't try.

## The bar

Targets are proposals. The first bench run sets the real baseline, and Bryan adjusts the targets once after
seeing it. Phone figures marked (04) come from [investigation 04](../../investigations/04-device-audio-offline.md#acceptance-and-escalation).

|            | Measure                     | Proposed target                                                                                                                                                                              | How it is measured                                                          |
| ---------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Trust**  | The click                   | In a 10-minute run with the processor slowed and the tab hidden for a minute: no missing or doubled click, and 95% of gaps within 2 ms of ideal. On a phone: 95% within 20 ms (04).          | Listening bench, on the sound the tool really plays; a recording for phones |
|            | The tuner                   | On steady recorded notes across each instrument's range: right note name on 99% of readings, octave slips under 0.5%, median error within 2 cents. Same with room noise and a click running. | Listening bench                                                             |
|            | Hearing a tap or clap       | Offset within 5 ms inside the app; within 30 ms on a phone after calibration (04).                                                                                                           | Listening bench; a phone sitting                                            |
|            | The sound                   | Every sound and style a picker offers is rated "keep" by Bryan. Nothing distorts when rendered. Styles sit within 3 loudness units of each other.                                            | Sound review page                                                           |
|            | It starts                   | Play makes sound on the first press in every golden-path run, on three browsers, after every deploy.                                                                                         | Golden-path check                                                           |
| **Speed**  | Ready to play               | A daily-five page has Play enabled within 2.5 s on a slowed phone profile, and sound within 0.5 s of the press once loaded (04).                                                             | A test, not a hand-run script                                               |
| **Finish** | The eight friction rules    | Pass on every daily-five and signature tool.                                                                                                                                                 | Script where countable, review for the rest                                 |
|            | Phones                      | No sideways scroll and no cut-off control at 320, 390, 768 and 1440 px, both themes, every template.                                                                                         | Automated sweep in WebKit                                                   |
|            | One vocabulary              | Start/Stop, Next, Tap tempo, Tap the beat.                                                                                                                                                   | A test over the templates                                                   |
|            | Nothing unfinished in sight | No "beta" or "coming later" outside Settings → Beta features.                                                                                                                                | Sweep                                                                       |
| **Yours**  | Continue                    | Reopening shows the last things practiced; one press resumes with the same settings.                                                                                                         | e2e                                                                         |
|            | The log                     | Every practice in any tool appears with its minutes, with nothing for the musician to do.                                                                                                    | e2e                                                                         |
| **Proof**  | Return                      | Of people with a first real practice, the share still practicing in weeks 2 to 4 stops falling and stays above zero. A curve that runs to zero is a novelty; one that flattens is a tool.    | The return measure (Phase 0)                                                |
|            | The circle of five          | Three of five still using it in week 3 without being asked; two named quotes with permission.                                                                                                | Bryan                                                                       |
|            | Teachers                    | Three teacher trials and two repeat assignments within 30 days ([step B2 of the adoption plan](../reaching-musicians/adoption-plan.md#b2)).                                                          | Bryan                                                                       |
| **AI**     | A build arrives             | 95% of build requests end in a saved, running tool (`gen_delivered` over requests).                                                                                                          | Live counters ([A11](../../human-tasks.md#a11))                                |
|            | It looks like ours          | Every AI-made tool has the frame's knobs, pedal actions and pulse with no effort from the model.                                                                                             | By construction (Phase 2)                                                   |

## Five rules that shape the work

1. **A daily five and three signatures get the full bar. The other templates get what is automatic.**
   - Daily five: **Metronome** (Standard Metronome), **Tuner and drone** (Tuner and Drone: Chromatic Tuner and
     Intonation Drone until [round 3](../../archive/plans/tools-and-templates/template-reduction-3.md), 12 December), **Play-along** (Chord Play-Along),
     **Loop a passage** (Loop a Passage: Video Loop Practice and Transcribe by Ear until round 3), **Record and
     loop** (Looper Pedal).
   - Signatures, the things rivals don't do: **Timing Trainer** (silent bars with a measured verdict),
     **Play It as Written** (it reads your playing against the page and waits for you), and **Tab Riff
     Trainer** (Bryan's pick, 11 December).
   - Why these: every instrument uses them every day, they are the heart of the iPhone app (which has no
     builder), and between them they exercise every engine the other templates borrow (clock, pitch, band,
     media, recording).
   - No new template until the daily five pass the bar (Bryan, 11 December).
2. **Professional by construction.** A behaviour that can live in the app's frame or the SDK is built
   there once. The model that writes an AI tool then cannot get it wrong, and 25 templates do not need
   25 fixes. Ranked proposals 1, 2, 5 and 6 are all this kind, which is why they come forward.
3. **Machines listen first, Bryan judges last.** Bryan's ears are the scarcest thing in the project. The
   bench finds what is wrong; Bryan's sittings shrink to what only a person can judge (does it sound
   good, does it feel right in the hands).
4. **Fewer, better** (Bryan, 11 December). A sound, style or page that does not pass leaves the picker or goes behind Beta. A
   short list where everything is right reads as professional; a long list with weak entries reads as a demo.
   Nothing is thrown away: what leaves is kept, as the [retiring rule](../../rules.md#retiring-a-template) says.
5. **The AI changes trusted tools more often than it invents new ones.** "Make it yours" on a tool that
   already works is quick, cheap and hard to get wrong: since edits went on (11 December) a change came back
   in 2.8 s instead of 44 s in the test run, at less than half the cost. Building from nothing stays, as
   the second way in.

## The work

Effort: S is a day or two, M about a week, L several weeks, as in the ranked list. Model: the cheapest
class that can do the task (Haiku, Sonnet, strong); a strong model reviews Sonnet's work before it ships
(Bryan, 11 December). Two tracks can run side by side under the two-session limit: **A** (Phases 0 and 1:
tests, SDK input and sound) and **B** (Phase 2: the frame and template markup). They touch different files.

Check In flight before starting any task. On 11 December the Looper's move waits on the echo-cancel
experiment, group B of the [refactor plan](../code/refactor-plan.md) waits for the iPhone submission, and round 2's
Task 7 waits on Task 11.

### Phase 0: agree, and build the instruments

Nothing a visitor sees changes.

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Done when                                                                                                                                                                                                                                                                                                             | Effort | Model                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------- |
| 0.1 | **Bryan's sitting:** the [nine decisions](#decisions-for-bryan). **Done 11 December.**                                                                                                                                                                                                                                                                                                                                                                                                               | Answered; this file and his list updated.                                                                                                                                                                                                                                                                             | 30 min | Bryan                             |
| 0.2 | **Clock bench.** Run a tool in muted headless Chromium, record what it really sends to the output (an analyser still hears a muted graph; see the handoff's [testing gotchas](../../gotchas/testing.md)), find each click, and report missing, doubled and late clicks. Repeat with the processor slowed and the tab hidden. Covers Standard Metronome, Timing Trainer, Chord Play-Along and the Looper's click.                                                                                | A table of results per tool in a new `docs/features/tools/listening-bench.md`; the run is one command and silent. **Built and merged 11 December:** `npm run listen:clock`, [results](../../features/tools/listening-bench.md#clock).                                                                                                | M      | Strong to design, Sonnet to build |
| 0.3 | **Tuner bench.** Feed recordings straight into the pitch code (vitest, no browser): made-up tones from A0 to C8, then real instruments. The repository already holds several hundred recorded notes of real instruments at known pitches (the band's own samples under `apps/sandbox/public/sounds`). Add room noise, a running click and a phone-microphone filter. True pitch comes from a slow, precise measurement of the same file, since a sample can be out of tune (the clarinet's F#5 was). | Note, octave and cents figures per instrument and register; the worst ten cases listed. **Built and merged 11 December:** `npm run listen:tuner`, [results](../../features/tools/listening-bench.md#tuner).                                                                                                                    | M      | Strong to design, Sonnet to build |
| 0.4 | **Tap and chord benches.** Clicks and claps at known offsets through the onset detector. Triads and sevenths built from the guitar and piano samples through both chord paths.                                                                                                                                                                                                                                                                                                                       | Offset and spread; a per-chord accuracy table. **Built 11 December, on branch `claude/affectionate-snyder-06332e`:** `npm run listen:tap` and `npm run listen:chords`, [tap](../../features/tools/listening-bench.md#tap) and [chord](../../features/tools/listening-bench.md#chords) results.                                          | S–M    | Sonnet                            |
| 0.5 | **Sound review page.** Render every band style and instrument with `lab.render.wav`. A machine checks clipping, loudness and thin tone (the measure that matched what Bryan heard in the three "sine-like" drone instruments). A staff-only page, built like Prompt comparison, plays each clip and takes keep, fix or cut and a note. **Built 11 December** on `claude/gifted-pasteur-f1c728`, waiting for review.                                                                                  | Bryan can rate everything in one sitting on headphones; results are saved.                                                                                                                                                                                                                                            | M      | Sonnet                            |
| 0.6 | **Golden-path check.** After each deploy: each daily-five page on three browsers, press Play, confirm the sound graph runs, press Stop, record the time to ready.                                                                                                                                                                                                                                                                                                                                    | Runs right after every deploy, from `scripts/deploy.mjs` or beside it; a failure is reported in the handoff. **Built 11 December, on the same branch:** `npm run golden-path`; `scripts/deploy.mjs` runs it after an app or sandbox deploy ([rules](../../rules.md#deploying)). First run against live: 21 of 21 passed. | S      | Sonnet                            |
| 0.7 | **Practice time for any tool.** The app already knows when a tool is sounding (the drill timer and wake lock use that signal). Save a session for free play as a routine drill does.                                                                                                                                                                                                                                                                                                                 | Thirty minutes in the metronome is a stored session, signed in or guest. **Live 11 December:** [practice time](../../features/app/practice-time.md).                                                                                                                                                                         | S–M    | Sonnet                            |
| 0.8 | **Return measure and error counters.** Count a return in days 2 to 7 and weeks 2 to 4 after a first real practice ([investigation 05, step 4](../../investigations/05-practice-discovery.md#measurement-plan)), and count tool errors, sound that didn't start and microphone failures. Fixed names, no content, first-party daily counters. Rules deploy before the app (handoff gotcha).                                                                                                              | Counters on Admin → Growth; privacy wording checked. **Wording approved 11 December** ([E23](../../human-tasks.md#e23)) and in the privacy policy ([the check](#decision-5-the-privacy-check-task-08-11-december)); the counters are built ([what was built](#what-was-built-12-december)), waiting for review.                                                                      | S      | Sonnet; decision 5                |
| 0.9 | **Speed as a test.** Turn `scripts/checks/speed/measure-home-js.mjs` into a check with a budget, and add time-to-ready for the daily-five pages.                                                                                                                                                                                                                                                                                                                                                                  | Fails when the budget is passed. **Merged 11 December** (checks only, not part of a deploy): `npm run speed:home` and `npm run speed:ready` ([how, and today's numbers](../code/performance-next.md#speed-as-a-test-11-december-task-09-of-the-professional-tool-plan)).                                                      | S      | Haiku or Sonnet                   |

### Phase 1: trust

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                         | Done when                                                                                                                                                                                                                                                                                                                                                                                         | Effort              | Model              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------ |
| 1.1 | **Fix what the benches find, worst first.** Places to look first, none confirmed as faults: the clock runs on Tone's transport with its default look-ahead; nothing on the master output stops clipping when a band, a click and a drone add up; `lab.mic` always takes the default input, so a player with an audio interface can't choose it; the tuner at the ends of the range and with a click running. | The Trust rows of the bar pass on the bench. Each fix keeps its bench case as a regression test. **Tuner part in progress 11 December** on `claude/lucid-gauss-a67699` (session "Fix the tuner and the sound samples", which Bryan asked for: a fix in `pitch.ts` and 51 retuned samples). Ask the orchestrator before starting other work on the tuner, the samples or `packages/sdk/src/input`. | M–L                 | Strong             |
| 1.2 | **Sound review, round 1.** Bryan rates. "Cut" leaves the picker. "Fix" goes back to [band sound](../../features/tools/band-sound.md). The 22 fixes and the Pad cut shipped (`b3fe4f0e`, [history](../../archive/plans/tools-and-templates/sound-fixes-round-1.md)). | Every sound on offer is a "keep". Left: Bryan re-rates the changed clips. | 30–45 min, then S–M | Bryan, then strong |
| 1.3 | **One real-device sitting**, scripted from the bench results: the daily five on an iPhone and an Android phone, a real instrument into the tuner, a USB keyboard, an audio interface. It replaces the matching parts of C1, C3 and C4, which shrink because the bench has already answered what a machine can.                                                                                               | Ticked on Bryan's list; each failure is a bench case.                                                                                                                                                                                                                                                                                                                                             | 1 h                 | Bryan              |
| 1.4 | **Chord chart.** The engine shipped with [template reduction Task 11](../../archive/plans/tools-and-templates/template-reduction.md): majmin 85.6% → 97.2% on the synthetic set, 12 of 12 charted. | Bryan's own marked recordings (C4). Until those pass, the chart is a strong first guess. | M                   | Strong             |

### Phase 2: finish and speed

| #   | Task                                                                                                                                                                                                                                                                                                                                                                 | Done when                                                                                                                                               | Effort         | Model                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------------------------------- |
| 2.1 | **The frame wave.** Ranked proposals 1 (pedal and key actions: next, previous, start/stop reach the tool wherever focus is), 2 (the main knobs drawn by the app beside every tool, with the friction review's shared "More options" for the rest) and 5 (a pulse: flash at the screen edge, vibration where the phone allows). Add a visible list of shortcuts.      | The daily five and signatures use all three; an AI-made tool gets them with no extra code. SDK names regenerated, sandbox and Worker deployed together. | M–L            | Strong for the protocol, Sonnet for adoption |
| 2.2 | **Friction leftovers** on the daily five and signatures first: [S5, S9, S10 and the ten patterns](../../archive/plans/tools-and-templates/friction-review-leftovers.md#5-patterns-across-the-tools). Then Templates T1–T4 and Community C1–C5.                                                                                                                                                                         | The eight rules hold on each.                                                                                                                           | M              | Sonnet                                       |
| 2.3 | **One vocabulary**, with a test that fails on any other start or next verb in a template.                                                                                                                                                                                                                                                                            | Test green.                                                                                                                                             | S              | Haiku or Sonnet                              |
| 2.4 | **Phone sweep.** Automated overflow and cut-off check for every template in WebKit at four widths. Fix what it finds, starting with the two known ones: the video panel taller than the screen, and Staff Reader's chords 12 to 22 px too wide.                                                                                                                      | Sweep green; it runs with the browser tests.                                                                                                            | M              | Sonnet                                       |
| 2.5 | **Meet the speed budget** for the daily five: load the default sound's samples first and the rest later, and do item 5 of [faster loading](../code/performance-next.md) (measure zod and the sandbox bundle before changing them).                                                                                                                                           | Phase 0.9's test passes.                                                                                                                                | M              | Strong                                       |
| 2.6 | **Essentials first.** The daily five lead the Library, Templates and the phone app's first screen. The home page leads with "start practicing now" and the daily five, the build box comes second ("Need something specific? Describe it."), and the page title changes to match (decision 3). The lesson-to-routine story moves to its guide and the teacher pilot. | A new visitor reaches a playing metronome in one press.                                                                                                 | S–M            | Sonnet                                       |
| 2.7 | **Readable from the music stand.** A large-display setting for tempo, chord and note name, checked at a metre from a phone.                                                                                                                                                                                                                                          | On in the daily five.                                                                                                                                   | S–M            | Sonnet                                       |
| 2.8 | **Accessibility as a test.** An automated check on the app's pages, then the VoiceOver sitting (C6) for the daily five only.                                                                                                                                                                                                                                         | Check green; C6 ticked for the five.                                                                                                                    | S, then 30 min | Sonnet, then Bryan                           |
| 2.9 | **Hide the unfinished.** "Membership … Coming later" and anything else the sweep finds.                                                                                                                                                                                                                                                                              | Nothing unfinished outside Settings → Beta features.                                                                                                    | S              | Haiku or Sonnet                              |

### Phase 3: yours

| #   | Task                                                                                                                                                                                                                                                                                                                    | Done when                                                                                                                | Effort | Model  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------ | ------ |
| 3.1 | **Setups.** "Save this setup" on any tool, with a name ("Étude 3 · 7/8 at 100"). It keeps the tool's settings and saved state, appears on the Library, and its link opens the same setup for someone else. "Link with settings" exists on tool pages today; this adds a name, a saved list, and the tool's saved state. | A teacher can send a named setup; a player has their own list.                                                           | M      | Strong |
| 3.2 | **Continue.** The top of the Library, for anyone who has practiced before, is the last few setups and tools, one press from sound ([friction L6](../../archive/plans/tools-and-templates/friction-review-leftovers.md#2-library-home)).                                                                                                                                   | The Yours rows of the bar pass.                                                                                          | S      | Sonnet |
| 3.3 | **Declined by Bryan, 29 December 2026.** **The log that writes itself.** From the sessions of 0.7 and what tools already report through `lab.result`: today and this week, minutes per day and per tool, the tempo reached, accuracy where a tool reports it (ranked proposal 15). It lives on the Library, not behind the Calendar beta (decision 4).           | A week of practice reads back correctly with nothing entered by hand.                                                    | M      | Strong |
| 3.4 | **Not offered: it needed 3.3, which Bryan declined.** **Share the week.** One link or one printed page for a teacher, on the recap and signed-code machinery that exists.                                                                                                                                                                                                     | A teacher sees what the student chose to send.                                                                           | S–M    | Sonnet |
| 3.5 | **Sound with the screen locked, in the phone app** (decision 6), once App Review has approved the app: the metronome, drone and play-along keep playing when the screen locks or dims, with lock-screen controls. Reminders and MIDI keyboards were not chosen (Phase 4).                                               | On Bryan's iPhone, a running metronome keeps time for ten minutes with the screen locked and stops from the lock screen. | M      | Strong |
| 3.6 | **Forgiving streaks** (ranked proposal 22), only after the log has run for two weeks and Bryan has looked at it. Off unless he wants it on.                                                                                                                                                                             | Bryan's call.                                                                                                            | M      | Sonnet |

### Phase 4: depth, on request

One item per daily-five tool at a time, picked by what the circle of five asks for. This list is a menu, not a queue.

| Tool            | Candidates                                                                                                                                                                                                                                                                                                  |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Metronome       | A spoken count; per-beat loudness; tempo lists come free with setups.                                                                                                                                                                                                                                       |
| Tuner and drone | A report after a session (average cents per note, steadiness); the tuner beside a running click or drone; choosing the input.                                                                                                                                                                               |
| Play-along      | "My tunes"; reading the chart files players already own (iReal Pro's export: check its format and licence first, as the [score sources rule](../../gotchas/scores-and-tabs.md) requires); a transposed chart for B♭ and E♭ instruments; a new key each chorus; fills and endings (ranked proposal 26). |
| Loop a passage  | Round 2's Task 7 (built in round 3, 12 December: Loop a Passage), then the saved audio library (ranked proposal 9), then bars on a recording (10).                                                                                                                                                                                                          |
| Record and loop | Layers that are still there tomorrow (they are memory-only today); each layer saved as its own file.                                                                                                                                                                                                        |
| Phone app       | One daily reminder (ranked proposal 12); MIDI keyboards. Neither was chosen on 11 December; ask again once 3.5 is out.                                                                                                                                                                                      |

### Phase 5: the AI at the same bar

Mostly existing plans. This plan only sets their order.

| #   | Task                                                                                                                                                          | Where                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 5.1 | Cheaper and faster builds: steps 1 to 4 are on (11 December), edits included. Left there: a week of watching Build usage, then step 5. Not this plan's files. | [Plan](../ai-and-money/ai-build-cost-and-speed.md#status-11-december)                            |
| 5.2 | **"Make it yours" on every open tool** (ranked proposal 21), as the first way in to the AI. Edits make a small change quick and cheap.                        | [Community, changing tools](../../proposals/practice-and-lessons/community-and-social.md#changing-tools) |
| 5.3 | Read the live delivered rate, and grow the acceptance cases from 6 to about 20, drawn from real change requests to the daily five.                            | [Build failures](../ai-and-money/build-reliability.md), [A11](../../human-tasks.md#a11)             |
| 5.4 | Say what is checked: templates are "made and tested by Practice Lab"; AI-made and Community tools are not, and say so.                                        | [Age labels](../../archive/plans/phone-apps/app-store-age-labels.md) shipped (option A). It is the nearest existing piece              |
| 5.5 | Named stages with Cancel during a build (ranked proposal 30).                                                                                                 | [Workshop](../../proposals/ai-and-money/workshop-and-ai-generation.md#during-and-after-a-build)  |

### Phase 6: proof, then reach

| #   | Task                                                                                                                                                                                                                                        | Done when                                           | Who                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------- |
| 6.1 | **The circle of five.** Five players and teachers Bryan knows use it for three weeks. One short check-in a week. What they report is fixed within days and they are told. Recruiting starts during Phase 1 so they arrive as Phase 2 lands. | The Proof rows of the bar.                          | Bryan; sessions fix |
| 6.2 | **"How accurate is it?"** on About: the bench's numbers in plain words. No rival publishes theirs.                                                                                                                                          | Live, and updated by the bench.                     | Sonnet              |
| 6.3 | **"What's new"** for visitors, from the admin change log that exists.                                                                                                                                                                       | A dated public page.                                | Sonnet              |
| 6.4 | **The teacher pilot** is [step B2 of the adoption plan](../reaching-musicians/adoption-plan.md#b2), with setups as the assignment.                                                                                                                             | Its own exit: three trials, two repeat assignments. | Bryan               |
| 6.5 | **Ads and outreach.** Ads stay off. Everything else is in the [adoption plan](../reaching-musicians/adoption-plan.md), reopened 29 December.                                                                                                    |                                                     | Bryan               |

## What waits

Good ideas that do not make the product more dependable, so they stay where they are in the ranked list:
teacher assignments with grading (7), spectrum and tone features (3), drum-hit classification (23), MIDI
clock and output (24, 25), a clock that follows the player (34), video takes (35), tools shown to both
people in a lesson (36), leaderboards (38), stem separation (39), the Open Music Theory drills (33), a Pro
subscription (37), reminders (12) and MIDI keyboards in the phone app (not chosen 11 December), Android, and any new template. Lesson context in routines (4) waits for Phase 3, since
it needs routines to be somewhere people can find.

Nothing here delays the iPhone submission ([A24](../../human-tasks.md#a24)). Native changes wait for approval.

Nothing in Phases 0 to 3 spends money: no paid AI runs, no ads, no purchases.

## Decisions for Bryan

Answered by Bryan on 11 December, in a form. Each line gives the question, what was recommended, and his answer.

1. **Who it is for and the promise.** Recommended: [as written](#who-it-is-for-and-the-promise). **Agreed.**
2. **The daily five and the signatures.** Recommended: as listed, with Tab Riff Trainer or Trade Fours as the third signature. **As listed, with Tab Riff Trainer.**
3. **The front door.** Recommended: the home page leads with "start practicing now" and the daily five, the build box second, and the page title changes to match. **Practice first, title included.** This replaces his 10 December call that the homepage copy stays, and decides the one job of the [home page plan](../../archive/plans/tools-and-templates/home-page-simplification.md) (F11 on his list).
4. **Where practice history lives.** Recommended: Continue and the log on the Library for everyone; Calendar, Lessons and the rest stay Beta. **On the Library.** 29 December: Continue stays, and Bryan declined the log (3.3).
5. **Two small counters** (return visits, errors; fixed names, no content, first-party). Recommended: yes, after a privacy check. **Yes, after a session checks the privacy wording.**
6. **The phone app after approval.** Recommended: sound with the screen locked, one daily reminder and MIDI keyboards, in that order. **Sound with the screen locked only** (task 3.5). Reminders and MIDI wait (Phase 4).
7. **Fewer, better.** Recommended: a sound or style rated "cut" leaves the picker, and no new template until the daily five pass. **Both.**
8. **The circle.** Recommended: ten players and teachers for three weeks. **Fewer: five.** The proof target is three of five still using it in week 3, and two named quotes.
9. **The gate for reach.** Recommended: ads and outreach restart when the scoreboard is green. **"Not for another few weeks after the app is greatly improved."**

### Decision 5, the privacy check (task 0.8, 11 December)

Decision 5 said yes to the two counters **after a session checks the privacy wording**. The check, against
`apps/web/src/legal/messages.ts` (the privacy policy's "Usage counts" bullet) on `7b000e8e`:

- **What it says today:** "the live site records anonymous daily totals, such as how many visits came from search,
  how many tools were opened, and how many practice sessions were finished. These counts have no account ids,
  email addresses or text." It is open-ended ("such as") and what it promises stays true for the new counters:
  fixed names, no ids, no text.
- **What it does not say, so it does not cover the counters as they are:** (1) nothing about failures: a tool
  that errors, a sound that did not start, a microphone that could not be opened; (2) nothing about counting
  people who come back. That needs the browser to keep two dates on the device (the day of the first practice
  and the last day it was counted), a small stored marker that the existing counters never need (they use only
  a per-tab flag). The marker never leaves the device and identifies no one, but a reader would not expect it.
  `legal/messages.test.ts` has no sentence about usage counts.
- **So the counter code is not built.** Nothing in `analytics.ts`, `firestore.rules` or Admin → Growth changed.
  The orchestrator relays this to Bryan ([E23](../../human-tasks.md#e23)).
- **Bryan approved the replacement below on 11 December** ("Yes, add it"). It is the privacy policy's "Usage counts"
  bullet from then on (`apps/web/src/legal/messages.ts`, "Last updated" 11 December), pinned by a test in
  `legal/messages.test.ts`. The counters below can now be built; when they are, check them against that test.

**Proposed replacement for that bullet** (the only change; Bryan's OK, then a test that pins it, as batch 7 did):

> **Usage counts:** the live site records anonymous daily totals, such as how many visits came from search, how many
> tools were opened, how many practice sessions were finished, how often a tool shows an error, a sound doesn't
> start or the microphone can't be opened, and how many people come back to practice in the days and weeks after
> their first practice. To count people coming back, your browser keeps two dates on your device (the day you first
> practiced and the last day it counted you); they are not sent to us and are not tied to an account. These counts
> have no account ids, email addresses or text.

**Ready to build** (Bryan agreed 11 December; a short session; rules deploy before the app):

- Counters, fixed names: `practice_first`, `practice_return_d2_7` and `practice_return_w2_4` (each added at most once per
  browser: a return is counted the first time a practice day falls on days 2 to 7, or on days 8 to 28, after the
  first one; day 0 is the first practice, as [investigation 05, step 4](../../investigations/05-practice-discovery.md#measurement-plan)
  defines it), `tool_error`, `sound_not_started` and `mic_failed`. Add each to `COUNTERS` in `services/analytics/analytics.ts`
  with a cap, and to the `hasOnly` list of `analytics/{day}` in `firestore.rules`, then run the rules tests.
- A "real practice" is a free-play sitting that reaches the 60-second minimum ([practice time](../../features/app/practice-time.md))
  or a saved routine session with at least 60 seconds. The two dates live in one `localStorage` key.
- Hooks: tool errors from the frame's `error` events and failed statuses (`ToolFrame.tsx`), the microphone from
  `input-blocked` and failed opens; "sound that didn't start" needs a look at `packages/sdk/src/sound/sound-recovery.ts` (it may need a
  new protocol message, which ships the sandbox and the app together).
- Admin → Growth (`admin/money/Analytics.tsx`): the new counters beside the existing ones, and the cohort rate
  (`practice_return_*` over `practice_first`).

#### What was built (12 December)

The outline above, on the live website only (local development, tests and the phone apps count nothing):

- `services/analytics/practice-days.ts` keeps the two dates under `practice-lab:practice-days` (the musician's own
  calendar days). A real practice is a free-play sitting of a minute (`tool/practice/use-free-play.ts`) or a saved
  routine session with at least 60 seconds.
- Every failure kind is counted at most once per run of a tool (once per visit to `/audio`), and not in
  the Workshop or the admin labs (`failuresOfOneRun` in `services/analytics/failures.ts`).
- `tool_error`: an error from the tool's frame, or the frame stopped.
- `sound_not_started`: a new sandbox message, `sound-failed`, sent when `lab.sound.unlock()` gives up (a
  context that never starts, even fresh). It does **not** count a first Play that hangs silently: before
  sound has ever run, unlock waits as long as the browser makes it and never throws. A tool that doesn't
  catch the rejection also shows a `tool_error` (an unhandled promise) for the same press.
- `mic_failed`: the microphone couldn't be opened (none, busy, broken, no getUserMedia) for a tool's
  listening, the looper, takes, the record-input check or the `/audio` page. A refusal by the musician or
  the phone (`NotAllowedError`, `isMicBlocked`) is not a failure: it goes to `mic_denied`, listed apart.
  Live lessons are not counted.
- Admin → Growth lists them. The return rates divide the last 30 days' returns by those days' first
  practices, so they are rough, not a cohort's. Two more ways they read wrong:
  - **Safari deletes script-written storage after 7 days without a visit** (WebKit's tracking prevention;
    every iPhone browser is WebKit). A musician back after more than a week then has no dates and counts as
    a new first practice: days 8 to 28 read low and first practices read high.
  - **First practices are high for the first few weeks after release** (12 December onward): every browser
    that already practiced has no dates yet and starts over.
- `firestore.rules` now works out only the counters a write changes. Before this, on a day holding all 20
  counters a write changing more than two passed Firestore's 1,000-expression limit and was refused
  (measured in the emulator). The rules test writes a 20-counter batch to a full day.

Not checked: a count arriving in the live database, and a real phone.

## What it needs from Bryan

| When             | What                                                | Time                            |
| ---------------- | --------------------------------------------------- | ------------------------------- |
| Done 11 December | The nine decisions                                  | 30 min                          |
| Phase 1          | The sound review (replaces most of C3)              | 30–45 min                       |
| Phase 1          | One real-device sitting (the trimmed C1, C3 and C4) | 1 h                             |
| Phase 2          | VoiceOver on the daily five (the trimmed C6)        | 30 min                          |
| Phases 1–6       | The circle of five                                  | 15 min a week, plus asking them |

## How we will know it worked

No baseline exists today for any of these. Phase 0 builds them, and the first reading is the baseline.

- **Return:** of people with a first real practice, how many practice again in days 2 to 7 and weeks 2 to 4.
- **Depth:** minutes on a practicing day, from the log.
- **Habit:** days practiced a week among people who came back.
- **Teachers:** repeat assignments.
- **The AI:** the delivered rate, and how much of the AI's use is changing a tool that already works.

## Risks

- **Chasing the specialists never ends.** The bar is fixed and short. Depth comes only from Phase 4's menu, one item at a time, at the circle's request.
- **A machine's ear is not a musician's.** Ears win. The bench is tuned on cases Bryan has already judged, and each sitting's surprises become bench cases.
- **The web can't do everything on a phone:** sound with the screen locked, vibration on an iPhone, reminders. The app carries those, and a tool says so instead of failing quietly.
- **Many sessions shipping many times a day can break the daily five.** The golden-path check runs after every deploy, and the bench runs with the tests.
- **Narrowing the front could lose the teacher story.** It is moved, not removed, and Phase 6 tests it with real teachers.
- **The bench costs a week before anything looks different.** That is the point of it: today nobody, person or session, can say whether the tuner is right.

## Scoreboard

**A snapshot of 11 December**, the baseline the later work is measured against. Newer figures are in the
[listening bench](../../features/tools/listening-bench.md) and [faster loading](../code/performance-next.md). "Not measured" is a state, not a pass.

|                  | Today (11 December)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Target              |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Trust: click     | Meets the bar in a [listening bench](../../features/tools/listening-bench.md#clock) run (0.2): Standard Metronome, Timing Trainer, Chord Play-Along and the Looper's click, 10 minutes each plain, slowed about 3× and slowed with a hidden minute: 0 missing, doubled or extra in 10,200 clicks, every gap within 0.04 ms. Not yet measured: Chrome's own background-tab throttling (headless can't hide a tab), real devices (1.3).                                                                                                                                                                                                                                                                                     | [The bar](#the-bar) |
| Trust: tuner     | [Listening bench](../../features/tools/listening-bench.md#tuner-after-the-fixes-11-december-2026) (0.3), all 546 recorded notes of 30 instruments, after the 11 December fixes (detector and samples, branch `claude/lucid-gauss-a67699`): right note 99.8% clean, 99.1% with a click running, 99.6% phone mic, 99.6% room noise (bar 99%, met; baseline 94.3 to 94.7%); octave slips 0.15%, 0.63%, 0.25%, 0.27% (bar 0.5%: missed only with a click); median 0.7 to 0.9¢ (bar 2¢, met). Organ samples now sound at their key, the out-of-tune samples are retuned (Bryan to listen). Left: click octave slips; piano A0 reads 13¢ sharp; piano C8 and phone-mic A0/C1 give no reading; cello and strings wander 5 to 6¢. |                     |
| Trust: sound     | Bryan has heard and approved the band players' clips and three orchestral sounds (handoff log, 11 December). For most of the styles, the effects and the other instruments there is no record of anyone listening.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |                     |
| Trust: it starts | Golden-path check (0.6, on a branch until merged), 11 December on app 12343cf: all 21 daily-five runs passed on the live site in Chromium, WebKit and Firefox, Play ready in 0.6 to 1.1 s (a fast Mac, not slowed), and each tool of our own sounded or played on the first press. YouTube's video sometimes starts on the second press, and did not start in headless WebKit, so it was not checked there. Signed out, desktop only.                                                                                                                                                                                                                                                                            |                     |
| Trust: tap       | [Listening bench](../../features/tools/listening-bench.md#tap) (0.4): offset 95th percentile 19 ms in a quiet room over seven sounds (bar 5 ms). Clicks, claves and a made clap are within 2 ms; the kit's clap and rim miss by 19 to 24 ms; 28% of taps go unheard over a running click. Phone not measured.                                                                                                                                                                                                                                                                                                                                                                                                             |                     |
| Trust: chords    | [Listening bench](../../features/tools/listening-bench.md#chords) (0.4), 432 chords built from the band's samples. A recording's chord chart is right on 86% (root 99.5%), with most major 7ths read as plain major. The live microphone path (Chord Change Minute) is right on 21% of readings: guitar overtones are read as extra notes. No target set yet.                                                                                                                                                                                                                                                                                                                                                             |                     |
| Speed            | Measured 11 December (`npm run speed:home`, `npm run speed:ready`; both fail, as designed). Homepage JavaScript **358.5 KiB** Brotli against 300. Time to ready on a slowed phone (Slow 4G, 4x CPU): **5.5 to 5.7 s** on all seven daily-five pages against 2.5 s, with about 900 KiB moved before the first button works. One Mac, no real phone; sound within 0.5 s of the press not measured. [Numbers](../code/performance-next.md#speed-as-a-test-11-december-task-09-of-the-professional-tool-plan)                                                                                                                                                                                                                |                     |
| Finish           | Friction leftovers open; two known phone overflows; no vocabulary or accessibility test.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |                     |
| Yours            | Sessions and a last-7-days line for routines only, behind the Calendar beta. The Library shows when a tool was last opened. Free practice is now saved as sessions (0.7, 11 December, on a branch) but nothing shows it yet: no Continue, no log (3.3).                                                                                                                                                                                                                                                                                                                                                                                                                                                          |                     |
| Proof            | No return measure yet: the counters' privacy wording is approved and in the policy ([E23](../../human-tasks.md#e23)); the counters are not built. No named users.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |                     |
| AI               | Live delivered rate not read. 6 acceptance cases. In the test runs 12 of 18, then 7 of 12, new tools ran clean the first time. Edits on since 11 December.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |                     |
