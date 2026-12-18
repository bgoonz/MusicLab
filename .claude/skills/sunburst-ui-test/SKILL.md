---
name: sunburst-ui-test
description: >-
  Before/after AI mockup of one app page: screenshot, UI suggestions from a subagent, then a redraw
  by GPT Image 2.5 Sunburst. Use when asked for a "sunburst UI test" or pass, or an AI mockup of a page.
---

# Sunburst UI test

Two passes over a single page:

1. **Suggest**: screenshot the page; a subagent looks at it and writes UI suggestions.
2. **Apply**: send the screenshot and the suggestions to `openai/gpt-image-2.5-sunburst` on OpenRouter, which returns a redrawn screenshot.

The run **stops once the image comes back**: show the user the before and after and the suggestions. Do not change any code unless the user asks for that afterwards.

Script: `.claude/skills/sunburst-ui-test/scripts/sunburst.mjs` (run it from the project root so it finds `.env`).

## Steps

### 0. Pick the page and the run folder

- The user names one page: a path (`/library`), a route name, or a full URL. A bare path goes on the local dev server, `http://localhost:5173`.
- For a localhost URL, make sure the dev server is up: `preview_start` with `name: "practice-lab"` (it reuses a running one). Don't start it with Bash.
- Run folder: `test-results/sunburst/<page-slug>-<YYYYMMDD-HHMM>/` (git-ignored). For example `test-results/sunburst/library-20261130-2030/`.
- If the page needs a signed-in user or a certain state that a fresh browser won't have, say so before shooting rather than shooting a sign-in screen.

### 1. Screenshot

```bash
node .claude/skills/sunburst-ui-test/scripts/sunburst.mjs shoot "<url>" "<run>/before.png"
```

Options: `--width 390 --height 844` for a phone view (default is 1440x900 desktop), `--full` for the full scrollable page. Prefer the viewport-only shot: the image model does better on a single screen than on a very tall page. Open `before.png` with Read to check it shows the right page (not an error, a spinner or a sign-in page) before going on.

### 2. Suggestions (subagent)

Start one `general-purpose` subagent. Its prompt is the user's question, word for word (spelling included), followed only by the line that tells it where the screenshot is. Add no other instructions, context or rules:

> what do you think of this ui and what do you reccomend to imrpove it and make it look better dont look at any site files just giveme what you think
>
> Screenshot: `<absolute path to before.png>` (open it with the Read tool)

When it replies, save its reply as it is to `<run>/suggestions.md` yourself, without editing it, and pass that file to Sunburst.

### 3. Apply with Sunburst

```bash
node .claude/skills/sunburst-ui-test/scripts/sunburst.mjs apply --image "<run>/before.png" --suggestions "<run>/suggestions.md" --out "<run>/after.png"
```

- Uses `OPENROUTER_API_KEY` from the environment, `.env.local` or `.env`.
- The model defaults to `openai/gpt-image-2.5-sunburst`. Change it with `--model <id>` or `SUNBURST_MODEL` in `.env`.
- Sunburst is an image-only model, so the script calls OpenRouter's `/api/v1/images` endpoint (the chat endpoint refuses it with a 404) with the screenshot as an `input_references` image. Optional: `--quality low|medium|high|xhigh|max` (default high), `--aspect 16:9` (default auto). For a chat model that can draw (Gemini image, GPT-5 Image), add `--endpoint chat`.
- One run at high quality costs about $0.05 (the script prints the usage line).
- Image generation can take a minute or two; give the command a 5-minute timeout.
- If OpenRouter returns an error, show the user the error message and stop. Don't keep retrying.

### 4. Show the result and stop

- Open `after.png` with Read to make sure it really is a redrawn page.
- `SendUserFile` with `before.png` and `after.png` (display `render`), with the caption "before / after".
- In the reply: the page and URL, the numbered suggestions, and a short note on which suggestions Sunburst applied well, missed, or garbled (text is often misspelled in generated images), plus the run folder path.
- Then stop. Building the changes in code is a separate step that the user asks for.

## In Codex

- A local page: reuse the dev server at `http://localhost:5173`. If it is down and `preview_start` is
  unavailable, run the `practice-lab` launch command from `.claude/launch.json` (`npm run dev`).
- Use Codex's subagent for step 2, with the same prompt. Inspect the PNGs with the local image viewer and
  embed them in the final reply as Markdown images with absolute paths (instead of `SendUserFile`).
- If the shell sandbox blocks Chromium or the OpenRouter request, use the normal approval flow for that
  command.
