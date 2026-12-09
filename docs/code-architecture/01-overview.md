# 1. Overview

## What you are building

**Practice Lab** turns a musician's description — or the transcript of their music lesson — into a
small, custom, interactive practice tool, and then helps them actually practice with it on a
schedule.

A "tool" is **one HTML file**: a JSON manifest, then markup, styles and scripts. It runs inside a
locked-down iframe with a music-practice SDK (`window.lab`) preloaded: a sample-accurate clock,
sampled instruments, music theory, notation, UI components, microphone/MIDI input and per-tool
storage. The tool can do anything inside its own page and nothing outside it.

Around that core sit the things that make it a product:

| Area                                 | What it does                                                                                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Library** (`/`)                    | Describe a tool, or paste a picture of one, and build it (or open a template that already does it), open your tools, three featured templates                                         |
| **Templates** (`/templates`)         | All the built-in templates, with search and categories; each has a public `/practice/:slug` page                                                                                      |
| **Workshop** (`/new`, `/t/:id/edit`) | Build/change tools with AI or by hand, live sandbox, version history, console, automatic error repair                                                                                 |
| **Tool page** (`/t/:id`)             | Run a tool full-size, export, delete, publish                                                                                                                                         |
| **Calendar** (`/calendar`)           | Week/month practice planning, streaks, and an AI "practice planner" chat that proposes changes you accept card by card                                                                |
| **Routines** (`/routines/:id`)       | An ordered list of timed drills, each a tool opened with preset settings and a goal; the drill timer starts when the tool plays. Teachers share them by link (`/shared/:id`)          |
| **Lessons** (`/lessons`)             | Paste a lesson transcript → AI cleans it into notes + a practice plan → each plan item can become a tool                                                                              |
| **Live lessons** (`/live`)           | A one-to-one video call with an opt-in transcript that can become a lesson                                                                                                            |
| **YouTube library** (`/videos`)      | Saved links by category, each with YouTube's public still, and private ordered playlists; lessons and routines attach them and play them in the sandbox's practice player             |
| **Community** (`/community`)         | Publish a tool version, rate/review any public tool out of 10, add someone's tool to your library                                                                                     |
| **Guides** (`/guides`)               | How the pieces fit, guides for each workflow, a glossary. Every page's **?** has a short tip; page help (a credits-only chat under the tip) is behind the `help` flag, off by default |
| **Settings** (`/settings`)           | Practice defaults, AI model/key, appearance, full data export/import/delete; **Plan & billing** (`/settings#billing`) for credits                                                     |
| **Admin** (`/admin`)                 | Owner-only: usage counters, account browser, moderation, deployment health, model comparison                                                                                          |

Signed out, everything is local to the device. Signed in with Google, it syncs to Firestore, and
guest work can be moved into the account.

## Four ideas that drive every design decision

### 1. Tools are untrusted code

Tools are written by an AI, or by strangers on the internet. The app treats every tool as hostile.
The boundary is enforced in five independent layers (separate site → opaque-origin iframe → CSP →
schema-validated message protocol → watchdogs). See [04 — Sandbox and protocol](04-sandbox-and-protocol.md).

The practical consequence: **anything a tool needs from the outside world must go through a
narrow, validated request protocol.** A tool cannot fetch, cannot use localStorage, cannot open the
microphone. It asks the host, the host checks the manifest, and the host does it.

### 2. Storage is an interface, not a database

Every page talks to repository interfaces (`ToolRepository`, `LessonRepository`,
`RecordRepository<T>`, `ProgressRepository`, `SettingsRepository`, `CommunityRepository`,
`ProfileRepository`, `Analytics`). One file — `apps/web/src/app/services.tsx` — chooses the
implementation (IndexedDB/localStorage for guests, Firestore for accounts). No page knows which it
got. See [07 — Data model](07-data-model.md).

### 3. The SDK reference is also the prompt

`packages/sdk/REFERENCE.md` and `templates/README.md` are fed verbatim into the AI system prompt,
along with all 41 template files. The documentation _is_ the training material. This is why the
reference is unusually precise, and why templates are held to a contract enforced by
`templates/templates.test.ts`.

```
packages/sdk/REFERENCE.md ──┐
templates/README.md ────────┼──► buildSystemPrompt() ──► OpenRouter ──► tool file
templates/*.html ───────────┘
```

### 4. Every boundary authenticates for itself

Firebase Auth says _who_; `firestore.rules` decides what that uid may read and write; the Worker
checks the ID token, App Check and the allowance again before spending a cent; and the sandbox
grants a tool only what its manifest declares. None of them takes another's word for it, and the
Worker's limits are enforced as **conditional writes**, not read-then-write checks, so two
requests can never both take the last slot. See
[12 — Authentication and authorization](12-authentication-and-authorization.md).

## The four deployable pieces

| Piece           | Workspace      | Runs on                               | Address                                                 |
| --------------- | -------------- | ------------------------------------- | ------------------------------------------------------- |
| **App**         | `apps/web`     | Firebase Hosting (Spark)              | `https://practicelabmusic.com`                          |
| **Sandbox**     | `apps/sandbox` | Cloudflare Pages                      | `https://practice-lab-sandbox.pages.dev`                |
| **Free AI API** | `apps/worker`  | Cloudflare Workers + D1               | `https://practice-lab-free.bryan-guner5677.workers.dev` |
| **Dev API**     | `apps/server`  | Local only, loopback `127.0.0.1:8787` | not deployed                                            |

A tiny separate Worker, [`infra/www-redirect`](../../infra/www-redirect/README.md), only sends `www` to
the bare domain.

Plus three shared libraries that are not deployed on their own: `packages/protocol` (schemas),
`packages/sdk` (the `lab` object), `packages/generator` (OpenRouter + prompts). They have **no
build step**: each `package.json`'s `exports` points straight at `src/*.ts`, and whatever consumes
them compiles them.

Addresses live in `deploy.json`. Nothing in that file is secret — it all ends up in the public
bundle. Every outside system those pieces talk to, and the secret that switches each one on, is in
[13 — Integrated services](13-integrated-services.md).

## Stack

| Concern         | Choice                                                                                 |
| --------------- | -------------------------------------------------------------------------------------- |
| Language        | TypeScript 7, ESM only, `strict` + `noUncheckedIndexedAccess` + `verbatimModuleSyntax` |
| Runtime         | Node ≥ 22.12 (`.nvmrc` pins 26)                                                        |
| Monorepo        | npm workspaces (`apps/*`, `packages/*`) — no Turborepo/Nx                              |
| Bundler         | Vite 8                                                                                 |
| UI              | React 19 + `react-router` 8, CSS Modules (`*.module.css`) + one `global.css`           |
| Validation      | Zod 4, configured `jitless` (see `packages/protocol/src/zod-config.ts`)                |
| Audio           | Tone.js 15, `tonal` for theory, `abcjs` for notation                                   |
| HTTP servers    | Hono 4 (`apps/server` on `@hono/node-server`, `apps/worker` on Workers)                |
| Accounts        | Firebase Auth (Google) + Firestore with persistent local cache                         |
| Browser storage | `idb` wrapper over IndexedDB, plus `localStorage` for small/device-scoped values       |
| Tests           | Vitest 5 (node env) + Playwright (Chromium)                                            |
| AI              | OpenRouter, default `anthropic/claude-opus-5.5` at medium effort                       |

## Scale

On 4 December 2026: 98 unit test files (699 tests) plus the Worker's own 9 files (111 tests),
28 Playwright spec files in `tests/e2e/` and one in `tests/live/`, and 40 templates.

Counts and file lists in these documents are a snapshot (last checked 4 December 2026); treat them
as orientation, not as a contract.
