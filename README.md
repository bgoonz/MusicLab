# Practice Lab

### A better way to practise the music you care about.

Turn a musical goal into a clear next step. Practice Lab brings interactive practice tools, a personal library, routines, lesson notes, and a creative Workshop together—so musicians can find what to work on, make a tool that fits, and get playing.

<p align="center">
  <a href="https://practicelabmusic.com/"><strong>Open Practice Lab</strong></a> &nbsp;·&nbsp;
  <a href="https://practicelabmusic.com/templates">Browse practice tools</a> &nbsp;·&nbsp;
  <a href="https://practicelabmusic.com/guides">Explore the guides</a>
</p>

<p align="center"><a href="https://practicelabmusic.com/"><img src="apps/web/public/social/home.png" alt="Practice Lab home page: a personal library and starting point for music practice" width="900"></a></p>

## See Practice Lab

Every image below links to the corresponding live screen. Open the site to try it yourself; some areas may ask you to sign in or may be marked beta.

### Your library

Start from your own tools and practice materials. Keep tools you have made or saved, and return to recent work.

<p align="center"><a href="https://practicelabmusic.com/"><img src="apps/web/public/social/home.jpg" alt="Practice Lab library and home screen" width="760"></a></p>

**[Open your library →](https://practicelabmusic.com/)**

### Browse the tool catalog

Explore ready-made activities for timing, rhythm, listening, technique, notation, theory, and play-along practice. Start with a template, then personalize it for the passage or skill you are working on.

<p align="center"><a href="https://practicelabmusic.com/templates"><img src="apps/web/public/social/template-catalog.jpg" alt="Practice Lab template catalog, organized around interactive music practice" width="760"></a></p>

**[Browse all templates →](https://practicelabmusic.com/templates)**

### Practise with an interactive tool

Tools can provide a click, backing parts, notation, fretboard views, prompts, and feedback. The catalog includes metronome, tuner, rhythm, ear training, riff, score, and play-along activities.

<p align="center"><a href="https://practicelabmusic.com/practice/online-metronome"><img src="apps/web/public/social/online-metronome.jpg" alt="Practice Lab online metronome practice screen" width="760"></a></p>

**[Try the metronome →](https://practicelabmusic.com/practice/online-metronome)** · [Tuner](https://practicelabmusic.com/practice/chromatic-tuner) · [Ear training](https://practicelabmusic.com/practice/interval-ear-training) · [Score Player](https://practicelabmusic.com/practice/musicxml-score-player)

### Make a tool in the Workshop

Describe the drill you want, begin from a template, or edit the tool directly. Try it as you build, inspect what happened, and keep or undo generated changes.

<p align="center"><a href="https://practicelabmusic.com/new"><img src="apps/web/public/social/guide-build-a-tool.jpg" alt="Practice Lab guide to building a custom practice tool" width="760"></a></p>

**[Open the Workshop →](https://practicelabmusic.com/new)** · [How to build a tool](https://practicelabmusic.com/guides/build-a-tool)

### Plan practice with routines

Put drills in a useful order, set their durations, and move through a session without losing your place. Routines can also be shared by link.

<p align="center"><a href="https://practicelabmusic.com/guides/practice-routines"><img src="apps/web/public/social/guide-practice-routines.jpg" alt="Practice Lab practice routines guide" width="760"></a></p>

**[Read about practice routines →](https://practicelabmusic.com/guides/practice-routines)** · [Calendar](https://practicelabmusic.com/calendar) · [Lessons](https://practicelabmusic.com/lessons)

### Discover and share

The community lets musicians browse published tools, open one to practise, and save a copy to their own library.

<p align="center"><a href="https://practicelabmusic.com/community"><img src="apps/web/public/social/community.jpg" alt="Practice Lab community screen for discovering shared tools" width="760"></a></p>

**[Visit the community →](https://practicelabmusic.com/community)**

### Designed for phones and larger screens

Practice Lab is a web app and also has iOS and Android shells. The screenshots below show the mobile library, catalog, tool, and community. On desktop, use the larger linked screens above.

<p align="center">
<a href="https://practicelabmusic.com/"><img src="docs/app-store/screenshots/iphone-6.9/01-library.jpg" alt="Practice Lab library on iPhone" width="190"></a>&nbsp;
<a href="https://practicelabmusic.com/templates"><img src="docs/app-store/screenshots/iphone-6.9/02-templates.jpg" alt="Practice Lab catalog on iPhone" width="190"></a>&nbsp;
<a href="https://practicelabmusic.com/practice/online-metronome"><img src="docs/app-store/screenshots/iphone-6.9/03-tool.jpg" alt="Practice Lab interactive tool on iPhone" width="190"></a>&nbsp;
<a href="https://practicelabmusic.com/community"><img src="docs/app-store/screenshots/iphone-6.9/04-community.jpg" alt="Practice Lab community on iPhone" width="190"></a>
</p>

## What Practice Lab does

Practice Lab supports the whole loop of deliberate practice: choose a goal, find or make an activity, practise it, and keep the useful material close for next time.

### A library for your practice

Save tools and return to them from your library. Guest work can stay on the device; signing in enables account-backed storage and sync. Tools can be exported as HTML, and account data can be exported from Settings. See [Your data](https://practicelabmusic.com/guides/your-data) and the [storage architecture](docs/code-architecture/07-data-model.md).

### Ready-made tools and custom drills

The template collection covers a range of musical tasks: pulse and subdivision, rhythm reading, intervals, chord work, warm-ups, fretboard knowledge, sight reading, looping, and playing along. A template is a working practice activity, not just a static worksheet. Many can be configured to match a musician's instrument, key, tempo, or difficulty.

When the catalog does not fit the goal, the Workshop can create or modify a tool from a description. The tool can then be edited as HTML and JavaScript. AI-assisted changes can be reviewed, kept, or undone.

### Sound, notation, and instrument input

The Practice SDK gives tools reusable capabilities for musical timing, sampled sound, music theory, notation, microphone input, MIDI, and per-tool memory. Tools ask the host for capabilities through a defined interface. Examples and API details live in the [SDK reference](packages/sdk/REFERENCE.md).

### Routines, lessons, and planning

Routines group activities into a timed sequence. Lesson pages can turn lesson material into notes and a practice plan. Calendar and lesson features are marked beta and may need to be enabled in Settings. The [guides](https://practicelabmusic.com/guides) explain the musician-facing workflows.

### Community and sharing

Published tools can be explored in the community and saved as personal copies. Routines can be shared by link. Sharing is designed to make a useful activity reusable without giving its author access to another musician's account.

### Phone access

The mobile app uses the same core React experience inside iOS and Android shells. Existing tools can be practised on mobile, including offline. The web Workshop is where tools are built and edited. See [mobile setup and capabilities](apps/mobile/README.md).

## How the system fits together

A tool is a self-contained HTML document with a manifest that declares what it needs. Practice Lab runs tool code in a separate sandbox. A narrow, validated message protocol connects it to host features such as storage and input. This lets tools be expressive while keeping account and application boundaries under host control.

```text
Musician's goal ──► Template or Workshop ──► One self-contained tool
                                                │
                                                ▼
                                 Isolated sandbox + Practice SDK
                                                │
                   ┌───────────┬────────────┬───┴─────┬──────────┐
                   Sound      Timing     Notation   Mic/MIDI   Memory
                                                │
                                                ▼
                                  Library, routines, sharing
```

The repository is a pnpm workspace:

| Area | Responsibility |
| --- | --- |
| `apps/web` | React website, library, catalog, Workshop, and mobile web bundle |
| `apps/sandbox` | Separate origin that executes practice tools |
| `apps/worker` | Hosted generation and supporting service routes |
| `apps/server` | Local development API |
| `apps/mobile` | Capacitor iOS and Android projects |
| `packages/sdk` | APIs tools use for sound, timing, music, input, and memory |
| `packages/protocol` | Schemas and messages used across app boundaries |
| `packages/generator` | Prompting, model calls, and generated-tool validation |
| `templates` | Built-in tools and examples used by the catalog and builder |
| `tests` | Unit tests, browser flows, and measurement benches |

Read the [architecture overview](docs/code-architecture/01-overview.md), [sandbox and protocol](docs/code-architecture/04-sandbox-and-protocol.md), [web app](docs/code-architecture/06-web-app.md), and [repository map](docs/code-architecture/02-repository-map.md) for more detail.

## Data and privacy model

Practice Lab supports guest use and signed-in accounts. The app chooses device storage or account-backed storage behind repository interfaces. Tools run in an isolated frame and receive only the capabilities declared for them; they do not get unrestricted access to the host page. The sandbox and authorization model are described in the [security guide](docs/security/sandbox-security.md) and [authentication architecture](docs/code-architecture/12-authentication-and-authorization.md).

## Run the project locally

### Requirements

Use the Node version pinned in `.nvmrc` (26) and pnpm 12. From the repository root:

```sh
pnpm install
pnpm run dev
```

Open [http://localhost:5173](http://localhost:5173). The web app proxies `/api` to the local development API at `127.0.0.1:8787`; tool pages run at `127.0.0.1:5174`. Keep the app and sandbox on their configured hosts for browser isolation. Account setup and optional AI configuration are covered in [the setup guide](docs/setup.md).

### Useful project commands

| Command | Purpose |
| --- | --- |
| `pnpm run dev` | Start the sandbox, local API, and website |
| `pnpm run typecheck` | Check TypeScript types |
| `pnpm run lint` | Lint the web application |
| `pnpm test` | Run unit tests |
| `pnpm run e2e:changed` | Run browser specs affected by local changes |
| `pnpm run checks` | Run the project's recorded checks |

Read [testing](docs/code-architecture/10-testing.md) before changing test or browser workflows.

## Documentation map

- [Guides for musicians](https://practicelabmusic.com/guides) — using tools, routines, and the app
- [Docs index](docs/README.md) — repository documentation by topic
- [Architecture](docs/code-architecture/README.md) — system design and code map
- [Feature notes](docs/README.md) — implementation and operational details
- [SDK reference](packages/sdk/REFERENCE.md) — tool-facing APIs
- [Template conventions](templates/README.md) — built-in tool catalog and authoring contract
- [Mobile app](apps/mobile/README.md) — native shells and build notes
- [Design system](docs/design-system.md) — shared interface patterns

## Technology

Practice Lab is built with TypeScript, React, Vite, pnpm workspaces, Firebase, Cloudflare Workers, and Capacitor. Tone.js and music-focused libraries support sound, theory, and notation.

## License

See the repository's license and individual asset or sample notices. Audio and image assets may have their own attribution terms; consult the relevant files before reusing them.
