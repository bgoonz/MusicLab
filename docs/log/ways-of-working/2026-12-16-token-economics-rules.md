# Investigation 09 adopted as one working rule (16 December 2026)

Bryan asked for [investigation 09](../../archive/research/09-multi-agent-token-economics.md) to be put into practice
for the development workflow (Claude, Codex and Cursor sessions, the orchestrator, subagents). Most of the
report is about debates, majority votes and reasoning benchmarks, which no session here runs. The parts that
apply went into [rules.md](../../rules.md#the-shared-checkout-and-worktrees) as one bullet beside the subagent
rule: say how a result will be checked before spawning; keep sequential work in one thread and use a second
agent for independent lookups or separate tasks; a cheaper model only where that check can reject its work,
never with the last word; shared material first in a brief, the per-agent ask last, no timestamp or role line
on top. Bryan chose this minimal form over a longer rules section, a spawn checklist skill and a spend script,
to keep the rules short.

Nothing in the report conflicts with a standing Bryan decision: "no limit on subagents" is about load, and the
rule is about purpose; "Claude reviews cheaper-model work" is the same rule. The report's figures cite papers
nobody here has opened; don't quote them as checked. The product's own AI calls were out of scope (investigation
07 already covers them). A planner change made along the way was taken back out before merging.

Commits: the rules bullet and this log, merged into `main`. Docs only: nothing to deploy.
