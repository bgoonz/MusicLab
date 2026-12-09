# 3. Runtime architecture

## Processes and origins

### Local development (`npm run dev`)

`concurrently` starts three processes:

| Name      | Command                                  | Address                 | What                                                                   |
| --------- | ---------------------------------------- | ----------------------- | ---------------------------------------------------------------------- |
| `web`     | `vite` in `apps/web`                     | `http://localhost:5173` | The app. Proxies `/api` → `127.0.0.1:8787`                             |
| `sandbox` | `vite build --watch` + `node server.mjs` | `http://127.0.0.1:5174` | Rebuilds `dist/` on change, serves it with production security headers |
| `api`     | `tsx watch src/main.ts`                  | `http://127.0.0.1:8787` | Generation with the server's OpenRouter key                            |

**`localhost` and `127.0.0.1` are deliberately different hosts.** They are different _sites_ to the
browser, so site isolation puts the sandbox in its own process: a tool stuck in an infinite loop
cannot freeze the app. The sandbox is _built_, not dev-served, because Vite's dev server cannot
send the headers an opaque-origin document needs.

### Production

```
                    ┌──────────────────────────────────────────┐
  browser ─────────►│ practicelabmusic.com (Firebase Hosting)  │
                    │   the React app, pre-rendered pages      │
                    └───────┬─────────────────┬────────────────┘
                            │                 │
            iframe          │                 │  fetch (user's key, or the free API)
                            ▼                 ▼
         ┌──────────────────────────┐   ┌──────────────────────────────┐
         │ practice-lab-sandbox     │   │ openrouter.ai                │
         │   .pages.dev             │   │   (browser's own key)        │
         │  run.html + sounds       │   └──────────────────────────────┘
         │  (Cloudflare Pages)      │   ┌──────────────────────────────┐
         └──────────────────────────┘   │ practice-lab-free…workers.dev│
                                        │   free AI + feedback (D1)    │
                            ┌───────────┤   (Cloudflare Workers)       │
                            │           └──────────────────────────────┘
                            ▼
                    ┌──────────────────┐
                    │ Firestore        │  accounts, tools, lessons,
                    │ Firebase Auth    │  routines, calendar, community
                    └──────────────────┘
```

There is **no API server in production**. The app is built with `VITE_API=off` and never calls
`/api`. Generation goes either straight from the browser to OpenRouter with the user's own key, or
to the Cloudflare Worker, which spends the app's keys: free AI under a shared budget, paid AI
against the person's credits (two OpenRouter keys; see [credits.md](../features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026)).

## Flow 1: running a tool

```
ToolPage / WorkshopPage / PracticePage / PlayRoutinePage
  └─ <ToolFrame tool theme progress settings review excerpt />   React wrapper
       └─ new SandboxController({ container, sandboxOrigin, tool, … })
            ├─ creates <iframe sandbox="allow-scripts" src="{sandbox}/run.html">
            ├─ listens for window "message"
            └─ 15 s boot timeout → status "unavailable"
```

Handshake:

| #   | Direction      | Message                                                                                            | Effect                                                            |
| --- | -------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 1   | sandbox → host | `{ type: "ready", sdkVersion }`                                                                    | Host knows the bootstrap is alive                                 |
| 2   | host → sandbox | `{ type: "init", tool, theme, settings?, defaults?, review?, inputLatencyMs?, excerpt? }`          | The one and only tool delivery                                    |
| 3   | sandbox        | `installLab(...)`, then `DOMParser` → import nodes → re-create `<script>` elements so they execute | Tool runs                                                         |
| 4   | sandbox → host | `{ type: "loaded" }`, `{ type: "size", height }`                                                   | Status becomes `running`; a tool stage grows to the tool's height |
| 5   | host → sandbox | `{ type: "ping", id }` every 1 s                                                                   | Watchdog                                                          |
| 6   | sandbox → host | `{ type: "pong", id }`                                                                             | 4 s of silence → iframe removed, status `unresponsive`            |

While running: `console` and `error` messages flow up (rate-limited to 60/s in the sandbox, capped
at 1,000 events in the host); `request` messages ask for storage, input, latency calibration or a
YouTube player (max 10/s); `result` messages report the session tally (debounced to 4/s);
`size` messages are capped at 30/s and 3,000 px; `activity` messages report the tool making music.

**Tool activity.** `packages/sdk/src/activity.ts` posts `{ type: "activity", source: "clock" | "sound",
active }` when `lab.clock` starts or stops (a stop waits 750 ms, so a restart isn't one) and for
`lab.sound` at most once a second. `ToolFrame` combines the clock with what the host runs itself (mic,
MIDI, the video and media players) and calls `onActivity("start" | "stop")` when the tool as a whole
starts or stops; a `sound` message only ever says "start". The routine player feeds that to
`services/drill-timer.ts`.

`ToolFrame` re-creates the controller whenever the tool, settings, review items, excerpt or
preference-derived defaults change — those are serialised into string keys so React compares them
by value, not identity.

## Flow 2: building a tool with AI

````
Library prompt ──navigate("/new", { state:{ prompt } })──► WorkshopPage
                                                               │
WorkshopPage.generate(request)                                 │
  ├─ ai.toolGenerator()  →  browser | server | free            │
  ├─ analytics.count("gen_started")                            │
  └─ generator.generate(request, onEvent, signal)              │
        └─ generateTool()  [packages/generator]                │
              ├─ buildMessages(sources, request)
              │    system = SDK reference + conventions + all 40 templates  (cached 1 h)
              │    user   = the request, lesson notes, "about the musician"
              ├─ chat.complete({ model, effort, stream })  → "progress" events
              ├─ extractToolFile(text)  → the first ```html block
              ├─ finalizeTool()  → parse manifest, zod-validate, lintToolHtml()
              └─ problems? append them as a user turn and retry (2 model calls max)
                                                               │
  ◄── { tool, summary, usage } ─────────────────────────────────┘
  ├─ tools.addVersion({ tool, label, kind, usage })   → navigates to /t/:id/edit if new
  ├─ startRun(tool)                                   → ToolFrame mounts
  └─ 2 s later: were there errors?
        └─ yes → generate({ mode:"repair", base, errors })   up to 2 automatic attempts
````

Every result — created, changed, repaired, edited by hand, imported, copied — becomes a numbered
version. The manifest's `version` field is always rewritten to match the stored version number.

## Flow 3: a practice session

```
CalendarPage ─► RoutinesSection ─► /routines/:id/play  (PlayRoutinePage)
   for each drill in order:
     ├─ loadDrillTool(drill.source, tools)    a template file, or your tool's current version
     ├─ recentMissed(sessions, drill.source)  items missed in the last 5 sessions of that tool
     ├─ <ToolFrame settings={drill.settings} review={missed} />
     ├─ timer waits ("Ready") until the tool makes music or you press Start drill, holds while
     │    the tool is stopped, counts down (or up); chime + banner at time-up; you decide when to move on
     └─ SandboxEvent {kind:"result"} → recorded as that drill's DrillOutcome
   at the end:
     ├─ suggestPickUp(outcomes) → "Review: minor 6th ascending (Interval Ear). Skipped: …"
     ├─ sessions.save(SessionRecord)
     ├─ routines.save({ ...routine, lastPracticedAt })
     └─ analytics.count("session_completed"); profiles.practiced(user)
```

Whether a planned routine was actually practiced is **derived from the sessions**, never stored on
the calendar, so the two can never disagree.

## Flow 4: lesson → plan → tool

```
/lessons/new  → paste a transcript, or open .txt/.vtt/.srt (timestamps stripped by transcript.ts)
   └─ "Clean up with AI" → digestLesson() → LessonDigest { title, summary, topics, notes, plan[] }
        └─ newLesson() / applyDigest() → LessonRecord saved
/lessons/:id
   ├─ a plan item → "Build a tool for this"
   │     └─ navigate("/new", { state:{ prompt: item.toolIdea, lesson: notes, lessonLink } })
   │           └─ once the build succeeds, linkToLesson() writes item.toolId
   └─ "Make a practice routine" → routineFromLesson(): every item with a tool or template
                                   becomes a drill
```

`applyDigest` keeps plan items that already have a tool or are ticked off, so "Redo with AI" never
destroys work.

## Flow 5: the practice planner

```
CalendarPage ─► PlannerChat
  ├─ buildPlannerContext({ today, settings, routines, sessions, lessons, weeks, tools })
  │     a compact JSON summary — never tool code, never lesson transcripts;
  │     4 weeks ahead, 3 weeks back, every list capped
  ├─ ai.assistGenerator().plan({ messages, context, model: plannerModel })
  │     default anthropic/claude-haiku-5.5 — cheaper, because it schedules rather than writes code
  └─ PlannerReply { reply, actions[] }
        each action becomes a card via describeAction()
        Accept → applyPlannerAction() re-checks everything still exists, then writes
        Nothing changes until you accept.
```

Action types: `schedule`, `unschedule`, `move`, `rest`, `note`, `create_routine`, `adjust_drill`,
`build_tool`. The conversation is stored on that week's `CalendarWeek` record, so each week keeps
its own planning history.

## Flow 6: microphone and MIDI

Tools can never open a device. Browsers refuse `getUserMedia` in opaque-origin frames anyway, and
the iframe is given no `allow="microphone; midi"` delegation.

```
tool: lab.mic.start()
  └─ request("input.start", { source:"microphone" })
       └─ SandboxController checks manifest.permissions includes "microphone"
            └─ InputBroker.start("microphone")            [apps/web/src/sandbox/input.ts]
                 ├─ getUserMedia (echoCancellation / noiseSuppression / AGC all off)
                 ├─ AudioWorklet whose source embeds OnsetDetector.toString()
                 │    worklet thread: sample-accurate onsets + 2048-sample frames
                 └─ page thread: detectPitch(frame) when clarity ≥ 0.85
                      └─ post { kind:"pitch"|"onset"|"level"|"silence", at: wallClockMs }
                           └─ sandbox converts wall clock → its own audio clock,
                              subtracting the device's measured latency
```

The app draws a "Listening" indicator with Stop buttons **outside** the sandbox, so a tool cannot
hide that it is listening. Closing the tool stops every device. The manifest is re-checked on every
request, so a tool that skips the SDK and posts `input.start` itself is still refused.

## Flow 7: YouTube

```
tool: await lab.youtube.show(url, { start, end, loop, rate })
  └─ request("youtube.player", { action:"show", video })    manifest must list "youtube"
       └─ YouTubeRequestSchema validates the ID (11 chars) and the bounded options
            └─ SandboxEvent {kind:"youtube"} → <YouTubePanel>
                 └─ a *separate* document at {sandbox}/youtube.html with its own CSP
                    (script-src self + youtube.com, frame-src youtube-nocookie.com),
                    loaded only after the musician clicks
```

The tool's own document still forbids external scripts and nested frames entirely.

## Flow 8: guest → account

1. Sign in with Google → `FirebaseAuthService` fires → `ServicesProvider` loads Firestore if it
   hasn't yet (showing "Connecting to cloud storage…" meanwhile) and rebuilds every repository as a
   Firestore implementation.
2. The Library notices items still on the device and offers **Move to my account**.
3. `moveDeviceTools` copies every version in order, renaming any tool whose id the account already
   uses, and only then deletes from the device. The rename map is persisted in localStorage
   (`practice-lab:move-renames:{uid}`) so a failed attempt resumes without duplicating.
4. `moveDeviceLessons`, then `moveRecords` for routines, sessions, calendar weeks and excerpts —
   each rewriting drill and plan references through the rename map.

If the sign-in popup fails, every sign-in button words it with `app/sign-in-error.ts`: plain
sentences for a blocked popup, no connection and so on, nothing if the person closed the window, never
Firebase's raw message.

## Flow 9: page help

Behind the `help` feature flag (off by default), and hidden with No AI on (`help/offered.ts`).

```
a page's ? → "Ask about this page" → help/HelpPanel.tsx (loaded when first opened)
  ├─ help/snapshot.ts: a text outline of the page (skips passwords and [data-help-private])
  │    + what ToolFrame registered about a running tool (help/context.ts; its frame can't be read)
  └─ services/help.ts → POST {worker}/free/help  { messages, path, page }   (ID token + App Check)
       Worker: credits only, never the free allowance; HELP_* vars set the model, hold and daily cap
       packages/generator/src/help.ts builds the instructions and site guide, server-side
  ◄── NDJSON: status, progress, answer
```

The design is in [page-help-chat.md](../plans/page-help-chat.md).
