# Orchestrator release: keys sound at the press, six-moves on the sandbox (18 December)

Two finished pieces whose chats ended before deploying (Bryan: "Archive what is done and keep others moving").

- **Keys and frets sound at the press** (merge `a2e16ec1`, press-sound-now): `<lab-keyboard sound>`,
  `<lab-fretboard sound>` and `lab.sound.hold` start at `lab.sound.pressTime()` instead of Tone's 0.1 s look-ahead.
- **Six-moves on the sandbox and Worker:** Chord-Change Minute, Looper, Sing-Back and Timing Trainer no longer move
  anything on Start. Their app part was already live in `1dee0dcc`.
- **Checks:** recorded on `fec06fba`; e2e press-sound + templates 53/54 on spare ports, the one failure (FSRS quiz,
  `templates.spec.ts:691`) passed 3/3 alone.
- **Deploy:** rollback row `5a0f0c83`, `release sandbox,worker,app` from a clean worktree. Golden path 18 Dec 18:44
  UTC: 21/21 (chromium, webkit, firefox). All three live markers read `5a0f0c83`.
- **Housekeeping:** pnpm and My files chats archived; 14 merged worktrees from the other account's chats removed
  (about 5 GB), branches kept as `archive/<branch>` tags. Started U8 (one press does it), the third translation
  pass, and Note Reader's staff height on phones.

## Translations, app `6efc8c9d` (19:13 UTC)

Bryan: "Yes, deploy them". The i18n pass 3 session can't copy the env files, so the orchestrator deployed main
`6efc8c9d` (row) over merges `1eb00025` and `d563ac2f`: "How to practice" for 26 tools, the Guides pages and
Community in es, pt, fr, de and ja, plus two U8 changes in Community (Block at once with Undo; the report form
opens after a guest signs in, commit `8be558e2`). Checks recorded on `d563ac2f`; golden path 21/21.
