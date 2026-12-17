# 1. Overview

Practice Lab turns a description, a template, or a lesson transcript into a small interactive practice tool, and then helps the musician practise with it.

A tool is **one HTML file**: a JSON manifest, then markup, styles and scripts. It runs inside a locked-down iframe with the practice SDK (`window.lab`) already installed: a sample-accurate clock, sampled instruments, theory, notation, microphone and MIDI input, and per-tool storage. The tool can do anything inside its own page. Everything outside that page is a request the app may refuse.

The same React app is the website and, built with `VITE_TARGET=native`, the inside of the iOS and Android shells. The website can build tools. The phone build practises with the ones that already exist, including while offline.

## What a person can open

Addresses are the website's. The phone uses the same routes, and leaves a few of them out ([Phone app](14-phone-app.md)).

| Area | Address | What it is |
|---|---|---|
| **Library** | `/` | Describe a tool or open one you already have. Three featured templates sit on the page |
| **Your tools** | `/tools` | Tools saved on this device or in the account |
| **Templates** | `/templates`, `/practice/:slug` | The built-in tools. Each has a public practice page |
| **Workshop** | `/new`, `/t/:id/edit` | Build or change a tool with AI or by hand. Website only |
| **Tool** | `/t/:id` | Run a saved tool, export it, publish it |
| **Community** | `/community` | Published tools, ratings, add someone else's tool to your library |
| **Calendar** | `/calendar` | Week and month planning, streaks, and a planner chat. A beta feature |
| **Routines** | `/routines/:id`, `/shared/:id` | Ordered timed drills. A teacher can share one by link |
| **Lessons** | `/lessons` | A transcript cleaned into notes and a practice plan. A beta feature |
| **YouTube library** | `/videos` | Saved links and playlists. A beta feature |
| **Live lessons** | `/live` | A one-to-one video call. A beta feature. Website only |
| **Guides** | `/guides` | How the pieces fit, plus a glossary |
| **Settings** | `/settings` | Practice defaults, language, appearance, export. **Plan & billing** is `/settings#billing` on the website |
| **Admin** | `/admin` | Owner-only dashboards. Website only |

Beta features (Calendar, Lessons, YouTube library, Live lessons) stay out of the sidebar until the musician turns them on under Settings. The pages still open from a link. Three unfinished areas stay hidden until an admin flag is on: Discover and profiles, Your audio (`/audio`), and the page-help chat. See [Web app](06-web-app.md).

Signed out, practice data stays on the device. Signed in, it syncs, and guest work can move into the account.

## Four ideas that drive every design decision

### 1. Tools are untrusted code

Tools are written by an AI, or by strangers. The app treats every tool as hostile. Isolation is five independent layers: a separate site, an opaque-origin iframe, a Content Security Policy, a schema-checked message protocol, and watchdogs. See [Sandbox and protocol](04-sandbox-and-protocol.md).

The practical consequence: **anything a tool needs from outside its page goes through a narrow request.** A tool cannot fetch, cannot use localStorage, and cannot open the microphone. It asks. The host checks the manifest. The host does it.

### 2. Storage is an interface, not a database

Pages talk to repository interfaces (`ToolRepository`, `LessonRepository`, `RecordRepository<T>`, and the rest). One file, `apps/web/src/app/services.tsx`, chooses IndexedDB for a guest and Firestore for an account. No page imports a database client to decide that. See [Data model](07-data-model.md).

### 3. The SDK reference is also the prompt

`packages/sdk/REFERENCE.md` and `templates/README.md` are fed into the AI system prompt, with a small set of example tools. The default prompt (`lean-v1`) sends the sections and examples that match the request, so the cached prefix stays small. The reference is precise because the model copies it. Templates are held to a contract in `templates/templates.test.ts` because the model copies those too.

```
packages/sdk/REFERENCE.md ──┐
templates/README.md ────────┼──► generator prompt ──► model ──► one tool file
a few templates/*.html ─────┘
```

### 4. Every boundary authenticates for itself

Firebase Auth says who the person is. `firestore.rules` decides what that uid may read and write. The Worker checks the ID token, and App Check on requests that spend money, before it spends anything. The sandbox grants a tool only what its manifest declares. None of them takes another's word for it. The Worker's allowances are conditional writes, so two requests cannot both take the last slot. See [Authentication and authorization](12-authentication-and-authorization.md).

A fifth constraint sits on top of those four for the phone. App Store build 1.0 cannot be told to update. Host ↔ sandbox messages, Worker responses that 1.0 still calls, and Firestore rules stay compatible with that build. See [Phone app](14-phone-app.md).

## The programs

| Piece | Folder | Runs on | Address |
|---|---|---|---|
| **Website** | `apps/web` | Firebase Hosting | `https://practicelabmusic.com` |
| **Sandbox** | `apps/sandbox` | Cloudflare Pages | `https://practice-lab-sandbox.pages.dev` |
| **Worker** | `apps/worker` | Cloudflare Workers + D1 | the `freeApi` URL in `deploy.json` |
| **Phone** | `apps/mobile` | App Store and the Android project | the website's bundle, plus native plugins |
| **Local API** | `apps/server` | Loopback `127.0.0.1:8787` | not deployed |

A separate one-file Worker, [`infra/www-redirect`](../../infra/www-redirect/README.md), sends `www` to the bare domain. It is not the free-AI Worker, and `www` is not an app origin.

Addresses live in `deploy.json`. Nothing in that file is secret: it is baked into the public bundle. Outside systems, and the secret that switches each one on, are in [Integrated services](13-integrated-services.md).

## Stack

| Concern | Choice |
|---|---|
| Language | TypeScript, ESM only, `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` |
| Runtime | Node ≥ 22.12 (`.nvmrc` pins 26) |
| Monorepo | pnpm workspaces (`pnpm-workspace.yaml`: `apps/*`, `packages/*`) |
| Bundler | Vite |
| UI | React 19, `react-router`, CSS Modules (`*.module.css`) plus `global.css` |
| Words | English in the source, catalogs for Spanish, Portuguese, French, German and Japanese ([Languages](15-languages.md)) |
| Validation | Zod 4, `jitless` (`packages/protocol/src/zod-config.ts`) |
| Audio | Tone.js, with `tonal` for theory and `abcjs` for notation |
| HTTP | Hono (`apps/server` on Node, `apps/worker` on Workers) |
| Accounts | Firebase Auth (Google on the web, Apple and Google on iOS) and Firestore with a persistent local cache |
| On device | IndexedDB through `idb`, plus `localStorage` for small values |
| Phone | Capacitor 9 |
| Tests | Vitest (Node) and Playwright |
| AI | OpenRouter. Auto picks a model. Free and paid allowances are separate keys |

When a further library would help, and which ones were turned down, is [Dependencies](16-dependencies.md).
