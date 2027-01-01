# Practice time for any tool

Built 11 December 2026 (professional tool plan, task 0.7). Before this, practice time was kept only when a
routine was played (`PlayRoutinePage.tsx`), and routines sit behind the Calendar beta, so thirty minutes in the
metronome left no record but "last opened". Now the time a tool is sounding or listening is kept as a session
record, for a guest (on the device) and for a signed-in account (synced), with nothing for the musician to press.
**Showing it is task 3.3 (the log), not this.**

## How it works

- `ToolFrame` already tells its page when the tool starts and stops making music: its clock, a microphone or
  MIDI input, a media or video player (reported once on start and again on stop), and every sound it plays
  (reported at most once a second, never followed by a stop). The drill timer and the screen wake lock read the
  same signal. `onActivity(change, source?)` now passes `"sound"` for the second kind.
- `tool/practice/use-free-play.ts` gives the page a handler for `onActivity` and counts with
  `services/practice/free-play.ts` (a plain object with an injected clock, tested in `free-play.test.ts`).
- It is on the three pages where a tool is played on its own: a template's public page
  (`/practice/:slug`, `PracticePage`), a tool's own page (`/t/:id`, `/templates/:file`, `ToolPage`) and a
  Community tool's page (`CommunityToolPage`). Not on the Workshop (building, not practising), the About page's
  demo, the tuner popup, the admin labs, or **a routine drill**.
- The record goes to the same `sessions` store as a routine's session (IndexedDB `practice-lab-sessions` for a
  guest, `users/{uid}/sessions/{id}` signed in; the rules need no change, they don't list keys).

## The rules (decided 11 December)

| Question          | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What counts       | Time with the tool **sounding or listening**: a running clock, an open microphone or MIDI input, a playing media or video player. A tool that only makes sounds on request (a keyboard, a quiz) counts the gaps between its sounds when they are 30 s or less apart; a longer silence counts for nothing. A sound while a clock already runs is not added twice.                                                                                                                                                                                                    |
| Minimum           | **60 seconds** of that time in a sitting. Under it nothing is saved (opening a tool to hear what it does is not practice). From the minute on, the record is saved, then saved again as it grows.                                                                                                                                                                                                                                                                                                                                                                   |
| Pauses            | A stop (the musician presses Stop, or a setting restarts the tool) holds the count; playing again carries on **in the same record**. Stopped time is never counted.                                                                                                                                                                                                                                                                                                                                                                                                 |
| A sitting         | One record per sitting. A quiet stretch of **15 minutes** with nothing counted ends it; the next sound starts a new record. A tab left open all day makes several records, not one from morning to night. **A sitting counts at most 3 hours.** At the cap the count stops and the record is saved as it is, so a metronome left running overnight in a visible tab is 3 hours, not 8. A clock still running past the cap counts nothing more and does not start another sitting; stopping it and playing again does.                                               |
| A hidden tab      | It **keeps counting for up to 10 minutes** at a time (a click or backing track goes on while the music is read in another tab or app), then holds until the tab is shown again. A phone that silences a hidden page without telling the tool is covered by the same limit. Hidden for more than 25 minutes in all, coming back starts a new record.                                                                                                                                                                                                                 |
| A device asleep   | A laptop closed with a tool playing counts **nothing** for the sleep: the page looks at the clock every minute, and more than 3 minutes between two looks on a page that shows is time nobody played. |
| A drone | Counts while it sounds, by the rules of a click, as nobody need be playing (31 December): 10 minutes in a hidden tab, 3 hours at most, and no new sitting until something is played or the drone is started again. |
| A routine drill   | **Not counted twice.** A routine drill is counted only in its routine's session (its seconds, as before). The routine player never uses the free-play hook, and a test pins that a played routine leaves exactly one record, with no `freePlay`. Since 16 December (C-5) a running drill has the same guards: a hidden page counts 10 minutes at a time, a drill kept going only by its tool's sounds counts until 30 s after the last one ("Paused until the tool plays again"), unless the musician pressed Start drill or Resume, and a drill counts at most 3 hours (`services/practice/drill-timer.ts`).                                                                                                                                                                                                                                                                                                                    |
| When it is saved  | At each Stop, when the tab is hidden, on `pagehide`, when leaving the page, and every 3 minutes while a tool keeps playing (about ten writes for thirty minutes). A save counts as done only when the store says so: one that fails is dropped without a word and the sitting stays unsaved, so the next save (a stop, hiding the tab, the 3-minute tick) writes it again even if no time was added; it never gets in the way of the musician. A failure at the very last save, when the page is closing, loses what came since the previous one (up to 3 minutes). |
| Not sent anywhere | No analytics, no `profiles.practiced`, no change to the daily counters: those are 0.8's own, with their own names.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## The record

A session record with no routine: `routineId: ""`, `routineTitle` the tool's title, `drills: []`, and

```ts
freePlay: { tool: "template:<file>" | "tool:<id>" | "community:<id>", title: string, seconds: number }
```

`startedAt` is the first sound of the sitting, `endedAt` the end of the last counted second. Everything that
reads sessions as routine history takes `routineSessions(list)` (`services/practice/routines/routines.ts`) so a free-play record
never shows up as a routine: the Calendar (so a metronome sitting doesn't end its "first visit" state or count
towards "Practiced N of the last 7 days"), the routines list's "Last time", the planner's context (what is
sent to the AI) and spaced review. The Admin session counts (Usage, Accounts, an account's page) count every session record, so they are labelled "routines and free play"; they can't tell the two apart without a new Firestore index. The log (3.3) reads all of them. Backups, restore, moving guest data into an
account and deleting everything carry free-play records because they are sessions.

## Counting returns

On the live website, a sitting of a minute or more, or a saved routine session with at least 60 seconds, is
a "real practice". The browser keeps the day of the first one and the last day it was counted
(`services/analytics/practice-days.ts`), and adds to an anonymous daily total the first time it practices again on
days 2 to 7, and on days 8 to 28. Safari deletes these dates after 7 days without a visit, so a return
after more than a week can count as a new first practice. See [the plan](../../plans/product/professional-tool.md#what-was-built-12-december).

## Where it shows (U1, 17 December)

A tool card says "Practiced {when}" only from this record: the end of the latest free-play sitting for that tool
(`services/practice/practiced.ts`, read by `library/your-tools/useLastPracticed.ts`). A tool that was only opened says "Opened {when}",
from the list of opened tools (`services/tools/recent.ts`), and a public practice page is added to that list only after
its tool has loaded. The Library, Your tools and Templates cards all use `lastUse()`.

## Known limits

- Two tabs playing at once add up (nothing joins them).
- An open microphone with nobody playing counts while the page is in front (a tuner left listening).
- The tuner popup inside another tool is not counted by itself.
- A signed-in musician's record made as a guest, mid-sitting, is saved from then on to the account under the same id.
