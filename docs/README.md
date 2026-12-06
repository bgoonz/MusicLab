# Practice Lab docs

Three files cover "where are we" and they stay separate. They change on different clocks, and folding them together would bury the task list in the phase history.

| Doc | What it's for |
|---|---|
| [Session handoff](session-handoff.md) | Read first, update last. What is deployed, who is changing what, open tasks, decisions, and the session log. |
| [Setup](handoff.md) | A new machine: clone, install, env files, checks, and how to publish. |
| [Roadmap](roadmap.md) | Every phase, what shipped, and what is still open in that phase. Not the deploy log. |

## Active plans

Work that is still a proposal or still has steps left. Finished batches are under [History](history/README.md).

| Doc | What it's for |
|---|---|
| [Google Ads management](features/google-ads.md) | Dated notes for the $50 Practice Lab Campaign: status, billing, and what to check before it spends. The Admin Advertising section shows the same snapshot. |
| [Home page simplification](plans/home-page-simplification.md) | Plan for a friction pass over the home page (Library): simplify without losing anything. Not started. |
| [Exposure plan](plans/exposure-plan.md) | A 90-day acquisition plan, the Google Search pilot, budget and measurement, creator and teacher outreach. [Research sources](plans/exposure-research.md). Draft post: [Reddit](plans/reddit-post.md). |
| [Mobile apps](plans/mobile-app.md) | iOS and Android from the same code: Capacitor or React Native, store rules, credits, and how the app and the site connect. Nothing is built. [Research notes](plans/mobile-app-research.md). |
| [Capacitor app](plans/capacitor-app.md) | The detailed build plan for the iOS and Android apps: bundled Capacitor 9, no AI in the app, the allowlists, native sign-in, audio, the 4.7 checklist, a spike with pass/fail checks, phases, costs and decisions. Nothing is built. |
| [Mobile performance](plans/mobile-performance.md) | Homepage weight and the visitor path. The code is live; real-phone and PageSpeed checks are still open. |
| [Page help](plans/page-help-chat.md) | The "?" chat. Built and deployed behind the `help` flag, which is off until the privacy sentence is approved. |
| [Competition and monetization](plans/competition-and-monetization.md) | Similar products, proposed Pro and Teacher prices, and margins. Credit packs are already live; current billing status is in [billing proposals](proposals/billing-and-plans.md). |
| [Reusability audit](plans/reusability-audit.md) | Copies to fold together later (microphone, WAV, lessons, markdown, Worker JSON). Not a task to start while other refactors are in those files. |
| [Rollback plan](plans/rollback.md) | Every deploy since 5 December with what was live before it, and how to roll back the sandbox, the app or the code. Add a row before each deploy. |
| [Score Player](plans/score-player.md) | Interactive notation synced to playback and recordings, like Soundslice: six phases from a score library and synth playback to recording sync, instrument views and sharing. Not built; three decisions for the person. |
| [Easy leftovers](plans/easy-wins.md) | Five small items pulled from ideation on 5 December: a calendar file, the other keyboard quiz, an accidental helper, a short echo drill, and a generator prompt. No new SDK. |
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
| [Security work still open](security/remaining.md) | What is left from the 1 December audit, GitHub issue 18, and the 4 December source pass. |
| [Security audit, 1 December 2026](security/audit-2026-12-01.md) | The original findings and how to verify each fix. Roadmap phase 21 is the checklist. |
| [Sandbox security model](security/sandbox-security.md) | How tools are isolated, input permissions, known gaps, and production header checks. |

## Code

| Doc | What it's for |
|---|---|
| [Code architecture](code-architecture/README.md) | How the code fits together, from the sandbox to testing. |
| [SDK reference](../packages/sdk/REFERENCE.md) | The `lab` API tools are written against (also used to teach the generator). |
| [Interview guide](reference/practice-lab-music-interview-guide.pdf) | A study guide to the product, code, services, billing and policies, with practice questions and source links. |

## Proposals

**[Proposals by area](proposals/README.md)** is the current list of proposed features, sorted by part of the product, with what has shipped in each area. When an idea changes status, update it there. The [roadmap](roadmap.md) keeps phase status.

## Ideas

Original writeups, kept as written for their reasoning. They are not the status list. See [ideation](ideation/README.md).

## Notes

Bryan's console links are in [maintenance](maintenance/Bryan-Notes.md). Business details stay in `docs/notes/`, which git ignores.
