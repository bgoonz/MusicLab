# Practice Lab

Practice Lab turns lesson notes into routines and lets musicians build a practice tool for a particular drill. Start with a built-in tool, change one in the Workshop, or build one from a description. Each tool runs in a separate sandbox and uses the Practice SDK for sound, notation and input. [Try Practice Lab](https://practicelabmusic.com/)

## Run locally

Use the Node version in `.nvmrc` (26) and pnpm (`brew install pnpm`). From the repository root, run:

```sh
pnpm install
pnpm run dev
```

Open [the local app](http://localhost:5173). Vite proxies `/api` to the development server at `127.0.0.1:8787`. Tool pages run on `127.0.0.1:5174`. Keep the app and sandbox on their configured hosts so the browser isolates them. Account setup and optional AI configuration are in the [setup guide](docs/setup.md).

## Find your way around

| Page | What you can do |
| --- | --- |
| `/`, `/tools`, `/templates` | Start a drill, find your saved tools or browse the built-in catalog. |
| `/new`, `/t/:id/edit` | Build with AI, edit HTML by hand, inspect the console and try your changes. |
| `/lessons`, `/calendar` | Turn notes into drills, schedule routines and review practice sessions. |
| `/community` | Practice with a published tool or save a copy to your library. |

Guests save tools on their device in IndexedDB. Signed-in musicians use Firestore and can move their guest tools into their account. Export an individual tool as HTML or use Settings to export account data. After an AI change or a manual **Fix with AI**, the Workshop offers **Keep change** and **Undo**. [Storage and imports](docs/code-architecture/07-data-model.md)

The hosted builder offers signed-in accounts a free allowance and supports paid credits. Musicians can also supply an OpenRouter key for direct browser requests. For local development, the loopback API can use a server key. The [AI architecture](docs/code-architecture/08-ai-generation.md) explains model selection and the request paths. The [credits runbook](docs/features/credits.md) covers limits and billing.

## Work on the project

| Task | Start here |
| --- | --- |
| Join another session or check release status | [Status](docs/archive/records/status-2026-12-19.md), `npm run status` and [working rules](docs/rules.md) |
| Find a package, service or feature | [Repository map](docs/code-architecture/02-repository-map.md) and [documentation index](docs/README.md) |
| Write a practice tool | [Practice SDK reference](packages/sdk/REFERENCE.md) and [template conventions](templates/README.md) |
| Work on the mobile apps | [Native app setup](apps/mobile/README.md) and [Android guest preview](apps/mobile/README.md#android-guest-preview) |
| Rebuild sounds or check attribution | [Sample licences](apps/sandbox/public/sounds/ms-basic/LICENSE.md) and [band sound](docs/features/band-sound.md) |
| Run checks | [Testing guide](docs/code-architecture/10-testing.md) and [shared-machine rules](docs/rules.md#the-shared-checkout-and-worktrees) |
| Publish or roll back | [Deploy rules](docs/rules.md#deploying), [setup](docs/setup.md#publishing) and [rollback records](docs/rollback.md) |
