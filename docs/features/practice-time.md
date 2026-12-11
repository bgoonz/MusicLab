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
- `tool/use-free-play.ts` gives the page a handler for `onActivity` and counts with
  `services/free-play.ts` (a plain object with an injected clock, tested in `free-play.test.ts`).
- It is on the three pages where a tool is played on its own: a template's public page
  (`/practice/:slug`, `PracticePage`), a tool's own page (`/t/:id`, `/templates/:file`, `ToolPage`) and a
  Community tool's page (`CommunityToolPage`). Not on the Workshop (building, not practising), the About page's
  demo, the tuner popup, the admin labs, or **a routine drill**.
- The record goes to the same `sessions` store as a routine's session (IndexedDB `practice-lab-sessions` for a
  guest, `users/{uid}/sessions/{id}` signed in; the rules need no change, they don't list keys).

## The rules (decided 11 December)

| Question          | Rule                                                                                                                                                                                                                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What counts       | Time with the tool **sounding or listening**: a running clock, an open microphone or MIDI input, a playing media or video player. A tool that only makes sounds on request (a keyboard, a quiz) counts the gaps between its sounds when they are 30 s or less apart; a longer silence counts for nothing. A sound while a clock already runs is not added twice. |
| Minimum           | **60 seconds** of that time in a sitting. Under it nothing is saved (opening a tool to hear what it does is not practice). From the minute on, the record is saved, then saved again as it grows.                                                                                                                                                                |
| Pauses            | A stop (the musician presses Stop, or a setting restarts the tool) holds the count; playing again carries on **in the same record**. Stopped time is never counted.                                                                                                                                                                                              |
| A sitting         | One record per sitting. A quiet stretch of **15 minutes** with nothing counted ends it; the next sound starts a new record. A tab left open all day makes several records, not one from morning to night.                                                                                                                                                        |
| A hidden tab      | It **keeps counting for up to 10 minutes** at a time (a click or backing track goes on while the music is read in another tab or app), then holds until the tab is shown again. A phone that silences a hidden page without telling the tool is covered by the same limit. Hidden for more than 25 minutes in all, coming back starts a new record.              |
| A routine drill   | **Not counted twice.** A routine drill is counted only in its routine's session (its seconds, as before). The routine player never uses the free-play hook, and a test pins that a played routine leaves exactly one record, with no `freePlay`.                                                                                                                 |
| When it is saved  | At each Stop, when the tab is hidden, on `pagehide`, when leaving the page, and every 3 minutes while a tool keeps playing (about ten writes for thirty minutes). A save that fails is dropped and the next one of the same sitting tries again; it never gets in the way of the musician.                                                                       |
| Not sent anywhere | No analytics, no `profiles.practiced`, no change to the daily counters: those are 0.8's own, with their own names.                                                                                                                                                                                                                                               |

## The record

A session record with no routine: `routineId: ""`, `routineTitle` the tool's title, `drills: []`, and

```ts
freePlay: { tool: "template:<file>" | "tool:<id>" | "community:<id>", title: string, seconds: number }
```

`startedAt` is the first sound of the sitting, `endedAt` the end of the last counted second. Everything that
reads sessions as routine history takes `routineSessions(list)` (`services/routines.ts`) so a free-play record
never shows up as a routine: the Calendar (so a metronome sitting doesn't end its "first visit" state or count
towards "Practiced N of the last 7 days"), the routines list's "Last time", the planner's context (what is
sent to the AI) and spaced review. The log (3.3) reads all of them. Backups, restore, moving guest data into an
account and deleting everything carry free-play records because they are sessions.

## Known limits

- Two tabs playing at once add up (nothing joins them).
- An open microphone with nobody playing counts while the page is in front (a tuner left listening).
- A drone that is the only thing running counts its first sound only, since a sound is reported once; a drone with
  the microphone listening, or any clock, counts all the way.
- The tuner popup inside another tool is not counted by itself.
- A signed-in musician's record made as a guest, mid-sitting, is saved from then on to the account under the same id.
