# Practice Lab

### Make practice personal.

Practice Lab helps musicians turn a goal, lesson note, or musical idea into a focused practice routine. Choose a ready-made tool, shape one in the Workshop, or create one from a description. Then practise with interactive sound, notation, and instrument input—all in one place.

<p align="center">
  <a href="https://practicelabmusic.com/"><strong>Open Practice Lab</strong></a> ·
  <a href="https://practicelabmusic.com/templates">Explore practice tools</a> ·
  <a href="https://practicelabmusic.com/guides">Read the guides</a>
</p>

<p align="center">
  <img src="apps/web/public/social/home.png" alt="Practice Lab home page, with a library of music practice tools" width="900">
</p>

## A practice space built around your music

Find a tool for the work in front of you: warm up, work on rhythm, train your ear, read a score, or loop a tricky passage. Save tools to your library, arrange drills into routines, and return to your practice from the web or phone.

| Browse and practise | Build and adapt | Plan and reflect |
| --- | --- | --- |
| Explore the [tool catalog](https://practicelabmusic.com/templates), including tuner, metronome, ear training, rhythm, and play-along tools. | Use the [Workshop](https://practicelabmusic.com/new) to describe a tool, edit it by hand, and try changes. | Organize drills into routines, schedule practice, and turn lesson notes into a plan. |

<p align="center">
  <img src="docs/app-store/screenshots/iphone-6.9/01-library.jpg" alt="Practice Lab library on iPhone" width="210">
  &nbsp;&nbsp;
  <img src="docs/app-store/screenshots/iphone-6.9/02-templates.jpg" alt="Practice Lab template catalog on iPhone" width="210">
  &nbsp;&nbsp;
  <img src="docs/app-store/screenshots/iphone-6.9/03-tool.jpg" alt="An interactive practice tool on iPhone" width="210">
  &nbsp;&nbsp;
  <img src="docs/app-store/screenshots/iphone-6.9/04-community.jpg" alt="Practice Lab community on iPhone" width="210">
</p>

## What you can do

- **Practise with focused tools.** Use interactive drills for timing, technique, reading, theory, and listening.
- **Make a tool for a specific goal.** Start from a description or a template, then adjust the result in the Workshop.
- **Keep your work together.** Save tools, revisit routines, and organize practice materials in your library.
- **Use sound and input.** Tools can work with sampled instruments, microphone input, MIDI, and notation when their capabilities call for it.
- **Share and discover.** Publish tools to the community or practise with a shared routine.
- **Move between web and phone.** The mobile apps use the same practice experience, with offline access to existing tools.

See the [public guides](https://practicelabmusic.com/guides) and [feature notes](docs/README.md) for more.

## How it works

A practice tool is a self-contained HTML file. Practice Lab runs it in an isolated sandbox and gives it a carefully scoped SDK for sound, timing, notation, and input. The app handles saving and sharing; tools do not receive unrestricted access to the host page or account.

```text
Description or template
          │
          ▼
   Workshop / builder ───► One portable practice tool
                                  │
                                  ▼
                      Isolated sandbox + Practice SDK
                                  │
               Sound · notation · microphone · MIDI
```

The website and mobile app share a React app. Guest work is stored on the device; signed-in work can sync with the account. The codebase is a pnpm monorepo with separate web, sandbox, and service applications.

```text
apps/web       Website, library, Workshop, and mobile web bundle
apps/sandbox   Isolated runtime for practice tools
apps/worker    Hosted generation and supporting services
apps/mobile    iOS and Android shells
packages/sdk   Sound, timing, notation, input, and storage APIs for tools
packages/protocol  Validated messages across app boundaries
templates      Built-in starter tools and examples
tests          Unit, browser, and performance tests
```

For the deeper design, start with the [architecture overview](docs/code-architecture/01-overview.md), [sandbox model](docs/code-architecture/04-sandbox-and-protocol.md), and [repository map](docs/code-architecture/02-repository-map.md).

## Try it

Visit [practicelabmusic.com](https://practicelabmusic.com/) to practise in the browser. Browse the [templates](https://practicelabmusic.com/templates), open a tool, or visit the [Workshop](https://practicelabmusic.com/new) to make one.

## Run locally

Use the Node version in `.nvmrc` (26) and pnpm. From the repository root:

```sh
pnpm install
pnpm run dev
```

Open [localhost:5173](http://localhost:5173). The web app proxies `/api` to the local development server at `127.0.0.1:8787`; tool pages run at `127.0.0.1:5174`. Keep the app and sandbox on their configured hosts so browser isolation works. See the [local setup guide](docs/setup.md) for account setup and optional AI configuration.

## Explore the project

- [Documentation index](docs/README.md) — feature guides, plans, and references
- [Architecture overview](docs/code-architecture/01-overview.md) — product areas and system boundaries
- [Practice SDK reference](packages/sdk/REFERENCE.md) — APIs available inside a tool
- [Template catalog and conventions](templates/README.md) — starter tools and examples
- [Mobile app setup](apps/mobile/README.md) — iOS and Android development
- [Testing guide](docs/code-architecture/10-testing.md) — checks and browser tests

## Built with

TypeScript, React, Vite, pnpm workspaces, Firebase, Cloudflare Workers, and Capacitor. Audio and music notation libraries support the interactive practice tools.
