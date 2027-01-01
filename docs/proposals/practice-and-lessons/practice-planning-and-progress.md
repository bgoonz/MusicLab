# Practice planning and progress

> **11 December 2026.** Review is FSRS (`lab.spaced`), not Leitner boxes. Downloading a practice as `.ics` is built. Reminders beyond that file, and forgiving streaks, are still open.


Proposals for how musicians plan practice and see progress in the app: routines, the calendar and
planner, recaps, streaks, statistics and reminders. Shipped so far: routines with preset settings and
time targets, recaps, `lab.review` of misses with Leitner boxes and due dates (3 December, deployed in
`7196b9b`), the calendar (week, month and agenda views, rest days), and the AI planner. Repertoire pages were built and then removed (1 December).

Sources: [platform ideas](../../archive/ideation/ideas.md) (P), [roadmap](../../archive/records/roadmap.md) (R),
[Apple design report](../../archive/ideation/reports/Apple%20intuitive%20design%20principles.md) (A),
[practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[admin and settings](../../archive/ideation/admin-and-settings.md) (AS). Status: **Open** unless marked.

## Routines and the calendar

- **Empty Calendar built around one button** (A, fix 5): **shipped 3 December**. "Today", then a large **Start the 10-minute
  warm-up**, then a short "Plan this week" row (tap a routine, then a day). Hide the stat tiles until
  the first session; after that, one line ("Practised 1 of the last 7 days").
- **Drill timer starts with the music** (A, fix 6): **shipped 3 December**; see
  [tool data and the bridge](../sdk/sdk-tool-data-and-host-bridge.md).
- **A practice pill** (A, bet 6): when the musician leaves Play mid-routine, a small pill shows the
  drill, time left and Next everywhere in the app.
- **Undo replan** (A, bet 6): after the planner changes the calendar, offer Undo and highlight what moved.
- **Today's Practice, Review what you missed, Lesson notes → practice pack** (P1–3): **shipped**
  (phases 8, 9, 12).

## Streaks and statistics

- **Forgiving streaks** (A, bet 4): two rings instead of three tiles, one with a deliberately low bar
  ("picked up the instrument", any 2 minutes) and one for minutes against today's target; per-weekday
  targets the planner can propose; planned rest days keep the streak; a pause for a day, a week or a
  set period; and a warning when this week is far above the usual 4-week average (strain, tendinitis).
- **Practice statistics** (S; ToneGym, Modacity, Soundbrenner): total time, time per tool and skill,
  and levels by skill from `lab.result`. The proposed plans put "recent" history on Free and full
  history on Pro ([billing and plans](../ai-and-money/billing-and-plans.md)).
- **Personal benchmarks** (P6, R backlog): the same short assessment every few weeks, compared under
  the same conditions. Removed with Repertoire; the roadmap says benchmarks could return inside tools.
  A seeded assessment (`lab.random.seeded`) plus `lab.result` measurements is enough to build one.

## Reminders and notifications (8 surveyed tools)

Modacity, Andante, Vivid Practice, My Music Staff and the metronome apps remind musicians to practise
or tell a teacher a student practised.

- **Practice reminders** (AS, notifications): a daily reminder at a chosen time, by web push (needs a
  service worker and the musician's permission; iOS only for a site added to the home screen) or email.
- **Weekly summary** (AS): what you practised, streaks, what to review. Needs a scheduled job and an
  email service.
- **Calendar export:** an `.ics` file of planned routines, so reminders come from the musician's own
  calendar with no push setup. The cheapest first step, and item 2 of the [easy leftovers plan](../../archive/plans/code/easy-wins.md).

## Repertoire

- **My Repertoire** (P5): **removed 1 December** (decision 23). If pieces come back, start from the
  saved audio library ([media and recording](../sdk/sdk-media-and-recording.md)), whose recordings already
  carry sections and takes.
