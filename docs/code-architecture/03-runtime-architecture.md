# 3. Runtime architecture

Which processes exist, and the path of each kind of request. The short version of the first two flows is [Start here](00-start-here.md).

## Processes and origins

### Local development (`npm run dev`)

`concurrently` starts three processes:

| Name | Where | Address | What |
|---|---|---|---|
| `web` | Vite in `apps/web` | `http://localhost:5173` | The app. Proxies `/api` to `127.0.0.1:8787` |
| `sandbox` | `vite build --watch`, then `server.mjs` | `http://127.0.0.1:5174` | A rebuilt `dist/`, served with the production security headers |
| `api` | `tsx watch` in `apps/server` | `http://127.0.0.1:8787` | Generation with the key in `.env`, if one is set |

**`localhost` and `127.0.0.1` are different hosts on purpose.** The browser treats them as different sites, so the sandbox gets its own process: a tool stuck in a loop cannot freeze the app. The sandbox is built, not served by Vite's dev server, because that server cannot send the headers an opaque-origin document needs.

The Worker is not part of `npm run dev`. Hosted AI, credits and handoff need `wrangler dev` in `apps/worker`, pointed at a local D1.

### Production

```
browser or phone webview
        │
        ▼
practicelabmusic.com          Firebase Hosting, the React app
        │
        ├── iframe ──────────► practice-lab-sandbox.pages.dev
        │                      run.html, score.html, player pages, sounds, scores
        │
        ├── fetch + ID token ► the Worker (Cloudflare) + D1
        │                      generate, lesson, plan, help, credits, checkout, handoff
        │
        ├── Firebase Auth / Firestore
        │                      who you are, and your saved practice
        │
        └── (own key only) ──► OpenRouter, directly from the browser

phone, offline
        │
        └── iframe ──────────► the sandbox copy inside the app
                               plsandbox://sandbox (iOS) or the offline Android host
```

The live site is built with `VITE_API=off`. It never calls `/api`. Generation goes to the Worker, or straight to OpenRouter when the musician is using their own key.

The phone webview's origins (`capacitor://localhost`, `https://localhost`) are in `deploy.json` `appOrigins`, so the sandbox will be embedded by them. The offline sandbox origins are a separate field. They are answered by native code and never reach the network.

## Flow 1: running a tool

```
ToolPage / WorkshopPage / PracticePage / PlayRoutinePage
  └─ <ToolFrame tool theme progress settings review excerpt />
       └─ new SandboxController({ container, sandboxOrigin, tool, … })
            ├─ <iframe sandbox="allow-scripts" src="{sandbox}/run.html">
            ├─ listens for window "message"
            └─ boot timeout → status "unavailable"
```

Handshake:

| # | Direction | Message | Effect |
|---|---|---|---|
| 1 | sandbox → host | `{ type: "ready", sdkVersion }` | The bootstrap is alive |
| 2 | host → sandbox | `{ type: "init", tool, theme, settings?, … }` | The one delivery of the tool |
| 3 | sandbox | Install `window.lab`, then parse the HTML and run its scripts | The tool runs |
| 4 | sandbox → host | `{ type: "loaded" }`, `{ type: "size", height }` | Status becomes `running` |
| 5 | host → sandbox | `{ type: "ping", id }` about once a second | Watchdog |
| 6 | sandbox → host | `{ type: "pong", id }` | Silence for a few seconds removes the iframe (`unresponsive`) |

While it runs, the sandbox also posts `console`, `error`, `request`, `result`, `snapshot`, `panel`, `activity` and `size`. Each kind is rate-limited. `request` is the only way out: storage, input, a player, a take, the looper, an export, a link. The host validates every message with the Zod schema in `packages/protocol` before it acts, and the sandbox does the same for messages coming in.

`packages/sdk/src/activity.ts` posts `{ type: "activity" }` when the clock or the sound engine starts and stops. `ToolFrame` combines that with work the host is doing itself (the microphone, a take, the looper) so a routine's drill timer starts when the tool is actually playing. See [practice time](../features/app/practice-time.md).

## Flow 2: building a tool with AI

```
Workshop or the Library's builder
  └─ ToolGenerator.generate(request)          apps/web/src/services/ai/builds/generation.ts
       ├─ own key  → browser → OpenRouter     apps/web/src/services/ai/builds/browser-generation.ts
       ├─ hosted   → Worker POST /free/generate
       └─ dev      → local API POST /api/generate
            └─ packages/generator generate.ts
                 prompt → model → extract HTML → schema + lint
                 on failure, one correction round, then a repair
                 NDJSON events: status, text, tool, usage, error
```

The Worker decides free versus paid, and which OpenRouter key, from the account's remaining allowance and the `payWith` on the request. The browser never picks the free model list. See [AI generation](08-ai-generation.md).

A finished tool is one version. **Keep change** and **Undo** both leave a single current version (`replaces` on the record). Automatic repairs, hand edits and imports replace that version outright.

## Flow 3: a practice session

A routine is an ordered list of drills. Each drill opens a tool with preset settings and a goal.

```
PlayRoutinePage
  └─ current drill → ToolFrame with settings + review items
       activity events start the drill timer (it waits until the tool makes music)
       lab.result(...) debounced up to the host
       on finish, a SessionRecord is written (the calendar reads sessions; it does not store "done")
```

Practice outside a routine is a free-play sitting on the same `sessions` store, with an empty `routineId`. Readers that want routine history use `routineSessions()` in `services/practice/routines/routines.ts`. Counting rules are in [practice time](../features/app/practice-time.md).

A shared routine (`/shared/:id`) is a public Firestore document. Time spent is reported to the Worker, which signs a completion code. The code proves the page was open, not that anyone practised.

## Flow 4: lesson → plan → tool

```
NewLessonPage: paste a transcript
  └─ POST /free/lesson  (or /api/lesson locally)
       packages/generator/src/assistants/lesson.ts → LessonDigest
       the musician accepts notes and plan items
       a plan item can become a tool (flow 2) or a drill in a routine
```

Score files attached to the lesson stay in IndexedDB on this device (`practice-lab-scores`), signed in or not. They can be large, and they are not the account's Firestore documents.

## Flow 5: the practice planner

On the calendar, the planner chat proposes changes. Nothing is written until the musician accepts a card.

```
PlannerChat
  └─ POST /free/plan   { week, routines, recent sessions, message }
       packages/generator/src/assistants/planner.ts → PlannerReply { reply, actions[] }
       Accept → applyPlannerAction() checks the targets still exist, then writes
```

Action types: `schedule`, `unschedule`, `move`, `rest`, `note`, `create_routine`, `adjust_drill`, `build_tool`. The conversation is stored on that week's `CalendarWeek`.

## Flow 6: microphone and MIDI

Tools cannot open a device. Browsers refuse `getUserMedia` in an opaque-origin frame, and the iframe is not given `allow="microphone"` or `allow="midi"`.

```
tool: lab.mic.start()
  └─ request("input.start", { source: "microphone" })
       └─ SandboxController checks the manifest lists "microphone"
            └─ InputBroker in apps/web/src/sandbox/input.ts
                 ├─ getUserMedia with voice processing off (raw-mic.ts)
                 ├─ an AudioWorklet for onsets and frames
                 └─ pitch on the page thread
                      └─ post { kind: "pitch" | "onset" | "level" | "silence", at }
                           └─ the sandbox converts that wall time onto its audio clock,
                              subtracting the device's measured latency
```

Voice processing is off because echo cancellation and noise suppression remove the notes the tools are grading, and automatic gain moves the level of a held note.

The app draws a Listening indicator, with Stop, outside the sandbox, so a tool cannot hide that the microphone is open. Closing the tool stops the device. The manifest is checked on every request: a tool that posts `input.start` itself, skipping the SDK, is still refused.

MIDI is the same shape with `source: "midi"`. The browser's MIDI permission stays in the app. The tool receives note events.

On iOS the native audio session (`apps/web/src/native/audio-session.ts`, `AudioSessionPlugin.swift`) prepares the session before the webview asks for the microphone. Interruptions (a call, Siri, the route changing) stop the tool through `packages/sdk/src/sound/interruptions.ts`.

## Flow 7: video and the musician's files

A YouTube, TikTok, Facebook or Instagram link, and a file the musician opens, both play in the app. The tool's document cannot load those origins.

```
lab.video.show(link, options)          needs permission "video"
lab.youtube.show(...)                  needs permission "youtube" (the older player)
lab.media.show / lab.audio.show        needs "media" or "audio"
  └─ request the matching *.player or *.control method
       └─ the host validates the id and the options
            └─ a panel beside the tool
                 └─ for a site: a separate sandbox document
                    (youtube.html, tiktok.html, facebook.html, instagram.html)
                    with that site's CSP, from PLAYER_SOURCES in headers.mjs
```

The player appears when the musician asks. A pasted link may load immediately only if the app just saw typing or a press inside the tool. Otherwise the Load button stays. Markers, loops and speed are host state. The tool hears a summary (`onChange`), not the media bytes.

`lab.openLink` can open a YouTube or TikTok search, or one video, in a new tab. The allow-list is `packages/protocol/src/media/open-link.ts`. The iframe has no `allow-popups`. The app calls `window.open`.

## Flow 8: guest → account

1. Sign-in completes (Google popup on the website, Apple or Google on iOS, or a one-time handoff code from the app to the website). `ServicesProvider` builds Firestore repositories for that uid.
2. The Library offers **Move to my account** when guest data is still on the device.
3. `services/account/move.ts` copies tools version by version, renaming an id the account already has, and deletes the device copy only after the copy has landed. The rename map is in localStorage so a failed move resumes.
4. Lessons, routines, sessions, calendar weeks, excerpts and the rest follow, with drill and plan references rewritten through that map.

Sign-in failures are worded in `app/account/sign-in-error.ts`. The person never sees Firebase's raw message.

## Flow 9: page help

Behind the `help` feature flag, and off when AI is off.

```
a page's ?  →  Ask about this page  →  help/HelpPanel.tsx (loaded on first open)
  ├─ a text outline of the page (passwords and [data-help-private] skipped)
  └─ POST {worker}/free/help    ID token + App Check
       credits only, never the free allowance
       packages/generator/src/assistants/help.ts builds the instructions
  ◄── NDJSON answer
```

The Worker will not answer about paths in `HELP_HIDDEN_PATHS` (`packages/protocol/src/ai/help.ts`), which tracks the unfinished features.

## Flow 10: a live lesson

Website only. The phone build does not include the live chunks.

Two signed-in people share a room at `liveLessons/{roomId}` in Firestore: a short-lived handshake, then WebRTC for the media. A paid TURN relay is optional (`GET`/`POST /free/turn` on the Worker) when a direct connection fails. The opt-in transcript can become a lesson (flow 4). Recording stays in the browser unless the musician saves a file. The runbook is [live lessons](../features/app/live-lessons.md).
