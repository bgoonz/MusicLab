# Practice Lab — code architecture

How the code fits together. Feature runbooks (what a person can do, and how to operate it) live in [docs/features](../README.md#features-and-runbooks). This folder is the map of the programs: where a request goes, which store holds the data, and which rule must stay true.

Checked against `main` at `38a9f123` on 16 December 2026. Chapter 16 was added on 17 December 2026 from a dependency review; it does not re-check the other chapters. What is deployed right now is in [status.md](../archive/records/status-2026-12-19.md) and `npm run status`.

## If you are new here

Read [Start here](00-start-here.md). It follows one practice session and one AI build from the page to the sandbox, the Worker and the stores. After that, open the chapter for the area you are changing.

## Read in this order

| # | Document | Read it when you want to know… |
|---|---|---|
| 0 | [Start here](00-start-here.md) | The product in one sitting: the pieces, two walks through the code, the words these docs use |
| 1 | [Overview](01-overview.md) | What the product is, the ideas every design follows, the stack |
| 2 | [Repository map](02-repository-map.md) | Which folder holds a given job |
| 3 | [Runtime architecture](03-runtime-architecture.md) | Which processes exist, and how each kind of request moves |
| 4 | [Sandbox and protocol](04-sandbox-and-protocol.md) | The tool file, the five isolation layers, the host ↔ sandbox messages |
| 5 | [Practice SDK](05-practice-sdk.md) | What `window.lab` is made of. The full API is [REFERENCE.md](../../packages/sdk/REFERENCE.md) |
| 6 | [Web app](06-web-app.md) | The React app: boot, routes, providers, pages |
| 7 | [Data model](07-data-model.md) | IndexedDB, localStorage, Firestore, D1, and the export file |
| 8 | [AI generation](08-ai-generation.md) | How a prompt becomes a validated tool, and who pays |
| 9 | [Build, deploy and config](09-build-deploy-and-config.md) | Builds, environment, pre-rendering, publishing |
| 10 | [Testing](10-testing.md) | Unit tests, browser tests, what each command proves |
| 11 | [Conventions and invariants](11-conventions-and-invariants.md) | Rules that must not break, and where common changes start |
| 12 | [Authentication and authorization](12-authentication-and-authorization.md) | Who the person is, and who is allowed to read or spend |
| 13 | [Integrated services](13-integrated-services.md) | Every outside system, and which secret turns it on |
| 14 | [Phone app](14-phone-app.md) | The Capacitor shell, the offline sandbox, what the phone build leaves out |
| 15 | [Languages](15-languages.md) | How the website's words are translated |
| 16 | [Dependencies](16-dependencies.md) | When a package earns a place, what was turned down on 17 December 2026, and the size cuts already measured |

Chapters 12 and 13 cut across the others. 12 is the security view of the app, the stores and the Worker. 13 is the "what does this talk to" view of chapters 3 and 9. 14 and 15 are the two pieces the earlier survey did not have a home for. 16 is the test for adding a library.

## Related docs

This folder explains how the code is organised. These explain what the product promises, or how to work in the repository:

- [README.md](../../README.md) — setup and a short feature tour
- [docs/setup.md](../setup.md) — a new computer, and publishing
- [docs/rules.md](../rules.md) — claims, commits, deploys
- [docs/security/sandbox-security.md](../security/sandbox-security.md) — the threat model for tool isolation
- [packages/sdk/REFERENCE.md](../../packages/sdk/REFERENCE.md) — the complete `lab` API, for people and for the AI
- [templates/README.md](../../templates/README.md) — what each starter tool shows
- [apps/mobile/README.md](../../apps/mobile/README.md) — how to build and run the phone projects
- [docs/features/credits.md](../features/credits.md) — the credit ledger, packs and the two OpenRouter keys
