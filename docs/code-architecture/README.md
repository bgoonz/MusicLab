# Practice Lab — code architecture

A complete, code-derived description of this repository: what it is, how the pieces fit, where
state lives, and what rules the code holds itself to. First written on 30 November 2026; last
checked against commit `3b9bde8` on `main` (4 December 2026), which includes pasted pictures on
tool builds and YouTube stills. `npm run typecheck`, the unit tests and the Worker tests passed
on that check.

These documents describe **what the code does today**. The [plans](../history/plans/) and
[proposals](../proposals/README.md) describe what is planned. Where the two disagree, the code wins and this folder should be corrected.

## Read in this order

| #   | Document                                                                   | Read it when you want to know…                                                                                         |
| --- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | [Overview](01-overview.md)                                                 | What the product is, the four deployable pieces, the four ideas that drive every design decision                       |
| 2   | [Repository map](02-repository-map.md)                                     | Where any given file lives and why                                                                                     |
| 3   | [Runtime architecture](03-runtime-architecture.md)                         | What processes/origins exist and how a request flows end to end                                                        |
| 4   | [Sandbox and protocol](04-sandbox-and-protocol.md)                         | The tool file format, the manifest, the host ↔ sandbox message protocol, the five security layers                      |
| 5   | [Practice SDK](05-practice-sdk.md)                                         | What `window.lab` gives a tool, module by module                                                                       |
| 6   | [Web app](06-web-app.md)                                                   | The React app: providers, routes, the services abstraction, each page                                                  |
| 7   | [Data model](07-data-model.md)                                             | Every store (IndexedDB, localStorage, Firestore, D1) and every record shape                                            |
| 8   | [AI generation](08-ai-generation.md)                                       | How a prompt becomes a validated tool, the three generation paths, free-tier accounting                                |
| 9   | [Build, deploy and config](09-build-deploy-and-config.md)                  | Build scripts, environment variables, pre-rendering, SEO, deployment targets                                           |
| 10  | [Testing](10-testing.md)                                                   | Unit tests, browser tests, the template contract test                                                                  |
| 11  | [Conventions and invariants](11-conventions-and-invariants.md)             | The rules that must not be broken, and where to make common changes                                                    |
| 12  | [Authentication and authorization](12-authentication-and-authorization.md) | Identity, Firestore rules, the Worker's token/App Check/role checks, signed codes, key storage                         |
| 13  | [Integrated services](13-integrated-services.md)                           | Every outside system — Firebase, Cloudflare, OpenRouter, Stripe, GitHub, the embeds — and what each secret switches on |

Chapters 12 and 13 cut across the others: 12 is the security view of chapters 6, 7 and 8, and 13
is the "what does this talk to" view of chapters 3 and 9.

## Related existing docs

These are the authoritative, hand-written references that already existed. This folder explains
_how the code is organised_; those explain _what the product promises_.

- [`README.md`](../../README.md) — user-facing setup and feature tour
- [`docs/proposals/README.md`](../proposals/README.md) — proposed features, ranked; [`docs/history/roadmap.md`](../history/roadmap.md) — phase history (archived)
- [`docs/security/sandbox-security.md`](../security/sandbox-security.md) — the threat model (the source of truth for isolation)
- [`docs/features/search-and-indexing.md`](../features/search-and-indexing.md) — Search Console runbook
- [`docs/setup.md`](../setup.md) — setting up a new machine and publishing
- [`packages/sdk/REFERENCE.md`](../../packages/sdk/REFERENCE.md) — the complete `lab` API, for humans _and_ for the AI
- [`templates/README.md`](../../templates/README.md) — template catalogue and authoring conventions
- [`docs/plans/reusability-audit.md`](../history/plans/reusability-audit.md) — copies still worth sharing, and the copies to leave alone. Written 4 December 2026; no code was changed.
