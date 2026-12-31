# Working in the cloud

For Claude sessions that run on Claude's machines instead of the Mac, and for the chat on the Mac that
lands their work. Why it is set up this way, and Bryan's one-time steps:
[the proposal](proposals/operations/cloud-sessions.md).

## Which work goes where

**Cloud first** (Bryan, 29 December 2026: "push anything that could be on the cloud safely to the cloud"). A new task
goes to the cloud unless something in the Mac column applies. If only one step needs the Mac, such as landing, or
listening to the result, the rest still goes to the cloud and that step is done on the Mac afterwards.

| Cloud                                               | Mac                                                  |
| --------------------------------------------------- | ---------------------------------------------------- |
| Research, reading, plans, docs                      | `npm run land`, deploys, database changes            |
| Code with unit tests, typecheck, lint, Worker tests | Anything that needs an env file, a key or sign-in    |
| Browser specs a change reaches                      | iPhone app, Simulator, real phones, TestFlight       |
| Firestore rules tests                               | How something sounds, timing, latency, microphones   |
| Installs, builds and test runs for all of these     | Work that builds on a branch not pushed yet          |
|                                                     | Bryan's own recordings, or models and data kept here |
|                                                     | A quick edit or question, and work already under way |

The repository is public: work that must stay private, such as an unfixed security hole, stays on the Mac too.

## Starting one

1. Check that GitHub has what the work builds on: `git fetch`, then `git rev-list --count origin/main..main`. If that
   isn't 0 and the missing commits matter, push `main` if [the rules](../AGENTS.md#shipping) allow it, else ask Bryan.
2. Start the session with this repository and the `Music Lab` environment. In the desktop app, Claude can do it with
   `start_session` and target `cloud`; this rule is Bryan's standing request for that. If the app says the cloud isn't
   available, give Bryan the brief to paste into a new cloud session on claude.ai or their phone.
3. Put everything it needs in the brief: Claude's memories, the env files and unpushed branches stay on the Mac. Say
   what done looks like, and that it follows this page.
4. One task to a session, no more at once than the work needs: they count against the same plan limits.

## In a cloud session

1. Run `bash scripts/cloud/ready.sh` and read what it prints. It installs the packages and says what works.
2. Work on one `claude/...` branch. `npm run who` can't see the Mac's work from here.
3. Check with `npm run checks` and `npm run e2e:changed`. If `ready.sh` asked for it, put
   `PRACTICE_LAB_HEAVY_HELD=1` in front. Run anything over ten minutes in the background.
   The end-to-end landing tests in `scripts/land.test.ts` are skipped on Linux: they need the Mac's `lockf`.
4. Commit and push the branch as you go. Only pushed commits survive if the machine is taken away, and the
   repository is public, so a push publishes the work. `.githooks/pre-push` refuses any other branch.
5. Never land, deploy, or ask for a key. End with the branch name, what changed, the parts it would ship,
   which checks passed or failed, and what still needs the Mac.

If `git push` is refused by the permission rules, stop and say so. Don't look for another way to push.

## Browser tests on GitHub

Every push of a `claude/...` branch runs the browser specs its changes reach. Wait for the answer in the background with
`node scripts/checks/github/github-browser.mjs answer`. It names what it left for the Mac; say so in your report, and never call that
"all passed". A branch made on the Mac gets this once it is pushed. A push publishes the work, so an unfixed
security hole stays on the Mac.

## On the Mac: landing a cloud branch

One chat does this, in the order the orchestrator sets. From the main checkout, with the branch's name in
place of `claude/NAME`:

```bash
git fetch origin
```

```bash
git worktree add ".claude/worktrees/NAME" -b claude/NAME origin/claude/NAME
```

Then, in that worktree: `pnpm install`, review `git diff main...HEAD` as for any branch, update HANDOFF.md,
and `npm run land -- <parts|none> "<what goes out>"`. The landing runs the release checks on the Mac: a pass
in the cloud doesn't replace them.
