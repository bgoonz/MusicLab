# SDK wave 1: release steps (draft, not run)

Branch `claude/sdk-wave-1-ef044c`. Nothing here has been deployed. Bryan approves before any step runs.

## What goes out

| Task                                                                       | Commit    | Part that carries it                                                            |
| -------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------- |
| `<lab-tab>` bends, slides, hammer-ons, pull-offs                           | `027699a` | sandbox (SDK), Worker (REFERENCE.md)                                            |
| `lab.excerpt` frets, fingers, tuning, capo, `toTab()`; Tab Riff Trainer v2 | `d036e8d` | app (MusicXML reader, template), sandbox (SDK), Worker (REFERENCE.md, template) |
| Effects on parts and the band (EQ, reverb, delay, drive)                   | `e4d987e` | sandbox (SDK), Worker (REFERENCE.md)                                            |
| Vocal Warm-Ups in Your Range (`/practice/vocal-warm-ups-in-your-range`)    | `97b7c27` | app (page, pictures, sitemap), Worker (template as a builder example)           |

The Worker deploy also brings the AI builder's `REFERENCE.md` up to date (handoff open task 23: the
live Worker still has the copy without `lab.view`).

## Steps

1. Merge `claude/sdk-wave-1-ef044c` into `main` (fast-forward or merge commit), run
   `npm run typecheck`, `npx vitest run`, `cd apps/worker && npx vitest run`.
2. Make a clean worktree of that `main` commit, run `npm ci` in it, and copy in
   `apps/web/.env.local` (without opening it).
3. Re-check what's live just before deploying: `git fetch && git log --oneline -5 origin/main main`
   and the top of `docs/rollback.md`. If anything newer went out, rebuild from current `main`.
4. Add the rollback row below (with the real commit) to `docs/rollback.md` and commit it.
5. From the clean worktree, in this order:
   ```bash
   node scripts/deploy.mjs sandbox
   ```
   ```bash
   node scripts/deploy.mjs app
   ```
   ```bash
   node scripts/deploy.mjs worker
   ```
6. Check: `https://practicelabmusic.com/deploy-meta.json` names the commit;
   `/practice/vocal-warm-ups-in-your-range` and `/practice/guitar-tab-riff-trainer` load with no console
   errors; on the Tab Riff Trainer, import `apps/web/src/excerpts/fixtures/tab.musicxml` bars 1–2 and
   see "From your score" with H, P, "full" and a slide line. Record the sandbox preview id and the
   Worker version id in the handoff and the rollback row.
7. Push `main` only if Bryan asks.

## Draft rollback row

| When (UTC) | What                                                                                                                                                                                                                                                                              | Part                 | New live                                                                                 | Roll back to                                                                                                                                     | Data or coupling notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _(date)_   | SDK wave 1: `<lab-tab>` bends/slides/hammer-ons/pull-offs; `lab.excerpt` frets, fingers, tuning, capo and `toTab()`, Tab Riff Trainer v2; effects (EQ, reverb, delay, drive) on parts and the band; Vocal Warm-Ups in Your Range template; Worker gets the current `REFERENCE.md` | sandbox, app, Worker | sandbox (id in the handoff log), app (this row's commit), Worker (id in the handoff log) | sandbox `66bbd26d`, app `8cce5f9`, Worker `1f8ec017-7917-45d4-baee-31c4d09dfcb5` (re-check these against the top of this table before deploying) | Sandbox, then app, then Worker. Each can roll back alone: the excerpt schema is not strict, so an older sandbox drops the new `frets`/`fingers`/`tuning`/`capo` fields and an older app never sends them; Tab Riff Trainer v2 on an older sandbox just doesn't offer "From your score" (`lab.excerpt.hasTab` is undefined). A tool built by the AI after the Worker deploy that calls `part.effects` or `lab.excerpt.toTab` needs the new sandbox, so roll the Worker back with the sandbox. Stored data: passages imported after the deploy keep the new optional fields in IndexedDB; an older app ignores them. Passages imported before it have no tab data until re-imported. New template only adds its own tool data. |

## Not verified before release

- Nobody has listened to the effects (balance, drive loudness) or measured CPU on a phone.
- Vocal Warm-Ups: no real voice or microphone; cues not listened to; not tried on a phone.
- Tab techniques and fret data: checked with our own fixture only, not a real Guitar Pro or
  MuseScore tab export.
