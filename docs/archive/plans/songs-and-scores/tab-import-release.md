# Tab import and Tab Riff Trainer v3: release steps (draft, not run)

Branch `claude/tab-import`. Nothing here has been deployed. Bryan approves before any step runs.

## What goes out

| Change                                                                                                                                                                           | Part that carries it                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Guitar Pro (GP3/4/5, GPX, GP7/8, `.gtp`) and text tab import; Paste tab in the passage picker                                                                                    | app (alphaTab loads on demand as its own chunk, about 256 KB Brotli, only when a Guitar Pro file is opened) |
| Excerpt frets carry vibrato, dead notes, palm mutes and harmonics                                                                                                                | app (readers), sandbox (SDK)                                                                                |
| `<lab-tab>` wraps into numbered lines, `bars-per-line`, `loop()`, `cursor()`, `pick`, new letters v x m n                                                                        | sandbox (SDK), Worker (REFERENCE.md)                                                                        |
| Tab Riff Trainer v3: tab editor (keys and keypad), saved riffs, bars per line, tap-to-loop bars, speed trainer, count-in and click toggles, four sounds, five new practice riffs | app (template), Worker (template as a builder example)                                                      |

## Steps

1. Merge `claude/tab-import` into `main`, run `npm run typecheck`, `npx vitest run`,
   `cd apps/worker && npx vitest run`.
2. Make a clean worktree of that `main` commit, `npm ci`, copy in `apps/web/.env.local` (without opening it).
3. Re-check what's live: `git fetch && git log --oneline -5 origin/main main` and the top of
   `docs/rollback.md`.
4. Add the rollback row below to `docs/rollback.md` and commit it.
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
6. Check `https://practicelabmusic.com/deploy-meta.json`; on `/templates/tab-riff-trainer` import
   `apps/web/src/excerpts/fixtures/riff.gp5` and paste a text tab; write a riff in Edit mode on a phone.
7. Push `main` only if Bryan asks.

## Draft rollback row

| When (UTC) | What                                                                                                             | Part                 | New live | Roll back to                                                                                                                      | Data or coupling notes                                                                                                                                                                                                                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------- | -------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _(date)_   | Guitar Pro and text tab import, Paste tab; `<lab-tab>` lines, loops, cursor, new techniques; Tab Riff Trainer v3 | sandbox, app, Worker | _(ids)_  | the row above it at deploy time (on 6 December: sandbox `9a47ee1a`, app `07a2013`, Worker `7c88ee0f-5860-4c2a-8bcd-287d7f9775b2`) | Sandbox first. Tab Riff Trainer v3 needs the new sandbox (`bars-per-line`, `loop`, `cursor`, `pick`): roll the sandbox back with the app. Passages imported from Guitar Pro or text tab stay in IndexedDB; an older app still opens them as passages (the schema is unchanged; the new fret fields are dropped). Saved riffs live in the tool's own data and are ignored by v2. |

## Not verified before release

- Real Guitar Pro files from Guitar Pro, TuxGuitar or the web (only our own fixtures); `.gpx` beyond
  its header; GP8.
- Text tab from real sites: column timing is a guess by nature.
- The editor on a real phone with a touch keyboard; nobody has listened to the four sounds.
- Power Tab (`.ptb`) and TuxGuitar (`.tg`) are not read.
