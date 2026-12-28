# Agent handoff: pick up the work from here

**For Bryan:** when you switch to another Claude account, from Claude to Codex or Cursor, or back, tell the new
agent: *"Read `docs/agent-handoff.md` and pick up the work from there."*

**For the agent writing it:** this file holds one snapshot, which replaces the last one. Whenever the work in
flight changes a lot, and above all when Bryan says he's about to switch accounts or run out of usage,
**overwrite everything below the line** with what is true now:
- what is in flight;
- where each piece lives;
- the exact next step for each;
- what waits on Bryan.

Keep it short: point to branches, worktrees, plans and HANDOFF.md, not to the code itself. Commit it on your own
branch and land it with `npm run land -- none "Agent handoff snapshot"`, which takes about 30 s for docs only.
If land is blocked, leave it committed and tell Bryan. No history is kept here: git has the old snapshots.

**For the agent picking it up**, whatever the provider:
1. Read [AGENTS.md](../AGENTS.md), then [HANDOFF.md](../HANDOFF.md), then the snapshot below.
2. Run `git fetch`, `git log --oneline -10 main`, and `git worktree list`. Check
   `.git/practice-lab/land.jsonl` (the last lines) and `.git/practice-lab/land-queue/` for landings.
3. The old chats and their background agents are gone with the old account. Their work is on their **branches
   and worktrees**, as listed below. Nothing is lost unless a branch is missing.
4. Continue each item from its **Next step**. Start one chat or agent per item where your tool allows it, each
   in its own worktree. Never two writers on the same files: the snapshot says which items touch which files.
5. Rewrite this snapshot when you stop.

---

## Snapshot: 21 December 2026, 14:30 EST (Claude Opus, orchestrator chat)

**Main** is at `c165d870`, which is also live (app and sandbox). Waiting to land: `claude/bug-hunt-c8663f` and
`claude/mobile-ios-responsiveness-8eeeb2`. A landing for `claude/inspiring-bell-2d9f4f` was running.

### In flight

| Work | Branch (worktree) | State | Next step |
|---|---|---|---|
| Band sound: ten orchestral instruments from VSCO 2 CE, soft and loud layers | `claude/inspiring-bell-2d9f4f` (`.claude/worktrees/kind-moore-3250ac`) | Landing (third try; `scripts/land.test.ts` timeouts raised in `e0f9aabb`) | If it isn't on main, `npm run land -- sandbox,app "Band sound: fuller samples for ten orchestral instruments"` from that worktree |
| Clean electric guitar: recorded Black And Green guitar back (reverts `3aef53d2`) | `claude/guitar-recorded-back` (`~/Developer/pl-guitar-back`) | Committed and checks passed; browser tests were running | After the band lands: merge main and keep both sides in `manifest.json`, `AboutPage.tsx`, `band-sound.md`, `recorded.test.ts` and `HANDOFF.md`. Then `npm run checks` and `e2e:changed`, then `npm run land -- sandbox,app "Clean electric guitar: the recorded guitar is back"` |
| Instrument sounds in Settings: every sound we ever had, per instrument, user picks, defaults overridable | `claude/sound-choices` (agent worktree under `.claude/worktrees/`) | Being built | Defaults: guitar = recorded **soft takes** (Bryan's pick), VSCO for the ten orchestral instruments, the current sound for the rest. Sounds load only on demand (never bundled or precached). Merge main after the guitar lands, test, review, land |
| New free sound sets (Rhodes jRhodes3d, Wurlitzer, saxes, three clean guitars, organs, vibraphone, marimba, banjos) | `claude/alt-sound-sets` (render script only); files in `~/.cache/practice-lab-band-sound/alt/` | Downloading and rendering (Bryan approved all downloads, 21 Dec) | Once Settings › Instrument sounds is on main, add each set as a choice, with credits in `LICENSE.md` and About. The GPL-3 Kay banjo ships with its licence text and a source link. Research notes were in a scratch file; re-run the search if they're lost |
| Song Studio: solo any combination of stems; then the new free limits | `claude/distracted-brattain-3702d0` | Being built | Limits (Bryan, 21 Dec): no paywall or credits; 2 separations a day signed out, 10 a day signed in, 50 a day overall across everyone; enforced on the server. A live-data or Firestore-rules change needs Bryan's OK |
| Chord Play-Along on phones: chart as a sliding four-bar strip | `claude/mobile-ios-responsiveness-8eeeb2` | Waiting to land | When live, check that a newly added chord scrolls into view. If not, reuse the scroll part of the uncommitted fix in worktree `.claude/worktrees/agent-a42b47b5449dbe75d` (branch `claude/chord-chart-overflow`), else discard it |
| My files: chooser names media types; case-only rename keeps the file | `claude/bug-hunt-c8663f` | Waiting to land | Lands on the train |
| iOS build 42 (Score Player fixes) to TestFlight | `claude/great-lichterman-0751fb` | Archiving and uploading | Confirm the upload in App Store Connect; build number 42, version 1.0.2 |
| U8 "one press" | `claude/gracious-mirzakhani-ea4d50` | Code already on main; filing its notes | Docs-only land |

**Touches the same files:** the band, guitar, sound-choices and alt-sound-sets work all touch
`apps/sandbox/public/sounds/ms-basic/manifest.json`, `LICENSE.md` and the About credits. They land in that
order, each merging main first. The rest don't overlap.

### Waits on Bryan
- His own landings in chats where auto mode blocks `npm run land`.
- Copying `.env` and `apps/web/.env.local` into new worktrees. Agents may not open or copy them; give him the
  `cp` lines from [rules.md](rules.md#the-shared-checkout-and-worktrees).
- Listening checks: the new orchestra and guitar once live, and Song Studio's guitar on his Neo Soul score.
- The standing list in [human-tasks.md](human-tasks.md).
