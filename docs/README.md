# Practice Lab docs

Which file to open for what. Every kind of document has one home.

| You want to know… | Open |
|---|---|
| What's live, who is on what, parked branches, the last session's handoff | [HANDOFF.md](../HANDOFF.md), before you start; `npm run status` for live commits and worktrees |
| What is in focus (three things at most), and every unfinished branch with its next step | [focus-and-parked-work.md](focus-and-parked-work.md) |
| What was in flight before an account or provider switch (Claude ↔ Claude, Claude ↔ Codex), and where to pick it up | [agent-handoff.md](agent-handoff.md). Overwrite its snapshot before a switch. |
| A gotcha in the area you're touching | [gotchas/](gotchas/README.md), one file per area |
| What a session did | [HANDOFF.md](../HANDOFF.md)'s Recent and Latest; before 19 December 2026, [log/](log/README.md) |
| What only Bryan can do (dashboards, secrets, decisions, outreach), ranked | [human-tasks.md](human-tasks.md). Add the item there when the work needs him. |
| What changed that a person should try, with steps (phones, headphones, listening) | [test-later.md](test-later.md). Add an entry with any change a person would notice. |
| What can charge the owners or maintainers | [spend.md](spend.md): usage, renewals, fees, free-plan cliffs, paused ads, and commands that spend. |
| How to work here: starting, committing, deploying | [AGENTS.md](../AGENTS.md), then [rules.md](rules.md) |
| What was live before each deploy, and how to roll back | [rollback.md](rollback.md). `node scripts/deploy.mjs row …` adds the row before a deploy. |
| How to set up a computer and publish | [setup.md](setup.md) |
| How the code fits together | [code-architecture/](code-architecture/README.md), and the SDK's [REFERENCE.md](../packages/sdk/REFERENCE.md) |
| What to build next | [proposals/](proposals/README.md): one ranked list of open proposals, then the docs by area |
| A piece of work with steps | [plans/](#plans), below |
| Research findings and study designs | [Investigations](investigations/README.md) |
| How a feature works, or a runbook | [features/](#features-and-runbooks), below |
| Security | [security/](#security), below |
| What happened before | [history/](history/README.md): old log entries and retired gotchas, the archived roadmap, finished plans, the original idea docs; [archive/](archive/README.md): the finished parts of plans still in progress |

## Plans

Work with steps left. A plan's status lives in one place: the first paragraph under its title (date and where it
stands). This index lists plans without status, so it never goes stale. Never archive a plan with unfinished work;
if in doubt, keep it here as in progress. When a plan is finished, move it to [history/plans](history/README.md#finished-plans)
with a line saying how it ended.

**In progress** (each plan's status is the first paragraph under its title, and only there; `npm run plans` lists them all with it)

- [Sheet music and practice ideas from Aria](plans/aria-sheet-music.md)
- [Song Studio transcription for practice](plans/song-studio-transcription.md)
- [Practice improvements for returning musicians](plans/practice-improvements.md)
- [My files: every save in one organized folder](plans/my-files.md)
- [My files sync through the musician's Google Drive or Dropbox](plans/my-files-sync.md)
- [Image style test: replacing the AI-looking artwork](plans/image-style-test.md)
- [AI search discoverability](plans/ai-search-discoverability.md)
- [Latency and accuracy](plans/latency-and-accuracy.md)
- [Looper: a loop that comes round perfectly](plans/looper-seamless.md)
- [Remaining worktrees](plans/remaining-worktrees.md)
- [Band players](plans/band-players.md)
- [Template quality](plans/template-quality.md)
- [Template reduction, round 3](plans/template-reduction-3.md)
- [Template reduction, round 2](plans/template-reduction-2.md)
- [Template reduction](plans/template-reduction.md)
- [AI build reliability and quality](plans/build-reliability.md)
- [Credit reconciliation](plans/credit-reconciliation.md)
- [First practice and retention](plans/first-practice-and-retention.md)
- [Offline practice and physical device checks](plans/mobile-offline.md)
- [Capacitor app](plans/capacitor-app.md)
- [App Review risks](plans/app-review-risks.md)
- [iPhone mic and sound checklist](plans/iphone-mic-audio-checklist.md)
- [iPhone calls, Siri and headphones check](plans/iphone-interruptions-check.md)
- [iPhone text size check](plans/iphone-text-size-check.md)
- [iPhone small finish check](plans/iphone-small-finish-check.md)
- [App Store listing](plans/app-store-listing.md)
- [iPhone review](plans/iphone-review.md)
- [Template competitor research](plans/template-competitor-research.md)
- [Intuitive app: one way to do each thing](plans/intuitive-app.md)
- [Friction review](plans/friction-review.md)
- [Score library](plans/score-library.md)
- [Sight-reading by ear](plans/sight-reading-listen.md)
- [Score Player](plans/score-player.md)
- [Tab Riff Trainer](plans/tab-riff-trainer.md)
- [Bug hunt, 15 December](plans/bug-hunt-2026-12-15.md)
- [Bug hunt follow-ups](plans/bug-hunt-2026-12-06.md)
- [Mobile performance](plans/mobile-performance.md)
- [Page help](plans/page-help-chat.md)
- [Faster loading](plans/performance-next.md)
- [Shared code](plans/reuse-next.md)
- [Reach and sales conversion](plans/exposure-plan.md#reach-and-sales-priorities--7-december-2026)
- [Professional tool plan](plans/professional-tool.md)
- [Template polish](plans/template-polish.md)
- [Layout shift under 0.1 (E1)](plans/layout-shift-e1.md)
- [Professionalization, pass 3](plans/professionalization-pass-3.md)
- [Professional phone app plan](plans/professional-phone-app.md)
- [Cheaper and faster AI builds](plans/ai-build-cost-and-speed.md)
- [Refactor plan](plans/refactor-plan.md)
- [Code reuse](plans/code-reuse-2026-12-15.md)
- [Agent coordination: what is left](plans/agent-coordination.md)
- [Multi-agent workflow and verification](plans/workflow.md)

**Not started**

| Plan | What it is |
|---|---|
| [Routine editor and lesson context](plans/routine-editor-and-lesson-context.md) | A cleaner routine editor, and the lesson's notes beside a routine started from it. |
| [Song Chord Map, more robust](plans/song-chord-map-robust.md) | Improve beat, key and tempo detection in Transcribe by Ear’s Find the chords mode. The two modes shipped together in the template dedupe. |
| [Home page simplification](plans/home-page-simplification.md) | A friction pass over the Library without losing anything. |
| [Splitting the large modules](plans/large-modules.md) | `AdminPage.tsx`, `LiveRoomPage.tsx` and others, one file per commit. |
| [Dev environment](plans/dev-environment.md) | A second, complete copy of the site to deploy and test against. |

**Research behind decisions**

| Doc | What it is |
|---|---|
| [Outreach posting log](plans/outreach-posting-log.md) | Published outreach and its URLs. The [Reddit draft](plans/reddit-post.md) is available for a future post. |
| [Competition and monetization](plans/competition-and-monetization.md) | Similar products, proposed Pro and Teacher prices, margins. Billing status is in the [billing proposal](proposals/billing-and-plans.md). |

## Features and runbooks

| Doc | What it's for |
|---|---|
| [Credits](features/credits.md) | The credit ledger, packs, refunds, tax, App Check, feedback rewards, the paid TURN relay, and the two OpenRouter keys. |
| [Spend](spend.md) | Every source that can charge owners or maintainers: caps, dashboards, paused ads, and free plans that bill if they change. |
| [Live lessons](features/live-lessons.md) | The video lesson room: calls, transcripts, recording, relay, and who can start and pay. |
| [Looper flow](features/looper-flow.md) | Layer recording, count-in, playback, overdub and the speaker echo checks. |
| [Search and indexing](features/search-and-indexing.md) | Public pages, Search Console, Bing, sitemaps, and checking a deploy. |
| [Daily health check](features/health-check.md) | `/health-check`, on demand only: what each Admin › System dashboard and deploy marker tells us, and the OK / Look / Problem thresholds (their one home). |
| [Admin alerts](features/admin-alerts.md) | The daily email when something needs Bryan: what it checks and the one-time Email Routing setup. |
| [Welcome email](features/welcome-email.md) | The one welcome email to new accounts (Resend): when it sends, the once-only guard, the admin switch, why Resend, and Bryan's setup. |
| [Tool pictures](features/tool-pictures.md) | The drawn picture on a new tool's card: when it is made, what it costs, how to turn it on, and drawing the tools that have none. |
| [Band sound](features/band-sound.md) | The band's recorded drummers and sampled basses and guitar: sources, licences, how it falls back, how to rebuild and render it. |
| [Google Ads](features/google-ads.md) | Dated notes for the $50 Practice Lab Campaign: status, billing, and what to check before it spends. |
| [Fix Bryan's tools with Claude Code](features/edit-tools-with-claude-code.md) | Pull, edit and push one of Bryan's tools by hand from a Claude Code session, with no AI credits. Each push needs Bryan's OK naming the tool. |
| [Practice time](features/practice-time.md) | Free-play practice time for any tool: what counts, the 60-second minimum, pauses, hidden tabs, why a routine drill isn't counted twice, and the record's shape. |
| [Tool memory](features/tool-memory.md) | `lab.memory` and `<lab-shelf>`: what tools keep between visits (riffs, scores, files), where it's stored, limits, and Score Player v3. |
| [Template updates](features/template-updates.md) | Saved copies of a template offer "Update to the latest version" when the template's `version` goes up: keep-both or replace, settings kept, Not now remembered. |
| [Listening bench](features/listening-bench.md) | The tuner and clock benches: what each measures without ears, the one command for each, the first baseline (11 December), and what misses the professional tool plan's targets, worst first. |
| [Sound review](features/sound-review.md) | The staff page to rate every sound (Keep, Fix, Cut): the rendered clips, how to re-render them, what the machine flags and where ratings are saved. |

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
| [Interaction standard](interaction-standard.md) | How every page and tool behaves: one bright button, Start and Settings, Undo, the words to use. |
| [Interview guide](reference/practice-lab-music-interview-guide.pdf) | A study guide to the product, code, services, billing and policies, with practice questions. Its GitHub links predate this reorganization. |
| [Bryan's notes](reference/bryan-notes.md) | Console links (Firebase, Search Console). |

Business details stay in `docs/notes/`, which git ignores.

## Read by code

Admin → Docs serves the Markdown, images and PDFs under `docs/` from the staff-only Worker (the App Store screenshots are listed by name only, "not bundled"). `apps/worker/src/docs-library.ts` also includes tracked repository Markdown such as the root README and SDK reference. A Worker deploy refreshes the library.

A smaller set is bundled for the admin chat (`apps/worker/src/admin-docs.ts`): `status.md`, `rules.md`, `setup.md`, this index, `proposals/README.md`, `code-architecture/*.md`,
`features/credits.md`, `features/live-lessons.md`, `features/search-and-indexing.md` and
`security/sandbox-security.md`. Moving or renaming one of those means editing that file. The short resume
rules travel inside `rules.md`. The full steps in `resume/README.md` stay out of that bundle. The admin page links to
`features/search-and-indexing.md` and `features/google-ads.md` on GitHub.
