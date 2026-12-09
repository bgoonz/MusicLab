# Practice Lab docs

Which file to open for what. Every kind of document has one home.

| You want to know…                                                                            | Open                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What's live, who is changing what, open tasks, unfinished branches                           | [session-handoff.md](session-handoff.md) (Current state, In flight, Work in progress, Open tasks). Read it first, update it last.                                                          |
| What only Bryan can do (dashboards, secrets, decisions, real-device tests, outreach), ranked | [human-tasks.md](human-tasks.md). Add any new human-only item there, not only in the handoff.                                                                                              |
| How to work here: In flight, committing, deploying                                           | [rules.md](rules.md)                                                                                                                                                                       |
| What was live before each deploy, and how to roll back                                       | [rollback.md](rollback.md). Add a row before every deploy.                                                                                                                                 |
| How to set up a computer and publish                                                         | [setup.md](setup.md)                                                                                                                                                                       |
| How the code fits together                                                                   | [code-architecture/](code-architecture/README.md), and the SDK's [REFERENCE.md](../packages/sdk/REFERENCE.md)                                                                              |
| What to build next                                                                           | [proposals/](proposals/README.md): one ranked list of open proposals, then the docs by area                                                                                                |
| A piece of work with steps                                                                   | [plans/](#plans), below                                                                                                                                                                    |
| How a feature works, or a runbook                                                            | [features/](#features-and-runbooks), below                                                                                                                                                 |
| Security                                                                                     | [security/](#security), below                                                                                                                                                              |
| What happened before                                                                         | [history/](history/README.md): old log entries, the archived roadmap, finished plans, the original idea docs; [archive/](archive/README.md): the finished parts of plans still in progress |

## Plans

Work with steps left. Never archive a plan with unfinished work; if in doubt, keep it here as in progress. When a plan is finished, move it to [history/plans](history/README.md#finished-plans)
with a line saying how it ended.

**In progress**

| Plan                                                                                             | Where it stands                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [AI build failures](plans/build-reliability.md)                                                  | 29% of builds failed (30 days). Diagnosis plus retry, settle-on-disconnect, truncation and visitor-fix guards on branch `claude/build-reliability`, waiting for Bryan's review. Two paid-hold questions for Bryan.                                                                                                                                                                                                                                                     |
| [Capacitor app](plans/capacitor-app.md)                                                          | The iOS and Android build plan. Being built on branch `capacitor-app` (open task 13). Background: [mobile apps](plans/mobile-app.md) (Capacitor or React Native, store rules) and its [research notes](plans/mobile-app-research.md).                                                                                                                                                                                                                                  |
| [iPhone review](plans/iphone-review.md)                                                          | How every page and tool looks in iPhone Safari (WebKit, 3 iPhones, light/dark, landscape): 26 findings, 16 fixed and live with the release in its rollback row; the rest explained.                                                                                                                                                                                                                                                                                    |
| [Template competitor research](plans/template-competitor-research.md)                            | In review (branch `claude/template-competitors`): triage of all 41 templates, competitor and open-source research, and the 8 templates and 3 SDK pieces (`lab.tally`, `<lab-accuracy>`, editable `<lab-beats>`) improved from it.                                                                                                                                                                                                                                      |
| [musictheory.net gaps](plans/musictheory-net-gaps.md)                                            | Every musictheory.net exercise, calculator and tool checked against the SDK (8 December): 12 SDK gaps ranked (grand staff, more clefs, Roman numeral analysis with N6 and augmented sixths, labels under notes, naming systems, printing/PDF, teacher-checkable results, settings links, instruments), plus exercises that only need a template.                                                                                                                       |
| [Friction review](plans/friction-review.md)                                                      | Ranked fixes for Library, Community, Templates and all tools. Page shell and the 33-template pass are live (`a8be41b`, `d5a60e5`); first screens, shared "More options" and per-tool items are left.                                                                                                                                                                                                                                                                   |
| [Score Player](plans/score-player.md)                                                            | `<lab-sheet>` and the Score Player template are live; the score library, recording sync, tab views and sharing are not built.                                                                                                                                                                                                                                                                                                                                          |
| [Mobile performance](plans/mobile-performance.md)                                                | The code is live; real-phone sign-in and PageSpeed checks are open (open task 12).                                                                                                                                                                                                                                                                                                                                                                                     |
| [Page help](plans/page-help-chat.md)                                                             | The "?" chat is built and deployed behind the `help` flag, off until Bryan approves the privacy sentence.                                                                                                                                                                                                                                                                                                                                                              |
| [Faster loading](plans/performance-next.md)                                                      | Items 1–4 live (`4cd2d3f`); item 5 (`zod/mini`, Tone in the sandbox bundle) open.                                                                                                                                                                                                                                                                                                                                                                                      |
| [Shared code](plans/reuse-next.md)                                                               | Items 1–6 live (`4cd2d3f`); item 7 (repeated template pieces) and `publish-check.ts` open.                                                                                                                                                                                                                                                                                                                                                                             |
| [Reach and sales conversion](plans/exposure-plan.md#reach-and-sales-priorities--7-december-2026) | Priority plan with AI-first measurement and reliability work, a $0 organic pilot, then conversion and growth tests. [Evidence and interviews](plans/exposure-research.md#reach-and-sales-evidence--7-december-2026), [teacher pilot](plans/tester-outreach.md#first-30-days-assignments-and-testimonials), [credit conversion](plans/competition-and-monetization.md#current-conversion-priorities--7-december-2026), and [Google Ads status](features/google-ads.md). |

**Not started**

| Plan                                                                            | What it is                                                                                                  |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Routine editor and lesson context](plans/routine-editor-and-lesson-context.md) | A cleaner routine editor, and the lesson's notes beside a routine started from it.                          |
| [Song Chord Map, more robust](plans/song-chord-map-robust.md)                   | Beats, key and tempo, and one tool with chord and note modes. (The harder-chords pass, `38ddcbf`, is live.) |
| [Home page simplification](plans/home-page-simplification.md)                   | A friction pass over the Library without losing anything.                                                   |
| [Splitting the large modules](plans/large-modules.md)                           | `AdminPage.tsx`, `LiveRoomPage.tsx` and others, one file per commit.                                        |
| [Dev environment](plans/dev-environment.md)                                     | A second, complete copy of the site to deploy and test against.                                             |

**Research behind decisions**

| Doc                                                                   | What it is                                                                                                                               |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [Competition and monetization](plans/competition-and-monetization.md) | Similar products, proposed Pro and Teacher prices, margins. Billing status is in the [billing proposal](proposals/billing-and-plans.md). |

## Features and runbooks

| Doc                                                                           | What it's for                                                                                                                                |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [Credits](features/credits.md)                                                | The credit ledger, packs, refunds, tax, App Check, feedback rewards, the paid TURN relay, and the two OpenRouter keys.                       |
| [Live lessons](features/live-lessons.md)                                      | The video lesson room: calls, transcripts, recording, relay, and who can start and pay.                                                      |
| [Search and indexing](features/search-and-indexing.md)                        | Public pages, Search Console, Bing, sitemaps, and checking a deploy.                                                                         |
| [Admin alerts](features/admin-alerts.md)                                      | The daily email when something needs Bryan: what it checks and the one-time Email Routing setup.                                             |
| [Welcome email](features/welcome-email.md)                                    | The one welcome email to new accounts (Resend): when it sends, the once-only guard, the admin switch, why Resend, and Bryan's setup.         |
| [Google Ads](features/google-ads.md)                                          | Dated notes for the $50 Practice Lab Campaign: status, billing, and what to check before it spends.                                          |
| [Fix Bryan's tools with Claude Code](features/edit-tools-with-claude-code.md) | Pull, edit and push one of Bryan's tools by hand from a Claude Code session, with no AI credits. Each push needs Bryan's OK naming the tool. |
| [Tool memory](features/tool-memory.md)                                        | `lab.memory` and `<lab-shelf>`: what tools keep between visits (riffs, scores, files), where it's stored, limits, and Score Player v3.       |

## Security

| Doc                                                             | What it's for                                                                            |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [Security work still open](security/remaining.md)               | What is left from the 1 December audit, GitHub issue 18, and the 4 December source pass. |
| [Security audit, 1 December 2026](security/audit-2026-12-01.md) | The original findings and how to verify each fix.                                        |
| [Sandbox security model](security/sandbox-security.md)          | How tools are isolated, input permissions, known gaps, and production header checks.     |

## Reference

| Doc                                                                 | What it's for                                                                                                                              |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [Interview guide](reference/practice-lab-music-interview-guide.pdf) | A study guide to the product, code, services, billing and policies, with practice questions. Its GitHub links predate this reorganization. |
| [Bryan's notes](reference/bryan-notes.md)                           | Console links (Firebase, Search Console).                                                                                                  |

Business details stay in `docs/notes/`, which git ignores.

## Read by code

Some docs are bundled into the Worker for the admin chat (`apps/worker/src/admin-docs.ts`): the handoff's
current sections, `rules.md`, `setup.md`, this index, `proposals/README.md`, `code-architecture/*.md`,
`features/credits.md`, `features/live-lessons.md`, `features/search-and-indexing.md` and
`security/sandbox-security.md`. Moving or renaming one of those means editing that file. The admin page links to
`features/search-and-indexing.md` and `features/google-ads.md` on GitHub.
