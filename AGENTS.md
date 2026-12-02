# Session handoff

Several sessions, on different accounts and computers, work on this project. Read `docs/session-handoff.md` first, add yourself to its **In flight** list before editing, and update it before you finish.

# Sunburst UI test

When the user asks for a Sunburst UI test, a Sunburst pass, or a before-and-after AI mockup of an app page, read `.claude/skills/sunburst-ui-test/SKILL.md` and follow it. Use the script there from the project root.

For a local page in Codex, reuse the dev server at `http://localhost:5173`. If it is down and `preview_start` is unavailable, use the `practice-lab` launch command from `.claude/launch.json` (`npm run dev`).

Use the available subagent to review the screenshot with the prompt from the skill. Use the local image viewer to inspect the PNGs and embed them in the final reply with Markdown image links and absolute paths. If the shell sandbox blocks Chromium or the OpenRouter request, use the normal Codex approval flow for the affected command.
