# Practice Lab docs

Which file to open for what. Every kind of document has one home.

| You want to know… | Open |
|---|---|
| Who is on what: the unfinished work on this Mac, in either Claude account | `npm run who`, before you start |
| What's live, parked branches, the last session's handoff | [HANDOFF.md](../HANDOFF.md), before you start; `npm run status` for live commits and worktrees |
| What is in focus (three things at most), and every unfinished branch with its next step | [focus-and-parked-work.md](focus-and-parked-work.md) |
| How to pick up where the last chat left off, on either Claude account or another agent | [agent-handoff.md](agent-handoff.md) |
| A gotcha in the area you're touching | [gotchas/](gotchas/README.md), one file per area |
| What a session did | [HANDOFF.md](../HANDOFF.md)'s Recent and Latest; before 19 December 2026, [log/](log/README.md) |
| What only Bryan can do (dashboards, secrets, decisions, outreach), ranked | [human-tasks.md](human-tasks.md). Add the item there when the work needs him. |
| What changed that a person should try, with steps (phones, headphones, listening) | [test-later.md](test-later.md). Add an entry with any change a person would notice. |
| What can charge the owners or maintainers | [spend.md](spend.md): usage, renewals, fees, free-plan cliffs, paused ads, and commands that spend. |
| How to work here: starting, committing, deploying | [AGENTS.md](../AGENTS.md), then [rules.md](rules.md) |
| What stops a push to GitHub, and where work goes that mustn't be public yet | [push-check.md](push-check.md) |
| What was live before each deploy, and how to roll back | [rollback.md](rollback.md). `node scripts/deploy.mjs row …` adds the row before a deploy. |
| How to set up a computer and publish | [setup.md](setup.md) |
| How the code fits together | [code-architecture/](code-architecture/README.md), and the SDK's [REFERENCE.md](../packages/sdk/REFERENCE.md) |
| How musicians find us: the one adoption plan, the texts ready to post, and what has been posted | [plans/reaching-musicians/adoption-plan.md](plans/reaching-musicians/adoption-plan.md) |
| What to build next | [proposals/](proposals/README.md): one ranked list of open proposals, then the docs by area |
| A piece of work with steps | [plans/](plans/README.md). A short session: [follow-ups](plans/follow-ups.md) |
| Research findings and study designs | [investigations/](investigations/README.md) |
| How a feature works, or a runbook | [features/](#features-and-runbooks), below |
| Security | [security/](#security), below |
| What happened before | [archive/](archive/README.md): finished plans and research, old logs, retired templates and sounds, the original ideas. Nothing in it is a task list. |

## Plans

Work with steps left is in [plans/](plans/README.md), grouped by area. A plan's status is the first paragraph under its
title and only there; `npm run plans` prints them all. Finished plans are in [archive/plans](archive/README.md#plans).

## Features and runbooks

| Doc | What it's for |
|---|---|
| [Credits](features/app/credits.md) | The credit ledger, packs, refunds, tax, App Check, feedback rewards, the paid TURN relay, and the two OpenRouter keys. |
| [Other people's text in AI prompts](features/app/ai-material-rule.md) | Which text the AI follows and which is only material, and why text can't close its block early. |
| [Spend](spend.md) | Every source that can charge owners or maintainers: caps, dashboards, paused ads, and free plans that bill if they change. |
| [Song Studio](features/tools/song-studio.md) | From a recording to its chords, lead sheet, full score and separated instruments; the benchmarks and limits. |
| [Play It as Written](features/tools/play-it-as-written.md) | How the sight-reading tool judges playing, when the on-screen keys count, and looping the weakest bars. |
| [Tab Riff Trainer](features/tools/tab-riff-trainer.md) | Its two sides, Practice and Write my own, and what was left out on purpose. |
| [Score library](features/tools/score-library.md) | The bundled scores and tabs, and what they don't cover. |
| [My files](features/app/my-files.md) | Where every save goes, on the website and the phones. |
| [Named setups](features/tools/setups.md) | Saving a tool's settings under a name. |
| [iOS Settings page](features/app/ios-settings.md) | The app's own page in the iPhone's Settings. |
| [Live lessons](features/app/live-lessons.md) | The video lesson room: calls, transcripts, recording, relay, and who can start and pay. |
| [Looper flow](features/tools/looper-flow.md) | Layer recording, count-in, playback, overdub and the speaker echo checks. |
| [Search and indexing](features/operations/search-and-indexing.md) | Public pages, Search Console, Bing, sitemaps, and checking a deploy. |
| [Daily health check](features/operations/health-check.md) | `/health-check`, on demand only: what each Admin › System dashboard and deploy marker tells us, and the OK / Look / Problem thresholds (their one home). |
| [Admin alerts](features/operations/admin-alerts.md) | The daily email when something needs Bryan: what it checks and the one-time Email Routing setup. |
| [Pictures in feedback](features/app/feedback-pictures.md) | Pictures and speaking in the feedback form: how pictures stay private, why email, what the phone apps still need, and the privacy draft. |
| [Welcome email](features/app/welcome-email.md) | The one welcome email to new accounts (Resend): when it sends, the once-only guard, the admin switch, why Resend, and Bryan's setup. |
| [Tool pictures](features/tools/tool-pictures.md) | The drawn picture on a new tool's card: when it is made, what it costs, how to turn it on, and drawing the tools that have none. |
| [Band sound](features/tools/band-sound.md) | The band's recorded drummers and sampled basses and guitar: sources, licences, how it falls back, how to rebuild and render it. |
| [Google Ads](features/operations/google-ads.md) | Dated notes for the $50 Practice Lab Campaign: status, billing, and what to check before it spends. |
| [Fix Bryan's tools with Claude Code](features/operations/edit-tools-with-claude-code.md) | Pull, edit and push one of Bryan's tools by hand from a Claude Code session, with no AI credits. Each push needs Bryan's OK naming the tool. |
| [Practice time](features/app/practice-time.md) | Free-play practice time for any tool: what counts, the 60-second minimum, pauses, hidden tabs, why a routine drill isn't counted twice, and the record's shape. |
| [Tool memory](features/tools/tool-memory.md) | `lab.memory` and `<lab-shelf>`: what tools keep between visits (riffs, scores, files), where it's stored, limits, and Score Player v3. |
| [Template updates](features/tools/template-updates.md) | Saved copies of a template offer "Update to the latest version" when the template's `version` goes up: keep-both or replace, settings kept, Not now remembered. |
| [Listening bench](features/tools/listening-bench.md) | The tuner and clock benches: what each measures without ears, the one command for each, the first baseline (11 December), and what misses the professional tool plan's targets, worst first. |
| [Sound review](features/tools/sound-review.md) | The staff page to rate every sound (Keep, Fix, Cut): the rendered clips, how to re-render them, what the machine flags and where ratings are saved. |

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
| [Retries](retries.md) | Every service we call, how often each is asked again and why, and what the person sees when it still fails. |
| [Design system](design-system.md) | Theme tokens, reusable components and tool styling. |
| [Interaction standard](interaction-standard.md) | How every page and tool behaves: one bright button, Start and Settings, Undo, the words to use. |
| [Interview guide](reference/practice-lab-music-interview-guide.pdf) | A study guide to the product, code, services, billing and policies, with practice questions. A snapshot: its GitHub links and file names are from before the docs moved. |
| [Console links](reference/bryan-notes.md) | Firebase and Search Console. |
| [App Store screenshots](app-store/screenshots/) | The images uploaded with the listing. |

Business details stay in `docs/notes/`, which git ignores.

## Read by code

Admin → Docs serves the Markdown, images and PDFs under `docs/` from the staff-only Worker (the App Store screenshots are listed by name only, "not bundled"). `apps/worker/src/admin/docs-library.ts` also includes tracked repository Markdown such as the root README and SDK reference. A Worker deploy refreshes the library; "Docs as of <date>" over the contents is the date of the commit it was built from.

A smaller set is bundled for the admin chat (`apps/worker/src/admin/admin-docs.ts`): `HANDOFF.md`, `rules.md`, `setup.md`, this index, `proposals/README.md`, `code-architecture/*.md`,
`features/app/credits.md`, `features/app/live-lessons.md`, `features/operations/search-and-indexing.md` and
`security/sandbox-security.md`. Moving or renaming one of those means editing that file. The admin page links to
`features/operations/search-and-indexing.md` and `features/operations/google-ads.md` on GitHub.
