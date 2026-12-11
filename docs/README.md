# Practice Lab docs

Which file to open for what. Every kind of document has one home.

| You want to know… | Open |
|---|---|
| What's live, who is changing what, open tasks, unfinished branches | [session-handoff.md](session-handoff.md) (Current state, In flight, Work in progress, Open tasks). Read it first, update it last. |
| What only Bryan can do (dashboards, secrets, decisions, real-device tests, outreach), ranked | [human-tasks.md](human-tasks.md). Add any new human-only item there, not only in the handoff. |
| How to work here: In flight, committing, deploying | [rules.md](rules.md) |
| What was live before each deploy, and how to roll back | [rollback.md](rollback.md). Add a row before every deploy. |
| How to set up a computer and publish | [setup.md](setup.md) |
| How the code fits together | [code-architecture/](code-architecture/README.md), and the SDK's [REFERENCE.md](../packages/sdk/REFERENCE.md) |
| What to build next | [proposals/](proposals/README.md): one ranked list of open proposals, then the docs by area |
| A piece of work with steps | [plans/](#plans), below |
| Research findings and study designs | [Investigations](investigations/README.md) |
| How a feature works, or a runbook | [features/](#features-and-runbooks), below |
| Security | [security/](#security), below |
| What happened before | [history/](history/README.md): old log entries and retired gotchas, the archived roadmap, finished plans, the original idea docs; [archive/](archive/README.md): the finished parts of plans still in progress |

## Plans

Work with steps left. Never archive a plan with unfinished work; if in doubt, keep it here as in progress. When a plan is finished, move it to [history/plans](history/README.md#finished-plans)
with a line saying how it ended.

**In progress**

| Plan | Where it stands |
|---|---|
| [Band players](plans/band-players.md) | Eight proposed steps for generating bass and chord parts. Two musical decisions remain for Bryan. Being worked on, on an unmerged branch. The recorded instruments and drummer grooves are already [live](features/band-sound.md). |
| [Template reduction, round 2](plans/template-reduction-2.md) | In progress since 11 December on `claude/template-reduction-2`: saved progress follows a merged tool, Fretboard Finder is in Shapes, Scale Reader is in the Staff Reader (settings limit 24), Staff Reader and Writer open each other, the four ear trainers are one Ear Trainer, the three timing drills one Timing Trainer, and Wait-Mode Play-Along is Play It as Written's Wait for me (the AI builder's curated examples stay the one-tool versions, in `packages/generator/examples/`). Plan: 37 templates to 28 with nothing lost (one Ear Trainer, Fretboard Finder into Shapes, one Timing Trainer, Wait-Mode into Play It as Written, video and recording loops together, Scale Reader into the Reader). Six decisions for Bryan are listed at its end. |
| [Template reduction](plans/template-reduction.md) | Done 10 December, merged and live 11 December (`85a64405`): ten templates removed, Jam Tracks into Chord Play-Along, the readers and key signature tools merged, changes to eight tools; 37 templates. Task 11 (Transcribe by Ear chord chart) is still open. Notes from the work list what Bryan may want to change. |
| [Template dedupe](plans/template-dedupe.md) | Two consolidations shipped in `8b72c006`. The inventory explains the redirects. Fretboard Finder joined Shapes in round 2. |
| [AI build failures](plans/build-reliability.md) | Guards shipped on 7 December. Compare production failures with the original 29% baseline and investigate paid calls with missing cost. |
| [Capacitor app](plans/capacitor-app.md) | iOS and Android implementation and release plan. The iPhone app is on TestFlight (build in the [handoff](session-handoff.md#current-state)). See [submission tasks](human-tasks.md#a24), [offline checks](plans/mobile-offline.md) and the [platform comparison](plans/mobile-app.md). |
| [App Review risks](plans/app-review-risks.md) | The final pass before submitting the iPhone app (10 December): what was fixed, each guideline's risk, and the checks only a real iPhone can do. |
| [iPhone mic and sound checklist](plans/iphone-mic-audio-checklist.md) | Real-device checks arising from builds 2–5. Use the latest TestFlight build and the [Looper flow](features/looper-flow.md) for later overdub changes. |
| [App Store listing](plans/app-store-listing.md) | Listing text as entered in App Store Connect, age rating, App Privacy answers, screenshots and review notes for the first iOS submission, and what's left before submitting. Terms and Privacy changes for the app: [legal draft](history/plans/app-store-legal-draft.md) (published in the pages 10 December). Age labels for Community tools (4.7.5): [decision](plans/app-store-age-labels.md). |
| [iPhone review](plans/iphone-review.md) | How every page and tool looks in iPhone Safari (WebKit, 3 iPhones, light/dark, landscape): 26 findings, 16 fixed and live with the release in its rollback row; the rest explained. |
| [Template competitor research](plans/template-competitor-research.md) | The SDK and template changes are merged. The report ends with real-instrument checks and possible follow-ups. |
| [Friction review](plans/friction-review.md) | Ranked fixes for Library, Community, Templates and all tools. Page shell and the 33-template pass are live (`a8be41b`, `d5a60e5`); first screens, shared "More options" and per-tool items are left. |
| [Score library](plans/score-library.md) | 107 bundled scores and tabs shipped in `8b72c006`. Open items include real-device offline checks, guitar fingerings and lesson-score integration. |
| [Sight-reading by ear](plans/sight-reading-listen.md) | Play It as Written is live. Remaining checks cover real instruments, speakers and headphones. |
| [Score Player](plans/score-player.md) | The template and bundled repertoire are live. The proposed personal score library, dedicated host page, recording sync and sharing are separate phases. |
| [Tab Riff Trainer](plans/tab-riff-trainer.md) | Remaining checks and follow-ups for the public template. |
| [Bug hunt follow-ups](plans/bug-hunt-2026-12-06.md) | Dated findings and fixes. The [handoff](session-handoff.md#open-tasks) identifies open decisions. |
| [Improvement round, 10 December](plans/bug-hunt-2026-12-10.md) | Bugs, usability and wrong wording across the app: 14 fixes are on `main`; 21 findings (A–U) are for Bryan to decide ([E20](human-tasks.md#e20)). |
| [Bug hunt decisions, 10 December](plans/bug-hunt-decisions-2026-12-10.md) | Bryan's answers to findings A–U and a step-by-step plan for each, in eight batches. Not built yet. |
| [Mobile performance](plans/mobile-performance.md) | The performance changes shipped. Real-phone sign-in and PageSpeed checks remain. |
| [Page help](plans/page-help-chat.md) | The "?" chat is built and deployed behind the `help` flag, off until Bryan approves the privacy sentence. |
| [Faster loading](plans/performance-next.md) | Items 1–4 live (`4cd2d3f`); item 5 (`zod/mini`, Tone in the sandbox bundle) open. |
| [Shared code](plans/reuse-next.md) | Items 1–6 live (`4cd2d3f`); item 7 (repeated template pieces) and `publish-check.ts` open. |
| [Reach and sales conversion](plans/exposure-plan.md#reach-and-sales-priorities--7-december-2026) | Priority plan with AI-first measurement and reliability work, a $0 organic pilot, then conversion and growth tests. [Evidence and interviews](plans/exposure-research.md#reach-and-sales-evidence--7-december-2026), [teacher pilot](plans/tester-outreach.md#first-30-days-assignments-and-testimonials), [credit conversion](plans/competition-and-monetization.md#current-conversion-priorities--7-december-2026), and [Google Ads status](features/google-ads.md). |

**Not started**

| Plan | What it is |
|---|---|
| [Cheaper and faster AI builds](plans/ai-build-cost-and-speed.md) | Written 11 December, for Bryan to review: a prompt about a third the size chosen per request, a brief call that plans before a cheaper model writes, small changes returned as edits, and the tests that guard quality. Five decisions for Bryan. |
| [Routine editor and lesson context](plans/routine-editor-and-lesson-context.md) | A cleaner routine editor, and the lesson's notes beside a routine started from it. |
| [Song Chord Map, more robust](plans/song-chord-map-robust.md) | Improve beat, key and tempo detection in Transcribe by Ear’s Find the chords mode. The two modes shipped together in the template dedupe. |
| [Home page simplification](plans/home-page-simplification.md) | A friction pass over the Library without losing anything. |
| [Splitting the large modules](plans/large-modules.md) | `AdminPage.tsx`, `LiveRoomPage.tsx` and others, one file per commit. |
| [Dev environment](plans/dev-environment.md) | A second, complete copy of the site to deploy and test against. |

**Research behind decisions**

| Doc | What it is |
|---|---|
| [Mobile platform research](plans/mobile-app-research.md) | Original platform comparison behind the Capacitor decision. |
| [Outreach posting log](plans/outreach-posting-log.md) | Published outreach and its URLs. The [Reddit draft](plans/reddit-post.md) is available for a future post. |
| [Competition and monetization](plans/competition-and-monetization.md) | Similar products, proposed Pro and Teacher prices, margins. Billing status is in the [billing proposal](proposals/billing-and-plans.md). |

## Features and runbooks

| Doc | What it's for |
|---|---|
| [Credits](features/credits.md) | The credit ledger, packs, refunds, tax, App Check, feedback rewards, the paid TURN relay, and the two OpenRouter keys. |
| [Live lessons](features/live-lessons.md) | The video lesson room: calls, transcripts, recording, relay, and who can start and pay. |
| [Looper flow](features/looper-flow.md) | Layer recording, count-in, playback, overdub and the speaker echo checks. |
| [Search and indexing](features/search-and-indexing.md) | Public pages, Search Console, Bing, sitemaps, and checking a deploy. |
| [Admin alerts](features/admin-alerts.md) | The daily email when something needs Bryan: what it checks and the one-time Email Routing setup. |
| [Welcome email](features/welcome-email.md) | The one welcome email to new accounts (Resend): when it sends, the once-only guard, the admin switch, why Resend, and Bryan's setup. |
| [Band sound](features/band-sound.md) | The band's recorded drummers and sampled basses and guitar: sources, licences, how it falls back, how to rebuild and render it. |
| [Google Ads](features/google-ads.md) | Dated notes for the $50 Practice Lab Campaign: status, billing, and what to check before it spends. |
| [Fix Bryan's tools with Claude Code](features/edit-tools-with-claude-code.md) | Pull, edit and push one of Bryan's tools by hand from a Claude Code session, with no AI credits. Each push needs Bryan's OK naming the tool. |
| [Tool memory](features/tool-memory.md) | `lab.memory` and `<lab-shelf>`: what tools keep between visits (riffs, scores, files), where it's stored, limits, and Score Player v3. |
| [Template updates](features/template-updates.md) | Saved copies of a template offer "Update to the latest version" when the template's `version` goes up: keep-both or replace, settings kept, Not now remembered. |

## Security

| Doc | What it's for |
|---|---|
| [Security work still open](security/remaining.md) | Follow-ups from both December audits and GitHub issue 18. |
| [Security audit, 1 December 2026](security/audit-2026-12-01.md) | The original findings and how to verify each fix. |
| [Security audit, 9 December](security/audit-2026-12-09.md) | Findings from the second source review and the status of each item. |
| [Sandbox security model](security/sandbox-security.md) | How tools are isolated, input permissions, known gaps, and production header checks. |

## Reference

| Doc | What it's for |
|---|---|
| [Design system](design-system.md) | Theme tokens, reusable components and tool styling. |
| [Interview guide](reference/practice-lab-music-interview-guide.pdf) | A study guide to the product, code, services, billing and policies, with practice questions. Its GitHub links predate this reorganization. |
| [Bryan's notes](reference/bryan-notes.md) | Console links (Firebase, Search Console). |

Business details stay in `docs/notes/`, which git ignores.

## Read by code

Admin → Docs serves the Markdown, images and PDFs under `docs/` from the staff-only Worker. `apps/worker/src/docs-library.ts` also includes tracked repository Markdown such as the root README and SDK reference. A Worker deploy refreshes the library.

A smaller set is bundled for the admin chat (`apps/worker/src/admin-docs.ts`): the handoff's
current sections, `rules.md`, `setup.md`, this index, `proposals/README.md`, `code-architecture/*.md`,
`features/credits.md`, `features/live-lessons.md`, `features/search-and-indexing.md` and
`security/sandbox-security.md`. Moving or renaming one of those means editing that file. The admin page links to
`features/search-and-indexing.md` and `features/google-ads.md` on GitHub.
