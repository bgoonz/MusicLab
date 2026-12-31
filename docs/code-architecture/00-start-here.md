# 0. Start here

Practice Lab is a website and a phone app for practising music. A musician opens a **tool** (a metronome, a tuner, a play-along, something the AI just built) and plays. Around that sit a library, routines, a calendar, lessons, a community, and a builder.

One idea carries the whole design: **a tool is untrusted HTML.** It runs in a locked iframe on a different site, and the only way it can hear a microphone, save a setting, or play a video is to ask the app. The app checks the tool's manifest and does the work itself.

If you change one thing, read the chapter that owns it ([the index](README.md)). This page is the picture those chapters share.

## The five programs

| Program | Folder | Where it runs | What it is for |
|---|---|---|---|
| **App** | `apps/web` | The website on Firebase Hosting, and the same React code inside the phone | Pages, accounts, and the host side of every tool |
| **Sandbox** | `apps/sandbox` | Cloudflare Pages, and a copy packed into the phone | The page that actually executes a tool |
| **Worker** | `apps/worker` | Cloudflare Workers + D1 | Signed-in AI, credits, email, sign-in handoff, staff routes |
| **Phone shell** | `apps/mobile` | App Store (iOS) and the Android project | Capacitor around the app, plus native audio, sign-in and the offline sandbox |
| **Local API** | `apps/server` | Your computer, `127.0.0.1:8787` only | The same generator, for development. The live site never calls it |

Three libraries are imported, never deployed alone. They have no build step; each `package.json` points `exports` at `src/*.ts`.

| Library | Folder | What it is |
|---|---|---|
| **Protocol** | `packages/protocol` | Zod schemas both sides of a boundary agree on: the tool file, the messages, the generate request |
| **SDK** | `packages/sdk` | `window.lab`, installed inside the sandbox before the tool runs |
| **Generator** | `packages/generator` | Prompts, the OpenRouter client, and the validate-and-retry loop |

`npm run dev` starts the app (`localhost:5173`), the sandbox (`127.0.0.1:5174`) and the local API together. Those two hosts are different sites on purpose, so a stuck tool cannot freeze the page. See [Runtime architecture](03-runtime-architecture.md).

## Walk 1 — open a template and play

A musician opens **Standard Metronome** from the Library. Nothing is generated. The template already exists as `templates/standard-metronome.html`.

1. The Library route (`/practice/online-metronome` or `/templates/standard-metronome`) loads the HTML through `loadTemplate` and hands it to `ToolFrame` (`apps/web/src/sandbox/ToolFrame.tsx`).
2. `ToolFrame` creates a `SandboxController`, which inserts an iframe whose `src` is `{sandbox}/run.html` and whose `sandbox` attribute is only `allow-scripts`.
3. `run.html` boots `apps/sandbox/src/run.ts`, installs `window.lab`, and posts `{ type: "ready" }`.
4. The app posts `{ type: "init", tool, theme, settings }` once. The sandbox parses the HTML and runs its scripts. It posts `{ type: "loaded" }`.
5. The tool calls `lab.clock` and `lab.sound`. Those stay inside the sandbox and play through the sandbox's audio engine. Samples load from `{sandbox}/sounds/`, the only network path the tool's page is allowed.
6. If the tool calls `lab.mic.start()`, the sandbox does not open the microphone. It posts a `request`. The app checks that the manifest lists `"microphone"`, opens the mic itself (`apps/web/src/sandbox/input.ts`), and posts pitch and onset events back. The tool never receives audio samples.

That handshake, the five layers around it, and the message names are in [Sandbox and protocol](04-sandbox-and-protocol.md). What `lab.*` can do is in [Practice SDK](05-practice-sdk.md).

On the phone, with no network, step 2 loads the copy of the sandbox packed into the app (`plsandbox://sandbox` on iOS) instead of Cloudflare. The messages are the same. See [Phone app](14-phone-app.md).

## Walk 2 — describe a tool and build it

A signed-in musician types a description on the Library or in the Workshop (`/new`).

1. The page calls the generator through `apps/web/src/services/ai/builds/generation.ts`. On the live site that is the Worker (`POST /free/generate`), with the person's Firebase ID token. On a dev machine with the local API up, the same call can go to `POST /api/generate`. With the musician's own OpenRouter key, the browser calls OpenRouter directly and the Worker is not involved.
2. `packages/generator` builds a system prompt from `packages/sdk/REFERENCE.md`, the template guide, and a few example tools (the default prompt is `lean-v1`). It asks the model for one fenced HTML tool file.
3. The reply is parsed, checked against the protocol schema, and linted (no `fetch`, no `localStorage`, no `eval`). A bad file is sent back to the model for a repair. A good file is streamed to the page as NDJSON events.
4. The Workshop shows it in the same `ToolFrame` as walk 1. **Keep change** writes one version through the tool repository. A guest writes IndexedDB. A signed-in account writes Firestore. The page does not know which.

Allowances, credits and the two OpenRouter keys are in [AI generation](08-ai-generation.md) and the [credits runbook](../features/app/credits.md). The phone build does not include the Workshop.

## Walk 3 — sign in, and the same pages change stores

`apps/web/src/app/services.tsx` is the only file that picks implementations.

- Signed out, tools, lessons, routines and the calendar are IndexedDB (or localStorage, for a few small values) under a `guest-…` id.
- Signed in with Google on the website, or Apple or Google in the iOS app, the same interfaces talk to `users/{uid}/…` in Firestore.
- Community, analytics and the public template catalog are Firestore even for a guest, when Firebase is configured. Score files attached to a lesson stay on the device either way.

Firestore rules, not the React code, decide what that uid may read. The Worker checks the ID token again before it spends money. Neither trusts the other. See [Authentication](12-authentication-and-authorization.md) and [Data model](07-data-model.md).

## Words these docs use

| Word | Meaning |
|---|---|
| **Tool** | One HTML file: a JSON manifest, then markup, styles and scripts. It runs only in the sandbox. |
| **Template** | A tool that ships in `templates/`. It is a Library starter, an AI example, and a test of the SDK. |
| **Host** | The React app. It owns the iframe and performs every privileged action. |
| **Sandbox** | The other site (or the phone's packed copy) that executes the tool. |
| **Manifest** | The JSON at the top of a tool file: id, title, permissions, settings. The host believes this, not the tool's scripts. |
| **Guest** | No Firebase user. Data stays on this device. |
| **Account** | A Firebase uid. Practice data syncs through Firestore. |
| **Admin** | A person `firestore.rules` treats as the owner. The admin UI keys off that. |
| **Staff** | A uid in the Worker's `STAFF_UIDS`. Worker admin routes key off that. The two lists are separate. |
| **Credits** | Paid balance in D1 for hosted AI after the free allowance. The runbook is [credits.md](../features/app/credits.md). |

## Where to go next

| You are about to… | Open |
|---|---|
| Find a file | [Repository map](02-repository-map.md) |
| Change how a tool is isolated | [Sandbox and protocol](04-sandbox-and-protocol.md) and [sandbox security](../security/sandbox-security.md) |
| Add something to `lab` | [Practice SDK](05-practice-sdk.md), then `packages/sdk/REFERENCE.md` |
| Add a page or a route | [Web app](06-web-app.md) and the "new page" row in [conventions](11-conventions-and-invariants.md) |
| Change what is saved | [Data model](07-data-model.md) |
| Change the builder | [AI generation](08-ai-generation.md) |
| Publish | [Build, deploy and config](09-build-deploy-and-config.md) and [setup.md](../setup.md) |
| Change the phone | [Phone app](14-phone-app.md) |
| Change a visible sentence | [Languages](15-languages.md) |
| Add a package | [Dependencies](16-dependencies.md) |
