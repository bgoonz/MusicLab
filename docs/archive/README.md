# Archive

Finished, retired or replaced work, kept as it was written. **Nothing here is a task list**, and a file's opening may
describe the day it was written, not today. What is live and in progress is in [HANDOFF.md](../../HANDOFF.md) and
[plans](../plans/README.md); how things work now is in [features](../README.md#features-and-runbooks).

`docs/history/`, `docs/resume/` and `docs/status.md` were folded into this folder on 29 December 2026. A code comment
naming a plan that has left `docs/plans/` means the file of the same name in one of its folders, [below](#plans);
`docs/archive/07-token-spend.md` is now in [research](#research).

| Folder | What it holds |
| --- | --- |
| [plans/](#plans) | Finished plans, and the finished halves of plans still open |
| [research/](#research) | Research behind decisions already made |
| [records/](#records) | Old session logs, handoffs and status files |
| [ideation/](ideation/README.md) | The original ideas and reports on practice tools, Apple's design principles and reaching musicians |
| [ai-build-tests-2026-12-11/](ai-build-tests-2026-12-11/README.md) | The 61 tools of the 11 December AI build tests, with Bryan's ratings |
| [resume/](resume/README.md) | One file per task, 16 to 19 December: the system HANDOFF.md replaced |

## Retired

| Archived | What it covers | Still open in |
| --- | --- | --- |
| [Retired templates](retired-templates/README.md) | Every template taken out of the catalog, last version, importable. New retirements add theirs here. | [rules.md](../rules.md#retiring-a-template) |
| [Retired pages](retired-pages/README.md) | App pages taken out, with their code ("Your audio"), and what keeps their saved data reachable. | Finished |
| [Retired agent skills](retired-skills/README.md) | Skills taken out of `.claude/skills/`, whole, with why. | Finished |
| [Retired sounds](retired-sounds/README.md) | Sounds cut after a sound review (Pad, round 1), with what plays instead. | [Sound fixes, round 1](plans/tools-and-templates/sound-fixes-round-1.md) shipped. A re-rate is task 1.2 of the [professional tool plan](../plans/product/professional-tool.md). |

## Bryan's finished tasks

Moved from [his list](../human-tasks.md): [to 10 December](completed-owner-tasks-2026-12-10.md) and
[to 16 December](completed-owner-tasks-2026-12-16.md).

## Plans

### Tools and templates

| Plan | How it ended |
| --- | --- |
| [Intuitive app](plans/tools-and-templates/intuitive-app.md) | U0 to U8 live by 18 December. Its rules are the [interaction standard](../interaction-standard.md). |
| [Home page simplification](plans/tools-and-templates/home-page-simplification.md) | Done as the intuitive app's U4, live 17 December. |
| [Friction review](plans/tools-and-templates/friction-review.md) and [what it left](plans/tools-and-templates/friction-review-leftovers.md) | Fixes live 6 December; the rest was taken over by the intuitive app plan. |
| [UX decisions](plans/tools-and-templates/ux-decisions-2026-12-07.md) | Bryan's six answers, built 7 December. |
| [UI polish](plans/tools-and-templates/ui-polish.md) | Merged. The look is the [design system](../design-system.md). |
| [Template reduction](plans/tools-and-templates/template-reduction.md) ([tasks 1 to 12](plans/tools-and-templates/template-reduction-tasks-1-12.md)), [round 2](plans/tools-and-templates/template-reduction-2.md), [round 3](plans/tools-and-templates/template-reduction-3.md) | Live 11, 11 and 12 December. |
| [Template dedupe](plans/tools-and-templates/template-dedupe.md), [polish](plans/tools-and-templates/template-polish.md), [quality](plans/tools-and-templates/template-quality.md), [first use](plans/tools-and-templates/template-first-use.md) | All live by 16 December. Leftovers are in [follow-ups](../plans/follow-ups.md). |
| [Template competitor research](plans/tools-and-templates/template-competitor-research.md), [musictheory.net gaps](plans/tools-and-templates/musictheory-net-gaps.md) | Built, except what is in [follow-ups](../plans/follow-ups.md). |
| [Looper: a loop that comes round perfectly](plans/tools-and-templates/looper-seamless.md) | Live 11 December. How it works now: [Looper flow](../features/tools/looper-flow.md). |
| [Latency and accuracy](plans/tools-and-templates/latency-and-accuracy.md) | Live: one measurement per sound output. |
| [Band players](plans/tools-and-templates/band-players.md), [music intelligence](plans/tools-and-templates/music-intelligence-plan.md) ([Bryan's original](plans/tools-and-templates/music-intelligence-plan-original.md)), [sound fixes, round 1](plans/tools-and-templates/sound-fixes-round-1.md) | Live. How the band plays now: [band sound](../features/tools/band-sound.md). |

### Songs and scores

| Plan | How it ended |
| --- | --- |
| Song Studio [1](plans/songs-and-scores/song-studio.md), [2](plans/songs-and-scores/song-studio-2.md), [3](plans/songs-and-scores/song-studio-3.md) and its [architecture on 20 December](plans/songs-and-scores/song-studio-architecture.md) | Live. What it does now is the [feature doc](../features/tools/song-studio.md); what is next is the [transcription plan](../plans/songs-and-scores/song-studio-transcription.md). |
| [Score Player](plans/songs-and-scores/score-player.md), [Tab Riff Trainer](plans/songs-and-scores/tab-riff-trainer.md), [sight reading by ear](plans/songs-and-scores/sight-reading-listen.md), [score library](plans/songs-and-scores/score-library.md) | The first releases, live. |
| [alphaTab spike](plans/songs-and-scores/alphatab-spike.md), [tab import](plans/songs-and-scores/tab-import-release.md), [SDK wave 1](plans/songs-and-scores/sdk-wave-1-release.md) | Live 6 December. |

### Website, phone and service

| Plan | How it ended |
| --- | --- |
| [Faster loading](plans/website/performance-next.md), [mobile performance](plans/website/mobile-performance.md) and its [follow-up](plans/website/mobile-performance-follow-up.md), [layout shift](plans/website/layout-shift-e1.md) | Live. The next steps are in [faster loading](../plans/code/performance-next.md). |
| [AI search](plans/website/ai-search-discoverability.md), [Community A1](plans/website/community-a1.md), [page help](plans/website/page-help-chat.md), [tables on AG Grid](plans/website/ag-grid-tables.md) | Built. Page help is still [switched off](../plans/product/page-help-chat.md). |
| [iPhone review](plans/phone-apps/iphone-review.md) | Fixes live; the nine ideas left are E12 in [Bryan's list](../human-tasks.md). |
| iPhone checks: [interruptions](plans/phone-apps/iphone-interruptions-check.md), [lock screen](plans/phone-apps/iphone-lock-screen-check.md), [shortcuts](plans/phone-apps/iphone-shortcuts-check.md), [small finish](plans/phone-apps/iphone-small-finish-check.md), [text size](plans/phone-apps/iphone-text-size-check.md) | Bryan's phone passed all five, 12 to 16 December. |
| [iPad check](plans/phone-apps/ipad-check.md) | Never run on a real iPad: Bryan has none. |
| [Capacitor phases 0 to 4](plans/phone-apps/capacitor-phases.md), [mobile app comparison](plans/phone-apps/mobile-app.md), [platform research](plans/phone-apps/mobile-app-research.md) | Capacitor was chosen and shipped ([reference](../plans/phone-apps/capacitor-app.md)). |
| [Age labels](plans/phone-apps/app-store-age-labels.md), [App Store legal wording](plans/phone-apps/app-store-legal-draft.md) | Shipped with 1.0. |
| [AI build failures](plans/ai-builds/build-reliability.md), [builder prompt](plans/ai-builds/builder-prompt-capabilities.md), [token spend](plans/ai-builds/reduce-ai-token-spend.md) | Live. What is left: [reliability](../plans/ai-and-money/build-reliability.md), [cost](../plans/ai-and-money/ai-build-cost-and-speed.md). |

<a id="adoption"></a>

### Reaching musicians

All replaced on 30 December by the [adoption plan](../plans/reaching-musicians/adoption-plan.md), the only one now.

| Plan | How it ended |
| --- | --- |
| [Exposure plan](plans/reaching-musicians/exposure-plan.md) | Three Reddit posts went out and the ads were paused. Its $150 search pilot never ran. |
| [Outreach checklist](plans/reaching-musicians/tester-outreach.md), 150 places | None of its messages were sent. Its best ideas are in the plan's Part B. |
| [Growth and search](plans/reaching-musicians/growth-and-search.md) | Sitemap, consoles and the `www` redirect done; the rest moved to the plan's Part A. |
| [First practice and retention](plans/reaching-musicians/first-practice-and-retention.md) | Events and return counters live. The study of eight people is the plan's step B4. |
| [Reddit post draft](plans/reaching-musicians/reddit-post.md) | Never posted. |

### Code and ways of working

| Plan | How it ended |
| --- | --- |
| Bug hunts: [6 December](plans/code/bug-hunt-2026-12-06.md), [10 December](plans/code/bug-hunt-2026-12-10.md) and its [decisions](plans/code/bug-hunt-decisions-2026-12-10.md), [15 December](plans/code/bug-hunt-2026-12-15.md) | Fixes live. Findings still open are in [plans](../plans/README.md#code-and-tooling). |
| [Codebase survey](plans/code/codebase-survey.md), [reusability audit](plans/code/reusability-audit.md), [shared code](plans/code/reuse-next.md), [easy wins](plans/code/easy-wins.md) | Done; the rest is in [code reuse](../plans/code/code-reuse-2026-12-15.md). |
| [Splitting the large modules](plans/code/large-modules.md) | Replaced by the [refactor plan](../plans/code/refactor-plan.md). |
| [Faster checks](plans/code/faster-checks.md), [multi-agent workflow](plans/code/workflow.md), [test trim](plans/code/test-trim.md) | Done. How it works now: [rules](../rules.md#the-mac) and [testing](../code-architecture/10-testing.md). |
| [Agent coordination](plans/code/agent-coordination.md) | Dropped. Path claims were retired on 19 December; HANDOFF.md replaced them. |

## Research

| Research | What it led to |
| --- | --- |
| [Review of 10 December](research/review-2026-12-10.md) | The [investigations](../investigations/README.md) |
| [Preflight of the three first-practice routes](research/01-05-preflight-2026-12-10.md) | [First practice and retention](plans/reaching-musicians/first-practice-and-retention.md) |
| [Exposure research](research/exposure-research.md), 3 to 7 December | The [adoption plan](../plans/reaching-musicians/adoption-plan.md), with [newer research](../plans/reaching-musicians/adoption-research.md) |
| [iPhone microphone inventory](research/ios-mic-audio-inventory-2026-12-10.md) | The [audio checklist](../plans/phone-apps/iphone-mic-audio-checklist.md) |
| [Builder token spend](research/07-token-spend.md) | [Cheaper and faster builds](../plans/ai-and-money/ai-build-cost-and-speed.md) |
| [Agent coordination](research/08-agent-coordination.md): [products](research/08-agent-coordination-notes/products.md), [tokens](research/08-agent-coordination-notes/tokens.md), [watching](research/08-agent-coordination-notes/watching.md) | Path claims, since dropped |
| [Multi-agent token economics](research/09-multi-agent-token-economics.md), with its [notes](research/09-multi-agent-token-economics-notes/) | The [working rules](../rules.md) |
| [Usability notes, 17 December](usability-2026-12-17-evidence/README.md) | The [intuitive app plan](plans/tools-and-templates/intuitive-app.md) |
| [Professionalization pass 3 notes](professionalization-pass-3-evidence/README.md) | [Pass 3](../plans/product/professionalization-pass-3.md) |
| Screenshots of [U1](u1-quick-fixes-shots/), [U2](u2-one-tool-page-shots/) and [U4](u4-home-shots/) | The [log](../log/README.md) of each |

## Records

| Record | What it covers |
| --- | --- |
| Session logs: [1 to 4](records/session-log-2026-12-01-to-04.md), [5 to 7](records/session-log-2026-12-05-to-07.md), [8](records/session-log-2026-12-08.md), [9 to 10 December](records/session-log-2026-12-09-to-10.md) | What each session did. From 10 December on: [log](../log/README.md) |
| [Releases of 6 December](records/current-state-2026-12-06.md), [handoff of 10 December](records/handoff-snapshot-2026-12-10.md), [status of 10](records/status-2026-12-10.md) and [19 December](records/status-2026-12-19.md), handoff entries of [20 and 21 December](records/handoff-entries-2026-12-21.md) and [to 30 December](records/handoff-entries-2026-12-30.md) | The state of things on those days |
| [Roadmap, phases 1 to 23](records/roadmap.md) | The original rewrite. Other docs still cite its phase numbers. |
| [Branches of 1 December](records/pending-work-branches.md) | How they landed, and the numbered product decisions other docs cite |
| [The 33 tasks of 3 December](records/autonomous-tasks.md) | All merged |
| [Sound review, round 1](records/sound-review-round-1.md) | Bryan's 74 ratings, 12 December |
| [Worktrees on 15 December](records/remaining-worktrees-2026-12-15.md), [branches archived 16 December](records/archived-branches-2026-12-16.md) | Snapshots; today's list is `npm run status` |

## Archived branches

A finished branch is archived as a tag, `archive/<branch>`, before it is deleted. `git tag -l 'archive/*'` lists them, and
`git branch <branch> archive/<branch>` brings one back.
