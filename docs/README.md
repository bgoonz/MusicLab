# Practice Lab docs

Start with the **[roadmap](roadmap.md)**: what's shipped, what's open, and what to do first.

## Planning

| Doc | What it's for |
|---|---|
| [Roadmap](roadmap.md) | Every phase with its status, the backlog, and phase 21 (security fixes, first priority). |
| [Pending work and decisions](plans/pending-work-branches.md) | What each 1 December branch built, the numbered product decisions, and the setup steps still to do by hand. |
| [Competition and monetization](plans/competition-and-monetization.md) | Similar products, plans and prices, margins, and who pays for what. |
| [Exposure plan](plans/exposure-plan.md) | A 90-day acquisition plan, Google Search pilot, budget and measurement, creator and teacher outreach, and the [research sources](plans/exposure-research.md). |
| [Mobile app plan](plans/mobile-app.md) | iOS and Android apps: Capacitor or React Native, App Store and Google Play rules for AI-made tools, buying credits in the apps, how app and site connect, adoption, phases, and the [research notes](plans/mobile-app-research.md). |
| [Codebase survey](plans/codebase-survey.md) | 5 December: what was cleaned up, what was left, with plans for [faster loading](plans/performance-next.md), [shared code](plans/reuse-next.md) and [splitting large modules](plans/large-modules.md). |

## How features work

| Doc | What it's for |
|---|---|
| [Credits](features/credits.md) | The credit ledger, packs, refunds, tax, App Check, and the paid TURN relay. |
| [Live lessons](features/live-lessons.md) | The video lesson room: calls, transcripts, recording, relay, and who can start and pay. |
| [Search and indexing](features/search-and-indexing.md) | Public pages, Search Console, sitemaps, and checking a deploy. |

## Security

| Doc | What it's for |
|---|---|
| [Security audit, 1 December 2026](security/audit-2026-12-01.md) | Findings by priority and the order to verify fixes (tracked as roadmap phase 21). |
| [Security work still open](security/remaining.md) | The 1 December audit, GitHub issue 18, and the 4 December source pass, combined: what was fixed and what is left. |
| [Sandbox security model](security/sandbox-security.md) | How tools are isolated, input permissions, known gaps, and production header checks. |

## Code and setup

| Doc | What it's for |
|---|---|
| [Practice Lab Music interview guide](practice-lab-music-interview-guide.pdf) | A 22-page study guide to the product, code, services, billing and policies, with practice questions and source links. |
| [Session handoff](session-handoff.md) | Read first, update last: current state, who is changing what, open tasks and a log, shared by every Claude session and account. |
| [Handoff](handoff.md) | Setting up a new machine, deploying, checks, and working rules for Claude sessions. |
| [Code architecture](code-architecture/README.md) | Eleven chapters on how the code fits together, from the sandbox to testing. |
| [SDK reference](../packages/sdk/REFERENCE.md) | The `lab` API tools are written against (also used to teach the generator). |

## Proposals

**[Proposals by area](proposals/README.md)**: every proposed or planned feature, sorted by part of the
product (SDK listening, timing, media, notation and tool data; templates, Workshop, planning, teaching,
community, UX; billing, admin, security, growth), with what has shipped in each area. It includes the
gap list from the [practice tools survey](ideation/reports/Music%20practice%20tools%20survey.md) of 115
rival practice tools.

## Ideas

Original proposals and design context, kept as written for their reasoning. Current status is in the
proposals and the roadmap.

- [Platform ideas](ideation/ideas.md), [SDK expansion](ideation/sdk-expansion.md), [custom tool ideas](ideation/custom-tool-ideas.md)
- [Admin and settings](ideation/admin-and-settings.md), [UI improvements](ideation/ui-improvements.md)
- Research reports: [practice tools survey](ideation/reports/Music%20practice%20tools%20survey.md), [Apple intuitive design principles](ideation/reports/Apple%20intuitive%20design%20principles.md), [reaching musicians and user testing](ideation/reports/Reaching%20musicians%20and%20user%20testing.md)

Bryan's own notes are in [maintainance](maintainance/Bryan-Notes.md).
