# Splitting the large modules

Written 5 December 2026. Line counts are from `c5fbbf0`. Splitting buys easier review and fewer clashes
between parallel sessions, not speed (unless a split piece also loads on demand).

Rules for every split: one file per commit, move code without editing it, no new behaviour in the same
commit, and claim the file in the [session handoff](../session-handoff.md) first. A split conflicts with any
unmerged work in that file, so merge or finish that work before starting.

| Order | Module | Lines | Proposed pieces | Risk | Verify | Size |
|---:|---|---:|---|---|---|---|
| 1 | `apps/web/src/admin/AdminPage.tsx` | 890 | The file is already marked in sections: admins, usage, analytics, users, moderation, announcement, flags, budget and upstream, health, services. One file each under `admin/`, with `AdminPage` as the shell | Low: sections share little. Only staff see it | typecheck, unit tests, open `/admin` with a staff account (no e2e covers signed-in admin) | Half a day |
| 2 | `apps/web/src/calendar/CalendarPage.tsx` | 775 | `DayCard`, `RoutinePicker`, `RoutineTray`, `TodayStart`, `MonthView`, `AgendaView` into their own files; `CalendarPage` keeps state | Low to medium: drag state is passed around | `calendar.spec.ts`, `today.spec.ts`, phone width | One day |
| 3 | `apps/web/src/live/LiveRoomPage.tsx` | 740 | `RelayNote`, `StatusLine`, `Stage`, `TranscriptLines`, `RecordingPanel` out first; then pull the transcript and chat state out of `Room` (about 490 lines) into hooks | Medium: consent and recording notices are in here, and signed-in calls are only covered by the live suite | `npm run test:e2e:live` (needs Java), then two real browsers | Components half a day; hooks two days |
| 4 | `apps/web/src/sandbox/looper.ts` | 1374 | `looper-types.ts` (the injected browser interfaces), `looper-audio.ts` (resample, fit, MIDI render, peaks), `looper-browser.ts` (`browserLooperEnv` and the worklet), `looper.ts` (`LooperHost`). Then look at splitting recording from playback inside the host | Medium: timing-sensitive. The first three are pure moves. Do this before the on-demand loading in [performance-next.md](../archive/archive-performance-next.md#3-load-tool-frame-features-when-a-tool-asks-for-them) | `looper.test.ts`, `looper.spec.ts`, headphones on a real device | One day for the moves |
| 5 | `apps/worker/src/app.ts` | 1000 | Route groups that take `deps`: `routes/turn.ts`, `routes/credits.ts` (balance, refund, checkout, webhook), `routes/ai.ts` (generate, lesson, plan, help, with `respond`), `routes/admin.ts`, `routes/practice.ts`. CORS, auth and body limits stay in `createFreeApp` | High: money, quotas and security. Route order and middleware must be identical | Worker tests (126) unchanged, `wrangler deploy --dry-run`, then a deploy the owner asks for and a free build | Two days |

`apps/web/src/sandbox/controller.ts` (634) and `ToolFrame.tsx` (356) are the host side of the sandbox
boundary. Leave `controller.ts` whole unless a new request family makes it clearly worse: every permission is
checked in one readable place, which the [invariants](../code-architecture/11-conventions-and-invariants.md)
depend on.
