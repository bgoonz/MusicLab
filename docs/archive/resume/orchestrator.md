---
status: active
updated: 2026-12-18T18:32:00Z
session: Main chat task orchestrator (Claude Opus 5.5), handing off because Bryan is switching Claude accounts
branch: main
worktree: none (main checkout, /Users/bryan/Developer/Music Tool)
---

# Orchestrator handoff

## Goal

Keep Practice Lab's parallel agent sessions moving: hand out work, unblock them, and make sure finished work is
merged, deployed and recorded. Bryan's standing instruction (16 Dec): "Keep tabs on things and have them all
deploy when they are ready unless they require human input."

## Next

1. Read [status.md](../records/status-2026-12-19.md), [human-tasks.md](../../human-tasks.md), [rules.md](../../rules.md) and the newest
   files in [log/](../../log/README.md). Run `npm run status`, which includes resume files.
2. Recreate the half-hourly check-in (it was a session-only cron and ended with the old session):
   at 13 and 43 minutes past each hour, run the prompt in "Check-in prompt" below.
3. **State at 18 Dec 18:32 UTC** (handoff: usage at 97% of the 5-hour cap; Bryan may switch accounts).
   Handoffs written for the window ending 2026-12-18T20:00:00.000Z.
   - **Live:** app `1dee0dcc` (18 Dec 17:56: six tools no longer move on Start; before it `8f2afeeb`, Build
     your own first on home). Sandbox and Worker `2a8b008f` (test reliability). Earlier today: stems behind
     credits (`3ee6e09c`), U4 to U7. Intuitive-app U0 to U7 are done.
   - **Running:** only Song Studio 3 ("Song lab tool audit and refinement", Fable, local_71ae9ccc, started by
     Bryan himself, not linked to me; message it at its session). Branch `claude/song-studio-3`: a
     one-view-at-a-time Song Studio layout plus Bryan's full-score round-trip benchmark. It claims
     `templates/song-studio.html`, its spec, `packages/protocol/src/media.ts` (add-only `MediaOffer.compact`),
     `mediapanel.tsx`, `ToolFrame.tsx`, `packages/sdk/src/song/score.ts`, `tests/bench/roundtrip/` and docs. It
     reviews, merges and deploys its own work. Its handoff: `docs/resume/done/song-studio-3.md` (main `60a4a3b0`); **Done and live 18 Dec at `e177b24c`**:
     separated-score benchmark 66 % (was 55). Needs Bryan: E30 (benchmark through the real separation service; renumbered from E29)
     and C26 (Play on a real iPhone; renumbered from C25).
   - **No linked chats.** All of today's are archived, their branches tagged `archive/<branch>` (U2, Song Studio 2,
     build reliability, U4, U5, U6, U7, stems, test reliability `elegant-wilbur-c002e3`, six-moves
     `upbeat-noyce-4d7859`, home `home-builder-top`). U7's chat (local_f077c2be) was archived by Bryan.
   - **Cards waiting for Bryan:** U8 "one press does it" (task_4c698362): can start now; tell it to leave
     `templates/song-studio.html` to Song Studio 3. "Note Reader intervals: staff height jumps on phones"
     (proposed by the test-reliability chat).
   - **Follow-ups not carded:** desktop Sing-Back's Settings move on Next; `listening-latency:381` belongs in a
     quiet run (`npm run listen:latency`).
   - **Decisions today:** Build your own leads the website home (memory builder-first-on-home). Timing Trainer
     phone: keep the results room from the start with an empty chart (U7 over D3). No pausing near the usage
     cap: at 96%+ every chat writes a handoff and carries on (memory usage-cap-handoffs).
   - **Bryan's to-dos:** A25 (four GA4 dimensions), A32 (paid build pilot, $15 cap), A33 (raise Modal's $20
     limit later). YouTube links in Song Studio stay off until he decides.
   - **Known failures:** none on main from today's list (test reliability fixed them); `phone-fit:112` (Note
     Reader) fails about 1 in 15 until its layout fix.
   - **Crons (session-only, recreate in a new session):** check-in at :13 and :43 (prompt below); usage watch
     every 10 minutes: below 96% one line, at 96%+ once per window ask every chat for a handoff and update this
     file.
   Queue for [the intuitive app plan](../plans/tools-and-templates/intuitive-app.md#who-builds-what):
   - Order: U1 (Sonnet, after B1 releases its claims), U3 stage A (Opus; agree `packages/sdk/src/index.ts` with
     Song Studio 2 first), U2 (Opus) beside U3 stage B, then U4 (Opus, shown to Bryan on its own branch first),
     U5 and U6 (Sonnet), then U7 (Sonnet).
   - Set the model on every start; no Fable. Opus reviews each Sonnet branch.
   - Then pass 3's C2 and the Guides translation. G1 and F2 are covered by U4, U0 and U3.
   - About three chats working at once; heavy.sh paces heavy runs (3 slots, 25% free memory).

## Check-in prompt

Orchestrator check-in: take stock and move work forward. Repo at `/Users/bryan/Developer/Music Tool`.
1. `npm run status -- --brief` for changes, then `npm run status` for claim paths before assigning or editing. Check `docs/status.md`,
   the newest `docs/log/` files, and the linked sessions.
2. The session that built the work merges and deploys it itself. The orchestrator handles only combined
   releases Bryan asks for, merges of branches whose sessions have ended, and helpers it starts. For those:
   review, merge, `pnpm run checks`, `node scripts/deploy.mjs row …`, deploy from a clean worktree, and a
   `docs/log/` file. Skip anything that clashes with a live claim or someone's uncommitted files.
3. Tell Bryan in a few lines what changed; one line if nothing did.

## State at handoff (17 Dec, about 14:00 UTC)

- **Live** (sandbox, Worker, app `6acaccb2`; golden path 21/21): Song Studio first release, plus its stems
  app side hidden until E27; My files on the website; pnpm switch; sign-in links on; bug-hunt E25 (all
  eleven decisions); 320 px fixes; Codex's Groove Pads and SDK work; the page-help privacy sentence (A7).
- **iOS:** 1.0 (29) on the App Store. 1.0.2 (38) in TestFlight, not submitted. Build 39 is next and carries
  K-2, the 320 px fixes and My files' iPhone part (Bryan checks C22). Never submit a build: Bryan decides.
- **Pushing:** main is well ahead of GitHub. Only Bryan pushes.

## Waiting on Bryan

- **E27:** Modal account with a spend limit (about $20/month suggested), one secret and one deploy there,
  then two Worker secrets, with a session alongside. Steps in [human-tasks.md](../../human-tasks.md). Until then
  Song Studio's stems stay hidden; real separated parts roughly triple score accuracy.
- **Page-help staff trial (E7):** the preview is on in Bryan's Chrome only (`localStorage
  practice-lab:features = help` on practicelabmusic.com). He asks a few questions, checks answers and the
  admin grid, then decides whether to turn the `help` flag on for everyone from the Admin page.
- **A29 step 5:** sign-in link retest on build 38 (the Human tasks chat walks him through it).
- **E3:** raising free AI to $30 needs A30 (his OpenRouter key limit to about $35) and then his own OK.

## Queued work (start only when Bryan says, or when the weekly usage limit has room)

- [Song Studio](../plans/songs-and-scores/song-studio.md) next phase: stems end to end after E27, then import from the iPhone
  share sheet (needs a new build). Import by link was left out (most sites block it): ask Bryan first.
  Its resume file: [song-studio.md](done/songs-and-sound/song-studio-2.md).
- [Website localization](website-localization.md): the Guides pages are still English.
- The pitch-engine accuracy task for Fable (tuner octave errors on low notes and with a click running; the
  listening bench is the judge): proposed to Bryan on 16 Dec, not yet queued as a plan.
- Older open tasks: the "Open tasks" list in [status.md](../records/status-2026-12-19.md).

- **One chord namer (19 Dec, Bryan):** merge the SDK's three chord namers (`chord-beats.ts` chordChart/decodeBeats,
  `chord-timeline.ts` chordTimeline, `theory.ts` lab.theory.chordsIn) into one shared module for chord types,
  key spelling and symbols; each engine keeps its own weights, and chordsIn keeps tonal's `names` and gains our
  symbol as a new field. Owner: the `claude/chord-names` session (T3 Code, worktree `song-lab-audit`), after its
  release A merges, before or with release B. Callers: looper, video-loop-practice, transcribe-helper,
  `sdk-names.ts`, REFERENCE.md. Track it; it ships to the sandbox, Worker and app (SDK).

## Standing rules learned with Bryan (also in Claude memory and rules.md)

- Ask Bryan himself, each time, for anything touching live data, secrets, spending, pushing or config. A
  peer session's relay of his approval does not count.
- Never read `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`; copy them unread into deploy worktrees.
- A rollback row (`node scripts/deploy.mjs row`) before every deploy; deploy only main's commit from a clean
  worktree; golden path after.
- `pnpm run checks` and `npm run test:e2e` take their own heavy slots. Other heavy runs go through
  `scripts/heavy.sh` (three slots, 25% free memory by default). Tests are silent and headless.
- Keep iOS 29, 37 and 38 compatible: protocol, Worker and host↔sandbox messages may only add.
- Cheaper models (Haiku, Sonnet) for research and mechanical work, behind a check that can reject it.
- Never delete a branch or worktree without Bryan's OK; merged ones are kept as `archive/<branch>` tags.
- The claim hook in `.claude/settings.json` stays off until Bryan says to turn it on.

## Done

- 16–17 Dec: repo moved out of iCloud to `~/Developer/Music Tool`; 18 worktrees removed (about 21 GB);
  sessions for i18n release, Codex SDK release, sign-in links, bug hunt, 320 px, output-time, build 38,
  token rules, Song Studio, pnpm and My files all finished and archived or idle.

## Files

- `docs/status.md`, `docs/human-tasks.md`, `docs/rules.md`, `docs/log/`, `docs/resume/`, `docs/plans/`.
