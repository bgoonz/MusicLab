@AGENTS.md

Claude only: `.claude/settings.json` denies reading the `.env` files, `git add -A`, `git stash` and raw
`wrangler`/`firebase` deploys; each computer's own Claude settings deny forced, deleting and unchecked pushes ([guards](docs/rules.md#guards)).
Never loosen those rules. Push only what AGENTS.md allows, and only with a plain
`git push origin <branch>`; if that is refused, ask Bryan to run it.
