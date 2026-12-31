> Snapshot, 15 December 2026, archived 16 December. Every worktree below has since been merged, removed or replaced. Do not act on the Next lines. The current list is [the plan](remaining-worktrees-2026-12-15.md) and `npm run status`.

# Remaining worktrees (15 December 2026)

Status: **open.** The 11 worktrees left after the [15 December cleanup](../../log/archive-to-2026-12-16.md), each with
what it holds, what is left, and when it can go. The handoff's
[Work in progress](status-2026-12-19.md#work-in-progress) stays the short list; this file is the detail for
whoever picks one up. When a worktree here is removed, move its section to **Removed** with the date. When none
is left, move this file to [history/plans](../README.md#plans) with a line saying how it ended.

## Before you touch one

- **Check it again first.** This file is a snapshot (15 December, about 17:35 on Bryan's Mac):

  ```sh
  git worktree list
  git -C "<worktree>" status --short      # uncommitted work
  git log --oneline main..<branch>        # commits not on main
  git merge-base --is-ancestor <commit> main && echo merged
  ```

- **Leave active ones to their sessions.** A session's In flight line sits on its own branch until it merges, so
  `main`'s handoff may not show it: read the branch's `docs/session-handoff.md` too.
- **Never open `.env` or `apps/web/.env.local`** in any of them ([rules](../../rules.md#secrets-money-and-live-data)).
- **Folders and branches don't always match:** `gifted-pasteur-f1c728` holds `claude/rhythm-timing-headphones-aa8f33`
  and `looper-seamless-9011e1` holds `claude/layout-shift-e1-64ec39`. Go by the branch. All paths are under
  `.claude/worktrees/` in the main checkout.
- **What "finished" meant on 15 December:** merged into `main`, nothing changed or untracked, nothing running in
  it, and the docs say nothing is left. Only then, with Bryan's OK, `git worktree remove "<path>"` (never
  `--force`), keeping the branch. To bring one back: `git worktree add .claude/worktrees/<name> <branch>`.

## At a glance

| Worktree                             | Branch at commit                                       | Commits not on `main` | Uncommitted                    | Group           |
| ------------------------------------ | ------------------------------------------------------ | --------------------- | ------------------------------ | --------------- |
| `bug-hunt-parallel-subagents-ec8025` | `claude/bug-hunt-parallel-subagents-ec8025` `dd1ad25d` | none yet              | 65 changed, 15 new test files  | Active          |
| `community-a1-21a6f4`                | `claude/community-a1-21a6f4` `478773d2`                | 6                     | handoff, new plan              | Active          |
| `dreamy-mendel-2777f7`               | `claude/dreamy-mendel-2777f7` `8ccf420c`               | 5                     | none                           | Active          |
| `gifted-pasteur-f1c728`              | `claude/rhythm-timing-headphones-aa8f33` `17b106c0`    | 3                     | 2 SDK files                    | Active          |
| `agent-a78b54239727ab11b`            | `worktree-agent-a78b54239727ab11b` `247c153c`          | 5                     | none                           | Held            |
| `looper-seamless-9011e1`             | `claude/layout-shift-e1-64ec39` `c55b2328`             | merged (`1f2b7378`)   | none                           | One step left   |
| `affectionate-snyder-06332e`         | `claude/health-check-agent-skill-f24de3` `c1747ab4`    | merged (`5742f340`)   | none                           | One step left   |
| `ai-build-cost`                      | `claude/ai-build-cost-speed` `bcc42cc3`                | merged                | none                           | One step left   |
| `ux-decisions-893fcf`                | detached at `12ee7504`                                 | on `main`             | `Package.swift` (never commit) | Kept on purpose |
| `agent-aa82337c611d2da8e`            | `worktree-agent-aa82337c611d2da8e` `98ef2cb3`          | 1                     | none                           | Bryan decides   |
| `professionalization-review-ac47b8`  | `claude/professionalization-review-ac47b8` `2ac35837`  | 2                     | none                           | Bryan decides   |

## Active: a session is working in it

### bug-hunt-parallel-subagents-ec8025

- **What:** the 15 December bug hunt (Claude Fable 5.2): a read-only review of the whole codebase by cheaper
  subagents (bugs first, then security, speed and usability), then small certain fixes with tests.
- **State:** no commits yet. 65 changed files across the app, the SDK and the templates, and 15 new test files,
  all uncommitted. The findings are to go in `docs/plans/bug-hunt-2026-12-15.md`, not written yet. Its In flight
  line is on `main`.
- **Next:** its session commits the fixes and the findings; the orchestrator reviews, merges and deploys. If the
  session has ended, don't discard anything: the uncommitted work is the only copy. Ask Bryan which chat owns it.
- **Can go when:** merged, with the findings on `main`.

### community-a1-21a6f4

- **What:** professionalization pass 3, package A1: the app's Community path and keyboard
  ([report](../../plans/product/professionalization-pass-3.md)). The blank Community page is not fixed in TestFlight 1.0 (35).
- **State:** 6 commits not on `main`: the keyboard-open state also clears on keyboardDidHide, resume and rotation;
  Community loads cards, not whole entries, with no library read, and a tool page that never goes blank; an iOS
  web content process kill shows the splash and is counted; a rating asked for still lands when the cards change;
  the seeding test helper. Uncommitted: the handoff and its plan `docs/plans/community-a1.md` (new, untracked).
- **Next:** its session commits the plan and hands over; the orchestrator reviews, merges and deploys the app. The
  Swift part (`WebViewDelegationHandler.swift`) reaches phones only in the next TestFlight build.
- **Can go when:** merged, deployed, and its plan says done.

### dreamy-mendel-2777f7

- **What:** iPhone sound with the silent switch on (Claude Opus 5.5): the app plays through the silent switch from
  start-up, not only after the microphone has been used, and iOS puts playback back when WebKit picks a category
  the switch mutes.
- **State:** 5 commits not on `main` (the In flight line, the app and iOS changes, its write-up with phone check
  C18, and a merge of `main` at 17:29). Nothing uncommitted: it looks ready to hand over.
- **Watch out:** it changes `AudioSessionPlugin.swift` (`routeChanged` only) and the end of
  `apps/mobile/ios-project.test.ts`, which M12 also changes. They were written to merge cleanly; merge one, then
  rerun the other's tests.
- **Next:** the orchestrator reviews, merges and deploys the app; the Swift part ships by TestFlight; then
  Bryan's C18 on a real iPhone.
- **Can go when:** merged and deployed.

### gifted-pasteur-f1c728 (branch `claude/rhythm-timing-headphones-aa8f33`)

- **What:** pass 3 package D2, latency and accuracy (Claude Fable 5.2): one measured output offset per speaker or
  headphones, used by beat lights, taps and microphone times, and a new public `/accuracy` page. Its plan is
  `docs/plans/latency-and-accuracy.md`, on its branch.
- **State:** 3 commits not on `main`: its In flight line, `7045f964` (the timing change) and `17b106c0` (Measure
  timing in the rhythm tools' Advanced settings, and a strictness choice where notes are rated). Uncommitted:
  `packages/sdk/src/sheet.ts` and `packages/sdk/src/ui/elements/sheet.ts`, so work is still going on.
- **Watch out:** it adds optional fields and messages to `packages/protocol/src/messages.ts` and changes the SDK's
  clock. A message change ships the sandbox and the app together, an SDK change also the Worker, and everything
  must stay compatible with 1.0 (29), which can't be told to update ([deploying](../../rules.md#deploying)).
- **Next:** its session commits; the orchestrator reviews, merges and deploys sandbox, Worker, then app.
- **Can go when:** merged and deployed.

### agent-a78b54239727ab11b (phone app M12, held)

- **What:** M12 of the [professional phone app plan](../../plans/phone-apps/professional-phone-app.md), sound with the screen locked:
  `UIBackgroundModes: audio`, the tool named on the lock screen with its Pause taken as Stop, and the microphone
  never listening in the background. The same worktree built wave 3's M13 and M15, both merged.
- **State:** 5 commits not on `main`, reviewed and ready. Nothing uncommitted.
- **Hold (Bryan, 15 December):** **not merged until Apple approves 1.0 (29).** It adds a background mode that
  `main` must not carry if 29 is rejected.
- **Next, on approval:** merge, deploy sandbox then app (the protocol change is additive), a TestFlight build,
  then Bryan runs C17 (`docs/plans/iphone-lock-screen-check.md`, on the branch). Not yet tried on a real iPhone;
  the main risk is the calibration hearing only 2 of 8 clicks (C17 step 11).
- **Can go when:** merged and in TestFlight, unless the handoff still keeps it for later wave 3 tasks.

## Merged, one step left

### looper-seamless-9011e1 (branch `claude/layout-shift-e1-64ec39`)

- **What:** pass 3 package E1, layout shift under 0.1 on all 22 swept pages ([plan](../plans/website/layout-shift-e1.md)). The
  folder is named after the Looper seamless work it held before, which is merged and live.
- **State:** merged into `main` at `1f2b7378` (15 December); nothing uncommitted. **Deploy under way:** the
  orchestrator added its [rollback](../../rollback.md#deploys) row at 22:27 UTC (`55173f3e`, app only).
- **Next:** the orchestrator checks it live and logs it; the plan then moves to history.
- **Can go when:** the deploy is logged. The deploy itself runs from a clean worktree of `main`, not from here.

### affectionate-snyder-06332e (branch `claude/health-check-agent-skill-f24de3`)

- **What:** the `/health-check` skill ([feature doc](../../features/operations/health-check.md)). Earlier, on another branch in
  the same folder, the tap and chord benches and the golden-path check (merged `2ab6cb7d`).
- **State:** merged at `5742f340`; nothing uncommitted; nothing to deploy (no app code).
- **Left:** the dry run with Bryan was cut short. Search Console showed no access for that Google account, and
  Stripe and App Store Connect needed sign-ins, so the thresholds for the signed-in dashboards are unconfirmed.
  The next `/health-check` with Bryan signed in settles them; thresholds change only in the feature doc.
- **Can go when:** Bryan agrees the follow-up is separate. Nothing in the worktree is needed for it: the skill runs
  from any checkout of `main`.

### ai-build-cost (branch `claude/ai-build-cost-speed`)

- **What:** cheaper and faster AI builds ([plan](../../plans/ai-and-money/ai-build-cost-and-speed.md)): steps 1 to 4 have been on since 11
  December.
- **State:** merged; nothing uncommitted; 365 commits behind `main`.
- **Left:** a week watching Build usage (cost, calls and fixes per build; how often edits fall back to whole
  files), so from about 18 December, then step 5, "Fewer second rounds, and a shorter-feeling wait".
- **Why it's kept:** [A26](../../human-tasks.md#a26) had Bryan run `scripts/add-paid-key.sh` on this worktree, so its
  `.env` probably holds the paid OpenRouter key that `npm run bench` needs. Don't open it. Removing the worktree
  removes that copy, and a later paid run would need Bryan to run the script again. Step 5 should start on a new
  branch from `main`. Spending needs Bryan's OK each time; the paid key has a $300 total and expires 31 May 2027.
- **Can go when:** step 5 is done, or Bryan decides the key copy isn't worth keeping here.

## Kept on purpose, or Bryan decides

### ux-decisions-893fcf (detached: the iPhone release checkout)

- **What:** where the orchestrator archives and uploads TestFlight builds (steps in the handoff's
  [Decisions and gotchas](../../gotchas/README.md), "Uploading a TestFlight build"). The
  name is left over from an old UX branch.
- **State:** detached at `12ee7504`, which made build 35 (uploaded 15 December). One local change,
  `apps/mobile/ios/App/CapApp-SPM/Package.swift`, which `cap sync` writes: **never commit it.**
- **Next:** reused for build 36: the "iOS build N" commit on `main`, checked out detached, then the documented
  steps. Check with the orchestrator, the release owner, before using it.
- **Can go when:** Bryan prefers a fresh release checkout each time. Nothing in it is unique beyond build products.

### agent-aa82337c611d2da8e

- **What:** a `firestore.rules` refactor (`98ef2cb3`, 10 December) that moves helper functions into the match
  blocks that use them, kept in case the rules hit Firebase's "too complex to compile" again.
- **State:** 1 commit not on `main`; nothing uncommitted; 742 commits behind, and the rules have changed a lot
  since.
- **Bryan decides:** keep the branch as a reference or drop it. If the compile limit comes back, redo the refactor
  on today's rules rather than merging this one. The worktree itself isn't needed for either: the branch keeps the
  commit.

### professionalization-review-ac47b8

- **What:** the session that wrote the professional phone app plan on 11 December. The plan itself is on `main`.
- **State:** 2 commits not on `main`: a merge of `main` and `190f8819`, which changes the plan's Status to "wave 1
  shipped" and re-pads one table. Nothing uncommitted; 153 commits behind.
- **Left:** `main`'s [plan](../../plans/phone-apps/professional-phone-app.md) still says "**wave 1 in progress**", and the
  [docs index](../../README.md#plans) says the same. Both are out of date: waves 1 and 2 are merged and live, M13 and
  M15 are merged, M11 waits for Bryan's icon artwork, and M12 is held. Write a current Status line on `main`
  rather than merging this branch (its table padding would only conflict).
- **Can go when:** that Status line is on `main`; then the worktree and branch, with Bryan's OK.

## Removed

- **15 December** (Bryan asked; branches kept, list and checks in the handoff's
  [Work in progress](status-2026-12-19.md#work-in-progress)): `agent-a312b9f049856e83a`,
  `agent-a68165fcb67c387d8`, `ci-unit-checks`, `docs-archive`, `phone-app`, `phone-app-m1`, `sound-fixes-r1`,
  `template-reduction-3`, `small-safe-fixes`, and Codex's `docs-refresh-dec10` and `sitemap-refresh`.
