# Practice Lab

Several sessions, on different accounts and computers, work on this project and cannot see each other's chats. The files in this repo are the shared memory.

Before editing:

1. Run `node scripts/resume-status.mjs`. The steps are in [docs/resume/README.md](docs/resume/README.md).
2. Read [docs/session-handoff.md](docs/session-handoff.md) through **Open tasks**, then stop. Search **Decisions and gotchas** for your area.
3. Claim the task in `docs/resume/<slug>.md` and add one **In flight** line. Leave another session's files alone.
4. Follow [docs/rules.md](docs/rules.md).

Rewrite that file's **Next** before a long or risky step, and again before you stop or run out of room. The next session continues from the file. Something only Bryan can do goes in [docs/human-tasks.md](docs/human-tasks.md) in the same commit; the resume file stores the id.

**Finished work ships as soon as it is checked:** review the committed code (`git diff main...<branch>`), merge into `main`, run the checks, and deploy with `node scripts/deploy.mjs` after a [docs/rollback.md](docs/rollback.md) row if no issues are found (Bryan's standing OK, 9 December 2026). If issues are found, don't deploy: fix or send back, and say what is held. Live data changes, secrets, spending and pushing to GitHub still need Bryan's OK each time.

# Sunburst UI test

When the user asks for a Sunburst UI test, a Sunburst pass, or a before-and-after AI mockup of an app page, read `.claude/skills/sunburst-ui-test/SKILL.md` and follow it. Use the script there from the project root.

For a local page in Codex, reuse the dev server at `http://localhost:5173`. If it is down and `preview_start` is unavailable, use the `practice-lab` launch command from `.claude/launch.json` (`npm run dev`).

Use the available subagent to review the screenshot with the prompt from the skill. Use the local image viewer to inspect the PNGs and embed them in the final reply with Markdown image links and absolute paths. If the shell sandbox blocks Chromium or the OpenRouter request, use the normal Codex approval flow for the affected command.
