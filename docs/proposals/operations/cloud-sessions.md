# Cloud sessions: moving work off the Mac

28 December 2026. Research and a setup ready to switch on. Nothing was started, connected or changed in any
account. The daily guide is [docs/cloud-sessions.md](../../cloud-sessions.md).

**Recommendation: yes, for new work.** Start research and self-contained coding tasks as fresh cloud
sessions. Each works on a `claude/...` branch on GitHub; one chat on the Mac fetches the branches and lands
them. Landing, deploys, env files, the iPhone app and listening checks stay on the Mac. Start with two tasks,
one research and one small fix, before moving more.

**Done on 29 December: the environment, its first test, and both settings edits** (Bryan ran them). This repository tells Claude never to run `git push`, and that
rule travels to the cloud with the code, so a cloud session couldn't hand its work back. On 28 December Bryan
was asked by voice, in the orchestrator chat, whether cloud chats may push their own `claude/...` branches
without asking each time, with `main` still blocked and unfinished work public. He said "That's fine." He makes
the two settings edits himself ([below](#the-push-rule)).

## Bryan's steps

One time, in this order:

1. **Let this branch land, then push `main`.** Cloud machines copy the project from GitHub, not from the Mac.
   GitHub's `main` matched the Mac's when checked on 28 December, but it falls behind with every landing.
   Run this in the main checkout:

   ```bash
   git push origin main
   ```

2. **Move the push rule** with the two commands [below](#the-push-rule). Cloud sessions can then push their own
   branches; Claude on the Mac still can't push at all.
3. **Connect GitHub.** Open [claude.ai/code](https://claude.ai/code), sign in and approve GitHub when asked.
   If it offers the Claude GitHub App, install it for this repository only. This lets cloud sessions copy the
   code and push branches. Prefer it to `/web-setup`, which hands over a token that reaches every repository
   the Mac's `gh` can.
4. **Make the environment.** On the new-session screen, open the environment menu, choose **New environment**
   and name it `Music Lab`. An environment is the saved recipe for the cloud machine.
   - **Network access:** Limited, with **Allow package managers** on. Under **Allowed domains** add the two
     sites the test browsers come from:

     ```text
     cdn.playwright.dev
     playwright.download.prss.microsoft.com
     ```

   - **Environment variables** (neither is a secret). The first turns off the Mac's queue for heavy runs; the
     second gives long commands ten minutes instead of two:

     ```text
     PRACTICE_LAB_HEAVY_HELD=1
     BASH_DEFAULT_TIMEOUT_MS=600000
     ```

   - **Setup script:** choose the file `scripts/cloud/setup.sh`. It installs Node 26, pnpm and the two test
     browsers.
   - Add no keys, tokens or network secrets. Then **Add environment**.

5. **Try it.** Start a session with this repository and the `Music Lab` environment, and send: "Run
   `bash scripts/cloud/ready.sh`, then `npm run checks`, and tell me what works. Change nothing." This is the
   first real test of the setup on a cloud machine.
6. **On the Mac, open new chats from the real folder.** In a new session, pick the saved environment
   **Music Tool** (it already points to `~/Developer/Music Tool`), not the recent folder, which goes through
   the old Documents address ([why](#the-moved-or-replaced-error)).

Leave **Let cloud sessions use this computer** off (Settings, Code): it sends work back to the Mac, and
Claude could reach files outside the project there.

## A normal day

1. Bryan pushes `main` if it moved since the last push.
2. He starts a task from the Claude app, the website or his phone, with the `Music Lab` environment. He can
   close the laptop.
3. The session sets itself up, works, tests, pushes its branch and ends with a short report.
4. He tells the landing chat on the Mac: "land `claude/NAME`". It fetches, reviews and runs `npm run land`.

So his part is one push and one sentence per batch.

## What it won't fix

- **Landing stays the Mac's heaviest job.** The release checks and their browser run still happen there.
  The cloud removes the chats' own test runs, installs and dev servers, not that.
- **Browser runs are slower per session.** A cloud machine has about 4 processors and 16 GB of memory; the
  Mac has 12 processors. By this repository's own formula the cloud gets 2 test workers, where the Mac gets 5
  or 6 when it is quiet. The gain is that several sessions no longer share one computer.
- **More sessions use up the plan faster.** They count against the same limits.
- **Work is public sooner.** The repository is public, so unfinished branches can be read as soon as they are
  pushed.
- **Bryan has to push `main`** or cloud work starts from old code.
- **Less context.** Claude's saved memories stay on the Mac. What a cloud session must know has to be in the
  repository or in the task.
- **An idle machine can be taken away.** The conversation is kept; anything not pushed is lost.
- **WebKit on Linux isn't Safari**, and there is no sound device. Real Safari and iPhone checks stay here.

## The push rule

`.claude/settings.json` denies `git push`. Anthropic's docs say a repository's deny rules do apply in a cloud
session started with one repository
([what carries over](https://code.claude.com/docs/en/cloud-environments#what-carries-over-from-your-setup)),
and pushing is how a session hands work back
([how sessions run](https://code.claude.com/docs/en/web-quickstart#how-sessions-run)).

The change keeps Claude on the Mac exactly as strict. Order matters: the Mac's own rule goes in before the
repository's comes out, so there is never a gap. No agent makes these edits.

**1. Add the rule to the Mac's own settings.** `~/.claude/settings.json` never reaches the cloud. This keeps
everything else in the file, saves a dated copy beside it, and doesn't show its contents:

```bash
node -e 'const fs=require("fs"),f=require("os").homedir()+"/.claude/settings.json",r="Bash(git push*)",has=fs.existsSync(f),s=has?JSON.parse(fs.readFileSync(f,"utf8")):{},p=s.permissions??={},d=p.deny??=[];if(d.includes(r))console.log("Already there. Nothing changed.");else{if(has)fs.copyFileSync(f,f+".backup-"+Date.now());d.push(r);fs.writeFileSync(f,JSON.stringify(s,null,2)+"\n");console.log("Added.")}' 2>/dev/null || echo "Stopped: could not read or write that file. Tell Claude."
```

Check it. This must say `Mac rule: present` before going on:

```bash
node -e 'const s=JSON.parse(require("fs").readFileSync(require("os").homedir()+"/.claude/settings.json","utf8"));console.log("Mac rule:",s.permissions?.deny?.includes("Bash(git push*)")?"present":"MISSING")' 2>/dev/null || echo "Mac rule: MISSING (or the file could not be read)"
```

Any other computer where Claude works on this project needs step 1 too. So do the T3 chats on this Mac: they
read `~/.claude-t3`, not `~/.claude` (found on 29 December), so run step 1 there as well, with `/.claude-t3/`
in place of `/.claude/`, before step 2.

**2. Take the rule out of the repository.** Run it in the worktree of the branch that will carry the change. It
refuses to do anything if step 1 isn't in place:

```bash
node -e 'const fs=require("fs"),r="Bash(git push*)",m=JSON.parse(fs.readFileSync(require("os").homedir()+"/.claude/settings.json","utf8")),f=".claude/settings.json",t=fs.readFileSync(f,"utf8"),line="      \""+r+"\",\n";if(m.permissions?.deny?.includes(r)){if(t.includes(line)){fs.writeFileSync(f,t.replace(line,""));console.log("Removed.")}else console.log("Not there. Nothing changed.")}else{console.log("Stopped: do step 1 first. Nothing changed.")}' 2>/dev/null || echo "Stopped: do step 1 first, and run this in the worktree."
```

Check it. This should say `Repository rule: removed`:

```bash
node -e 'const s=JSON.parse(require("fs").readFileSync(".claude/settings.json","utf8"));console.log("Repository rule:",s.permissions.deny.includes("Bash(git push*)")?"still present":"removed")' 2>/dev/null || echo "Could not read it: run this in the worktree."
```

Claude Code picks up both edits in chats that are already open
([docs](https://code.claude.com/docs/en/settings#when-edits-take-effect)). The `$comment` line at the top of the
repository's file still lists push among the refused commands; it is only a note. The change reaches the cloud once that branch has landed and Bryan has pushed `main`.

**3. The words for `docs/rules.md`,** to land together with step 2. In **Guards**, the Claude line becomes:

> - **Claude** (`.claude/settings.json`, deny rules only; never loosen them): reading or editing the env files;
>   `git add -A`, `--all` or `.`; `git commit -a`; `git stash`; raw `wrangler`/`firebase` deploys. `git push` is
>   denied in each computer's own `~/.claude/settings.json` instead, so that cloud sessions can push.
> - **Cloud sessions** (Bryan, 28 December): may push their own `claude/...` branch without asking.
>   `.githooks/pre-push` refuses every other branch there. Never `main`; every other push is still Bryan's.

And in **Secrets, money and live data**, "pushing to GitHub" becomes "pushing to GitHub (except a cloud session's
own `claude/...` branch)". The same exception goes in `AGENTS.md`, and `CLAUDE.md`'s note says where the push
rule now lives.

**What still protects `main`:** `.githooks/pre-push`, on this branch, makes a cloud session's Git refuse every
branch except `claude/...`. It is a guard against mistakes, not a lock, and `ready.sh` has to switch it on.
Worth adding: a GitHub rule set that blocks force pushes to `main` and deleting it, whichever computer asks.
Anthropic's connection doesn't limit branches itself
([GitHub proxy](https://code.claude.com/docs/en/cloud-environments#github-proxy)). Even a wrong push to `main`
would not go live, because only the Mac deploys.

## The "moved or replaced" error

**What the app says in full:** "This session's folder seems to have been moved or replaced, so the session
stayed here. Put the folder back, or select Change folder in this session and pick its new location.
Restarting the Claude desktop app can also help."

**Cause, very likely:** the Documents link. Before a move, the app compares the folder and Git address it
recorded for the chat with where they lead now, and refuses if they differ. Its own explanation for Claude
says "the folder, or a folder above it, may have been replaced by a link", which is what happened on
16 December. All eleven open chats listed on 28 December were recorded under `~/Documents/Music Tool`. This
was read from the installed app (20.3155.2); the public docs don't cover it, and the error was not reproduced.

**Fix:**

- **New chats:** open them from the real folder (step 6 above).
- **Existing chats:** let them finish on the Mac. If one really must move: commit its work, choose **Change
  folder** in it and pick the same folder under `/Users/bryan/Developer/Music Tool`, restart the app, and try
  **Continue in cloud** again. For a chat in its own worktree this is untested; a fresh cloud session on its
  pushed branch is the surer way.
- **Keep the Documents link** until no open chat uses it. Removing it now would cut all of them off from
  their folder. After that it can go, which also ends the false typecheck failures.

## What the research found

### Getting to the cloud and back

- **Start there:** [claude.ai/code](https://claude.ai/code), the phone app's Code tab, the desktop app with a
  **Cloud** environment, or `claude --cloud "task"` in a terminal
  ([docs](https://code.claude.com/docs/en/claude-code-on-the-web)).
- **Continue in cloud** (desktop app, the chat's ⋯ menu) starts a new cloud session with a summary of the
  conversation ([docs](https://code.claude.com/docs/en/desktop#continue-in-another-surface)). The app's own
  description adds: it pushes the chat's branch, wants changes committed, leaves ignored files behind, and
  archives the chat on the Mac. That push publishes the branch.
- **Back to the Mac:** `claude --teleport` in a terminal copies the conversation and branch down. It needs a
  clean checkout, the same account and a pushed branch, and the two copies then go separate ways
  ([docs](https://code.claude.com/docs/en/claude-code-on-the-web#teleport-requirements)). The docs describe
  no way back into a desktop chat. Fetching the branch is simpler, and is what the routine uses.

| Comes along                                                | Doesn't                                          |
| ---------------------------------------------------------- | ------------------------------------------------ |
| `CLAUDE.md`, `AGENTS.md` and everything else in GitHub     | Commits not pushed, and uncommitted work         |
| The repository's skills (`.claude/skills/`)                | Skills, settings and `CLAUDE.md` in `~/.claude`  |
| Deny rules and hooks in `.claude/settings.json`            | Allow rules in that file                         |
| Skills and connectors switched on in the claude.ai account | Plugins and MCP servers added only on the Mac    |
| A summary of the chat, with Continue in cloud              | Env files, the shared `.git/practice-lab` folder |

Sources: [what carries over](https://code.claude.com/docs/en/cloud-environments#what-carries-over-from-your-setup),
[connectors](https://code.claude.com/docs/en/mcp#how-connectors-reach-claude-code). The docs don't say what
happens to saved memories. They are files on the Mac, outside the repository, so expect them not to come.
Sessions with several repositories, and threads in a claude.ai Project, skip the repository's deny rules and
hooks: use neither for this work.

### Usage and cost

The earlier answer was right. Cloud sessions "count toward your plan's usage limits" and "there's no separate
charge for the cloud VM" ([docs](https://code.claude.com/docs/en/claude-code-on-the-web)). Several at once
use the limits up proportionately faster
([limits](https://code.claude.com/docs/en/claude-code-on-the-web#limitations)).

### The machine

All from [cloud environments](https://code.claude.com/docs/en/cloud-environments) unless marked.

| Topic                 | What it is                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| Size                  | Ubuntu 24.04, about 4 processors, 16 GB memory, 30 GB disk; may change                                 |
| Commands              | 2 minutes by default, up to 10; longer ones go in the background                                       |
| Idle                  | Pauses after a few minutes and can later be taken away                                                 |
| Setup script          | Runs before Claude starts. Under about five minutes, the result is saved and reused for about two days |
| Saved                 | Files on disk. Not running programs                                                                    |
| Network               | A standard list of package sites and GitHub, plus the sites you add                                    |
| Environment variables | Readable by anyone who uses the environment, so never a place for secrets                              |

| This project needs   | In the cloud                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| Node 26 (`.nvmrc`)   | Has 22 and 24. The setup script adds 26, checksum verified                                       |
| pnpm 12.29.0         | Has pnpm; the script pins this version                                                           |
| Unit tests           | Proven on the same Linux by GitHub's checks: 4,207 pass, 7 fail ([follow-ups](#follow-ups))      |
| Playwright, Chromium | Needs the two extra sites; its files then come from a site already allowed                       |
| Playwright, WebKit   | There is a build for this Ubuntu, from the same two sites. This suite hasn't been tried on Linux |
| Firefox              | Not installed: only `hands-free.spec.ts` uses it, so that part fails there                       |
| Java, `test:rules`   | Java 21 is there, and the Firestore test server comes from an allowed site                       |

### Variables, by name

A cloud session needs none of these. `.env` and `apps/web/.env.local` stay on the Mac.

| Left out                                                                                          | What stops                                                     |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `OPENROUTER_API_KEY`, `OPENROUTER_PAID_KEY`, `OPENROUTER_MODEL`, `PRACTICE_LAB_EFFORT`            | Building tools with AI locally; `npm run bench`                |
| `VITE_FIREBASE_*`, `VITE_APP_CHECK_SITE_KEY`, `VITE_GOOGLE_IOS_CLIENT_ID`                         | Accounts; a real build. The specs blank the main Firebase ones |
| `VITE_FREE_API`                                                                                   | Hosted AI and billing; specs that need it skip                 |
| `VITE_FORMSPREE_FORM`, `VITE_CF_ANALYTICS_TOKEN`                                                  | The contact form and visitor counts                            |
| Worker secrets (OpenRouter, Stripe, `GITHUB_TOKEN`, `PRACTICE_CODE_SECRET`, Resend, `STAFF_UIDS`) | Nothing: they live at Cloudflare                               |

### What in this repository assumes one Mac

| Where                                | What it assumes                                                                                                              | What we do                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `scripts/land.mjs`, `land-queue.mjs` | The queue is files in `.git/practice-lab`, checks that waiting programs run on this computer, and locks with macOS's `lockf` | Land only on the Mac                                     |
| `scripts/heavy.sh`                   | `lockf`, `memory_pressure`, `sysctl`; on Linux it stops at once with an error                                                | Its own switch, `PRACTICE_LAB_HEAVY_HELD=1`, skips it    |
| `scripts/checks.mjs`                 | Goes through `heavy.sh`; records passes in `.git/practice-lab`                                                               | Works with that switch. Passes don't travel to the Mac   |
| `scripts/deploy.mjs`                 | One deploy at a time per computer, signed-in Wrangler and Firebase, env files                                                | Deploy only on the Mac                                   |
| `~/Developer/pl-release-main`        | The release folder that holds the env files                                                                                  | Mac only                                                 |
| `scripts/add-paid-key.sh`            | Bryan's exact folder                                                                                                         | Mac only                                                 |
| `.githooks/`                         | Plain shell, works anywhere, but each clone must switch it on                                                                | `ready.sh` does                                          |
| `docs/setup.md`, `docs/rules.md`     | One main checkout, env files copied by hand, HANDOFF.md read before starting                                                 | The [guide](../../cloud-sessions.md) covers the differences |
| `package.json`                       | Nothing Mac-only in itself; the `heavy.sh` commands need the switch                                                          | As above                                                 |

Joining the landing queue from several computers would mean moving it to a shared service. Not worth it while
one Mac deploys.

## What is on this branch

- `scripts/cloud/setup.sh`: the environment's setup script. Stops with a clear message if Node or pnpm can't be
  installed; only warns if the browsers can't. It also writes a short note that every cloud session reads
  first, so Bryan doesn't have to repeat the rules.
- `scripts/cloud/ready.sh`: each session's first command. Installs packages and says what works.
- `.githooks/pre-push`: cloud sessions can push only `claude/...` branches.
- `scripts/cloud/cloud.test.ts`: tests all three with stand-in tools, and fails when Node, pnpm or Playwright moves
  on and the setup script doesn't. When it does change, Bryan pastes it into the environment again.
- `docs/cloud-sessions.md`: the short guide.

**Not tested:** the scripts on a real cloud machine, the setup's time against the five-minute limit, and any
browser spec on Linux. Step 5 covers the first two.

## Follow-ups

- **GitHub's checks have failed on every listed push since 21 December.** On the last one, all 7 failures were tests
  of the landing scripts, which need `lockf` or a Git name the Linux machine lacks. They should skip where
  `lockf` is missing. Until then `npm run checks` may also end red in the cloud. The release-scripts branch
  changes the same files, so this waits for it to land.
- After landing: a link in `docs/README.md`, a line in `docs/rules.md` (cloud pushes) and one in `AGENTS.md`.
