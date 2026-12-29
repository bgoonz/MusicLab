@AGENTS.md

Claude only: `.claude/settings.json` denies reading the `.env` files, `git add -A`, `git stash` and raw
`wrangler`/`firebase` deploys; each computer's own Claude settings deny `git push` ([guards](docs/rules.md#guards)).
Never loosen those rules. Ask Bryan to run a push himself, except a cloud session's own `claude/...` branch.
