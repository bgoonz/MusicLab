# Rollback plan

Started 5 December 2026 at the owner's request: from here on, every deploy records what was live
before it and how to put that back. Newest first. Any session that deploys adds a row.

## How to roll back

The site has two parts that deploy separately. Roll back only the part that broke, unless the entry
says they must go together (an app change that needs a new sandbox page, for example).

**Sandbox (Cloudflare Pages, tool frames and score page).** Fastest: Cloudflare dashboard → Workers &
Pages → `practice-lab-sandbox` → Deployments → the previous deployment's "…" menu → **Rollback to this
deployment**. Takes seconds, no build. The deployment ids are in the table below; the full list is

```bash
cd apps/sandbox && npx wrangler pages deployment list --project-name practice-lab-sandbox
```

**App (Firebase Hosting, practicelabmusic.com).** Fastest: Firebase console → Hosting → Release
history → the previous release's menu → **Rollback**. Or rebuild the earlier commit from a clean
worktree (never from the shared working folder, which may hold other sessions' edits):

```bash
git worktree add --detach /tmp/rollback <commit>
```

then copy `apps/web/.env.local` into it, link `node_modules`, and run `node scripts/deploy.mjs app`
(and `sandbox` if needed) from that folder. Check `https://practicelabmusic.com/deploy-meta.json`
afterwards: it names the commit that's live.

**Code.** A rollback of the site doesn't change `main`. If the change itself is wrong, `git revert`
its commit (named below) so the next deploy doesn't bring it back, and note it in the handoff.

**Saved data.** None of the entries below change stored data formats unless the entry says so, so
a rollback never needs a data migration. Template versions only go up: a saved copy a musician
updated stays updated after a rollback, and that's harmless.

## Deploys

| When (UTC) | What | Part | New live | Roll back to | Data or coupling notes |
|---|---|---|---|---|---|
| 6 Dec ~20:00 | Every dialog and pop-up closes on a click outside or Escape: shared `Modal` and `Popover` (`e92390f`); the account menu now closes on an outside click; the OpenRouter key dialog and sign-in card are native dialogs | app | app (this row's commit) | app `a8be41b` | App only; Worker and sandbox untouched. Code between `a8be41b` and this row is only `e92390f` plus handoff notes. No data change. |
| 6 Dec ~19:30 | Site banners stay put (no flash on reload; left out of the pre-rendered pages) and share one design: icon, one line (two on phones) with More only when it overflows, an action button, a close button (`d20f00d`). Built from current `main`, so it also carries `7e5241c` (banners one line, Share and ? below banners), `572c927` (tool pages: the tool comes first), `7850e8c` (Community print) and the back arrow `85fbfed` | app | app (this row's commit) | app `6f327cf` | App only; Worker and sandbox untouched. New localStorage keys `practice-lab:banner:announcement` and `practice-lab:banner:promotion` (a cached copy of each banner); an older app ignores them. Dismissal keys unchanged. |
| 6 Dec ~19:00 | Back arrow (←) at the top-left of every page, across from Share and ?, after moving between pages in the app | app | app `85fbfed` (not deployed yet; the SDK wave 1 release from current `main` would also carry it) | app `6f327cf` | App only; sandbox and Worker untouched. No data change. |
| 6 Dec ~19:00 | Feedback rewards: promotion banner (`announcements/promotion`), `/feedback?reward` form, Admin → Feedback rewards with Award (`b83b066`); the paid-limit report uses the same form | Worker, app, rules | Worker `afcf5f0b-4423-4118-b439-2725a3b0b78c`, app `6f327cf` (same app code as `b83b066`; only handoff notes after it), Firestore rules released 18:55 UTC | Worker `1f8ec017-7917-45d4-baee-31c4d09dfcb5`, app `8cce5f9` | Worker first (applies D1 `0013_reward_feedback.sql`, a new table only), then the app (releases the Firestore rule for `announcements/promotion`). Roll back the app alone if the banner or page breaks; the old Worker ignores the new table, which can stay (D1 has no down migration; leave it). Rolling back the Worker while the new app is live makes the reward form say it couldn't send. Awards already made are ledger grants and stay. Sandbox untouched. |
| 6 Dec ~18:30 | No "I hate AI" corner ribbon (No AI stays in Settings › AI), and beta features in Settings: Lessons, Live lessons, YouTube library and Calendar start off and join the sidebar under More only when turned on; Templates moves to the main sidebar | app | app (the commit after `9d305b1`, which carries this row) | app `387c793` | App only; sandbox and Worker untouched (the Worker's page-help copy of the sidebar, in `packages/protocol/src/guide.ts`, updates with its next deploy; page help is behind a flag). New settings field `betaFeatures` (a list) in `users/{uid}/settings/prefs` or the guest's localStorage; an older app drops it on read and keeps nav as before. The settings doc stays under the rules' 20-key limit (19). |
| 6 Dec ~17:00 | Chord Progression Ear Trainer v4: Stop pauses and becomes Resume | app, Worker | app (this row's commit), Worker (id in the handoff log) | app `38ddcbf`, Worker `c4c2f772-475d-4cfe-8c25-5993bf29d5b4` | Template-only change; sandbox untouched. Roll back either on its own (Firebase Hosting release history for the app; `npx wrangler rollback` for the Worker). No stored data change: the template saves the same settings and best streak. |
| 6 Dec ~16:45 | Song Chord Map v2: `lab.theory.chordTimeline` names sevenths, sus, dim/aug and slash chords, smoothed over time (`38ddcbf`) | sandbox, app, Worker | sandbox `66bbd26d`, app `38ddcbf` (deployed from the code commit; this row is `7f32715`, same code), Worker `c4c2f772-475d-4cfe-8c25-5993bf29d5b4` | sandbox `64b5c7f0`, app `e0619a8`, Worker `6dc2c8a6-3b29-4b6b-8594-dd954002b91a` | Roll back together, or at least sandbox and app: chordTimeline lives in the sandbox SDK, and the v2 template reads its new `root`/`quality`/`bass` fields (on the old sandbox it would show "undefined" names). No stored data change; the template saves only speed, transpose and loop. Worker only carries the AI builder's copy of the SDK reference and template. No migration. |
| 6 Dec ~16:20 | All of `main`: Check my chord listens until Stop (`lab.mic.start({ chords: true })`), Song Chord Map (`lab.theory.chordTimeline`), on top of Looper Pedal v3 | sandbox, app, Worker | sandbox (id in the handoff log), app (this row's commit), Worker (id in the handoff log) | sandbox `6d977ea8`, app `b899887`, Worker `335edde7-ba57-4f09-bdc2-64e23d59a494` | Sandbox, then app, then Worker. Roll the sandbox and app back together (the new sandbox SDK sends `chords: true` with mic start, which an older app refuses). The Worker only bundles the SDK reference and templates as builder examples; roll it back on its own if builds go wrong. No migrations, no stored data change: Song Chord Map is new, and Chord-Change Minute keeps its saved data's shape. |
| 6 Dec ~16:10 | Looper Pedal v3: one pedal, a free loop that starts when you play (`lab.looper.record({ at: "sound" })`) | sandbox, app | sandbox (id in the handoff log), app `c587d9d`+ | sandbox `d787201a`, app `436d496` | Sandbox first, then app. Roll back together: the new sandbox SDK sends `startOn: "sound"` (only for a free loop that waits for sound), which an older app refuses with an error in the tool; the v3 template on an older sandbox gets a RangeError for `at: "sound"`. Looper Pedal saves `length` and `start` too and `passes` as text in its own tool data; v2 ignores the new keys and clamps passes. No other stored data change. |
| 6 Dec ~16:05 | Bring the Worker up to `main`: SDK reference, protocol and Score Player template from `f164dba` (`lab.view`, Pages) for the AI builder | Worker | Worker (id in the handoff log), built from current `main` | Worker `d83cb862-636f-4a3a-bd50-1b42b8794bed` | Worker only; app `436d496` and sandbox `d787201a` already match `main`. No migration (none since `deb7e06`). |
| 6 Dec ~15:50 | Restore Full screen and Reset: the Score Player deploy (`f164dba`, 15:40) replaced app `62adb7d` with an older commit | app | app `a40ee69`+ (current `main`; same code as `62adb7d`) | app `f164dba` | App only. Sandbox stays `d787201a` (same sandbox code as `62adb7d`). No data change. |
| 6 Dec 15:40 | Score Player fits phones, Pages layout, full page (`lab.view`) | app, sandbox | app `f164dba`, sandbox `d787201a` (both built from `f164dba`; the app also went out from `dd04211` at ~15:36, same code) | app `b702894`, sandbox `b41be5c5` | App first, then sandbox. Either order is safe: an older app refuses the new `view` request and `<lab-sheet>` just stays put; an older sandbox never sends it. No stored data change: the Score Player adds an optional `layout` to its saved data, which older versions ignore. Roll back separately or together. |
| 6 Dec ~15:45 | Full screen and Reset on every tool (`62adb7d`); includes Score Player phones, Pages and `lab.view` full page (`f164dba`, other session) | sandbox, app | sandbox (id in the handoff log), app `62adb7d` | sandbox `b41be5c5`, app `b702894` | Roll back together: the Score Player template in the app uses `lab.view` and the new `<lab-sheet>` options from the new sandbox SDK. An older sandbox ignores the app's `view` messages, so the app alone degrades gracefully, but Score Player's full page needs both. No stored data changes. Reset removes one tool's progress key, only after the musician confirms. |
| 6 Dec 15:24 | Open tuner outlined button, icon and toolbar spacing | app | `b702894` | `deb7e06` | Hosting only. No data or SDK changes. Worker and sandbox unchanged. |
| 6 Dec 15:12 | Offbeat Click Ladder, Metric Modulation Metronome, Tempo Switch Practice | app, Worker | app `deb7e06`, Worker `d83cb862-636f-4a3a-bd50-1b42b8794bed` | app `890146d`, Worker `890b26e5-bac6-4b07-8912-2674a0da154b` | The Worker bundles the three templates as builder examples. Roll back either part independently. No migration or sandbox release. |
| 6 Dec ~15:10 | `lab.takes.listen` (a short, unsaved listen from the mic) and Chord-Change Minute v2 (Check my chord) | sandbox, app | sandbox (id in the handoff log), app `890146d` | sandbox `dc13117a`, app `1a224a5` | Roll back together (the SDK on the sandbox sends `takes` `listen`, which an older app refuses as an invalid request). No stored data changes: listen keeps nothing. Chord-Change Minute adds the `record` permission; saved data keeps its shape. |
| 6 Dec ~03:05 | Basic Pitch in a Web Worker; the watchdog ignores the page's own pauses (fixes Transcribe by Ear stopping on the first Guess the notes) | app | app `1a224a5` | app `14cfa41` (that one stops a tool on the first transcription on slower machines) | No data change. App only: the sandbox and SDK are unchanged. |
| 6 Dec ~02:55 | `lab.media.transcribe`, Transcribe by Ear v3 (Guess the notes); includes the reload banner (`ab6eb7e`) | sandbox, app | sandbox `dc13117a`, app `14cfa41` | sandbox `15b3dfce`, app `ab6eb7e` | Roll back together (the SDK on the sandbox sends `media.transcribe`, which an older app refuses with an error in the tool). No stored data changes; Transcribe by Ear's saved notes keep the same shape. |
| 6 Dec ~02:50 | Reload banner names the newest change, with Dismiss | app | app `ab6eb7e` | app `fd4320f` | No data change. `deploy-meta.json` gains an optional `change` field an older app ignores. Dismissal is one localStorage key, `practice-lab:update-dismissed`. |
| 6 Dec ~02:40 | Basic Pitch: `lab.takes.transcribe`, `lab.looper.transcribe`, `lab.theory.chordsIn`, Looper Pedal v2 | sandbox, app | sandbox `15b3dfce`, app `fd4320f` | sandbox `fac8e20c`, app `6ace3a6` | Roll back together (the SDK on the sandbox sends a request an older app refuses). No stored data changes; the model files under `/models/basic-pitch/` can stay. |
| 6 Dec 02:17 | Pop progression quiz, more genres (other session) | sandbox, app | sandbox `fac8e20c`, app `6ace3a6` | sandbox `547745b0`, app `562e0c2` | Pop trainer template v3 (no data change recorded by that session). |
| 6 Dec 02:16 | `<lab-sheet>` and the Score Player template | sandbox, app | sandbox `547745b0`, app `562e0c2` | sandbox `1da3d8d0`, app: the release before it in the Firebase history (the Twelve-Tone Matrix removal, `5ca19e8`, deployed by another session) | Roll back together: the lesson Scores section expects the new score page's controls, though the old page still draws. Score Player saves only in its own tool data. |
| 6 Dec ~01:50 | Lesson scores (OSMD) | sandbox, app | sandbox `1da3d8d0`, app `2679d3a` | sandbox `cc9f0363`, app `93e5ce9` | Scores live in a new IndexedDB store on each device; an older app ignores it. |
