# Practice Lab docs

Which file to open for what. Every kind of document has one home.

| You want to know… | Open |
|---|---|
| What's live, who is changing what, open tasks, unfinished branches | [session-handoff.md](session-handoff.md). Read through Open tasks, then stop. |
| A task a session already started, including one paused when credits ran out | [resume/](resume/README.md). Run `node scripts/resume-status.mjs` and open that one file. |
| What only Bryan can do (dashboards, secrets, decisions, real-device tests, outreach), ranked | [human-tasks.md](human-tasks.md). Add the item there when the work needs him. A resume file stores the id only. |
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
| [AI search discoverability](plans/ai-search-discoverability.md) | Research done 16 December (what each AI engine's crawler is for, llms.txt, structured data, Cloudflare), with sources. llms.txt key facts, llms-full.txt and publisher data built for review. Five decisions for Bryan at its end. |
| [Latency and accuracy](plans/latency-and-accuracy.md) | Built 16 December on `claude/rhythm-timing-headphones-aa8f33`, for the orchestrator to review, merge and deploy: one measured timing offset per speaker or headphones (pass 3 package D2, T-12), the latency bench and the public `/accuracy` page. Bryan's AirPods check is [C19](human-tasks.md#c19). |
| [Looper: a loop that comes round perfectly](plans/looper-seamless.md) | Plan written 11 December, nothing built. The pause before the restart is the 10 December trim muting ringing notes (0.35 s on 2 bars at 90 BPM); tasks A1–A5 fix the seam, B1–B4 the feel on a phone. |
| [Remaining worktrees](plans/remaining-worktrees.md) | The 11 worktrees left after the 15 December cleanup: what each holds, what is left, and when it can go. Five active, M12 held, three merged with one step left, three kept or for Bryan to decide. |
| [Band players](plans/band-players.md) | Live (`c1781ca2`). Only recording our own parts is left, and Bryan parked it. |
| [Template reduction, round 3](plans/template-reduction-3.md) | Built 12 December on `claude/template-reduction-3`, for the orchestrator to review, merge and deploy: 29 templates to 25. Loop a Passage (Video Loop Practice and Transcribe by Ear), Tuner and Drone (Chromatic Tuner and Intonation Drone), Chord Play-Along shows the chord shapes (Chord Voicing Lab), the Spaced-Repetition Theory Quiz retired (still an AI example). |
| [Template reduction, round 2](plans/template-reduction-2.md) | Done 11 December, merged and live (see the handoff): saved progress follows a merged tool, Fretboard Finder is in Shapes, Scale Reader is in the Staff Reader (settings limit 24), Staff Reader and Writer open each other, the four ear trainers are one Ear Trainer, the three timing drills one Timing Trainer, and Wait-Mode Play-Along is Play It as Written's Wait for me (the AI builder's curated examples stay the one-tool versions, in `packages/generator/examples/`). Plan: 37 templates to 28 with nothing lost (one Ear Trainer, Fretboard Finder into Shapes, one Timing Trainer, Wait-Mode into Play It as Written, video and recording loops together, Scale Reader into the Reader). Six decisions for Bryan are listed at its end. |
| [Template reduction](plans/template-reduction.md) | Tasks 1–10 and 12 are live (`85a64405`). The plan is only Task 11, the chord chart in Loop a Passage's My recording (Transcribe by Ear until 12 December). |
| [AI build failures](plans/build-reliability.md) | Guards shipped on 7 December. Compare production failures with the original 29% baseline and investigate paid calls with missing cost. |
| [Capacitor app](plans/capacitor-app.md) | How the shipped app works, plus what's left: submit the iPhone app ([A24](human-tasks.md#a24)) and Android. The build phases are [archived](archive/archive-capacitor-phases.md). The comparison that chose Capacitor is in [history](history/plans/mobile-app.md). |
| [App Review risks](plans/app-review-risks.md) | The final pass before submitting the iPhone app (10 December): what was fixed, each guideline's risk, and the checks only a real iPhone can do. |
| [iPhone mic and sound checklist](plans/iphone-mic-audio-checklist.md) | Real-device checks arising from builds 2–5. Use the latest TestFlight build and the [Looper flow](features/looper-flow.md) for later overdub changes. |
| [iPhone calls, Siri and headphones check](plans/iphone-interruptions-check.md) | Phone app task M7: what the app does when the phone takes the sound or headphones go away, and Bryan's ten-minute check ([C12](human-tasks.md#c12)). |
| [iPhone text size check](plans/iphone-text-size-check.md) | Phone app task M8: the app's text follows the phone's text size, with caps, and Bryan's five-minute look ([C13](human-tasks.md#c13)). |
| [iPhone small finish check](plans/iphone-small-finish-check.md) | Phone app tasks M9 and M10: dark launch, the top bar held sideways, no bounce, and the taps you can feel ([C14](human-tasks.md#c14)). |
| [App Store listing](plans/app-store-listing.md) | Listing text as entered in App Store Connect, age rating, App Privacy answers, screenshots and review notes for the first iOS submission, and what's left before submitting. Terms and Privacy changes for the app: [legal draft](history/plans/app-store-legal-draft.md) (published in the pages 10 December). Age labels for Community tools (4.7.5): [decision](plans/app-store-age-labels.md). |
| [iPhone review](plans/iphone-review.md) | How every page and tool looks in iPhone Safari (WebKit, 3 iPhones, light/dark, landscape): 26 findings, 16 fixed and live with the release in its rollback row; the rest explained. |
| [Template competitor research](plans/template-competitor-research.md) | The SDK and template changes are merged. Left: real-instrument checks and four follow-ups. |
| [Friction review](plans/friction-review.md) | Ranked fixes for Library, Community, Templates and all tools. Page shell and the 33-template pass are live (`a8be41b`, `d5a60e5`); first screens, shared "More options" and per-tool items are left. |
| [Score library](plans/score-library.md) | 107 bundled scores and tabs shipped in `8b72c006`. Open items include real-device offline checks, guitar fingerings and lesson-score integration. |
| [Sight-reading by ear](plans/sight-reading-listen.md) | Play It as Written is live. Remaining checks cover real instruments, speakers and headphones. |
| [Score Player](plans/score-player.md) | The template and bundled repertoire are live. The proposed personal score library, dedicated host page, recording sync and sharing are separate phases. |
| [Tab Riff Trainer](plans/tab-riff-trainer.md) | Remaining checks and follow-ups for the public template. |
| [Bug hunt, 15 December](plans/bug-hunt-2026-12-15.md) | About 85 findings from twelve reviewers; 46 fixed on `claude/bug-hunt-parallel-subagents-ec8025`. Twelve decisions open ([E25](human-tasks.md#e25)), and a list of smaller unassigned fixes. |
| [Bug hunt follow-ups](plans/bug-hunt-2026-12-06.md) | Five decisions still open ([E1](human-tasks.md#e1)). The fixes are [archived](archive/archive-bug-hunt-2026-12-06.md). |
| [Mobile performance](plans/mobile-performance.md) | The performance changes shipped. Real-phone sign-in and PageSpeed checks remain. |
| [Page help](plans/page-help-chat.md) | The "?" chat is built and deployed behind the `help` flag, off until Bryan approves the privacy sentence. |
| [Faster loading](plans/performance-next.md) | Items 1–4 live (`4cd2d3f`); item 5 (`zod/mini`, Tone in the sandbox bundle) open. |
| [Shared code](plans/reuse-next.md) | Items 1–6 live (`4cd2d3f`); item 7 (repeated template pieces) and `publish-check.ts` open. |
| [Reach and sales conversion](plans/exposure-plan.md#reach-and-sales-priorities--7-december-2026) | Priority plan with AI-first measurement and reliability work, a $0 organic pilot, then conversion and growth tests. [Evidence and interviews](plans/exposure-research.md#reach-and-sales-evidence--7-december-2026), [teacher pilot](plans/tester-outreach.md#first-30-days-assignments-and-testimonials), [credit conversion](plans/competition-and-monetization.md#current-conversion-priorities--7-december-2026), and [Google Ads status](features/google-ads.md). |
| [Professional tool plan](plans/professional-tool.md) | Decisions answered 11 December. Listening bench, practice time and speed checks are in. The tuner part of task 1.1 is in progress. The privacy wording for return-visit counters is approved ([E23](human-tasks.md#e23)); the counters themselves are not built yet. |
| [Template polish](plans/template-polish.md) | Desktop and phone checks for all 25 templates, fixes in nine, and follow-up work for template quality. |
| [Layout shift under 0.1 (E1)](plans/layout-shift-e1.md) | Built 15 December on `claude/layout-shift-e1-64ec39`, for the orchestrator: every swept page under 0.1 in Chromium (Community 0.80 to 0.001, Tab Riff 0.62 to 0.0001); `npm run test:layout-shift` checks the built, pre-rendered site. |
| [Professionalization, pass 3](plans/professionalization-pass-3.md) | Report of 12 December: about 170 findings across the website, the phone app and the tools, ranked causes for the blank Community page, what rivals do, seven ways to stand out, and 17 work packages for the orchestrator to hand out. Nothing built. Eight decisions for Bryan at its end. |
| [Professional phone app plan](plans/professional-phone-app.md) | Decisions answered 11 December ([E24](human-tasks.md#e24)). Wave 1 (version check, native keep-awake) is in flight. |
| [Cheaper and faster AI builds](plans/ai-build-cost-and-speed.md) | Steps 1–4 are on (11 December). Watch Build usage for a week, then step 5. |
| [Refactor plan](plans/refactor-plan.md) | A1–A6 are merged. The looper move waits on the echo-cancel experiment. Group B waits until after the iPhone submission. C0 (source-map report) is unassigned. |
| [Code reuse](plans/code-reuse-2026-12-15.md) | Report of 15 December. Five places two copies can disagree, a short list to fold in beside other work, and what to leave alone. Nothing built. |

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
| [Live lessons](features/live-lessons.md) | The video lesson room: calls, transcripts, recording, relay, and who can start and pay. |
| [Looper flow](features/looper-flow.md) | Layer recording, count-in, playback, overdub and the speaker echo checks. |
| [Search and indexing](features/search-and-indexing.md) | Public pages, Search Console, Bing, sitemaps, and checking a deploy. |
| [Daily health check](features/health-check.md) | `/health-check`, on demand only: what each Admin › System dashboard and deploy marker tells us, and the OK / Look / Problem thresholds (their one home). |
| [Admin alerts](features/admin-alerts.md) | The daily email when something needs Bryan: what it checks and the one-time Email Routing setup. |
| [Welcome email](features/welcome-email.md) | The one welcome email to new accounts (Resend): when it sends, the once-only guard, the admin switch, why Resend, and Bryan's setup. |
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
| [Interview guide](reference/practice-lab-music-interview-guide.pdf) | A study guide to the product, code, services, billing and policies, with practice questions. Its GitHub links predate this reorganization. |
| [Bryan's notes](reference/bryan-notes.md) | Console links (Firebase, Search Console). |

Business details stay in `docs/notes/`, which git ignores.

## Read by code

Admin → Docs serves the Markdown, images and PDFs under `docs/` from the staff-only Worker (the App Store screenshots are listed by name only, "not bundled"). `apps/worker/src/docs-library.ts` also includes tracked repository Markdown such as the root README and SDK reference. A Worker deploy refreshes the library.

A smaller set is bundled for the admin chat (`apps/worker/src/admin-docs.ts`): the handoff's
current sections, `rules.md`, `setup.md`, this index, `proposals/README.md`, `code-architecture/*.md`,
`features/credits.md`, `features/live-lessons.md`, `features/search-and-indexing.md` and
`security/sandbox-security.md`. Moving or renaming one of those means editing that file. The short resume
rules travel inside `rules.md`. The full steps in `resume/README.md` stay out of that bundle. The admin page links to
`features/search-and-indexing.md` and `features/google-ads.md` on GitHub.
