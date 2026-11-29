# Practice Lab

Custom music-practice tools, built by AI from your lessons and ideas. Each tool is a small web
app written against the **Practice SDK** and run in a locked-down sandbox: it can do anything
inside its own page, but it can't reach the network, your account or the rest of the app.

> This is the `rewrite` branch. Phases 1–3 (sandbox, SDK, templates) are done; see
> [docs/rewrite-plan.md](docs/rewrite-plan.md) for what comes next.

## Run it

Requires Node 22.12 or newer (`.nvmrc` pins 26).

```powershell
npm install
npm run dev
```

Open http://localhost:5173. This is the sandbox playground: pick a template from the sidebar,
or edit/paste a tool file and press **Run** (Ctrl+Enter).

`npm run dev` starts two servers:

| Server | URL | What |
|---|---|---|
| web | http://localhost:5173 | The app (Vite + React) |
| sandbox | http://127.0.0.1:5174 | The sandbox page that runs tool code, rebuilt on change and served with production security headers |

They must stay on different hosts (`localhost` vs `127.0.0.1`) so the browser isolates them.

## Layout

```
apps/web           the app: playground, ToolFrame + SandboxController, services
apps/sandbox       run.html bootstrap, security headers, static server
packages/protocol  tool manifest, tool file format, host ↔ sandbox messages (zod)
packages/sdk       the Practice SDK, exposed to tools as window.lab
templates/         starter tools, also the AI's examples (see templates/README.md)
tests/e2e          Playwright tests, including hostile tools that try to escape
docs/              plan and security model
```

## Writing a tool

A tool is one HTML file: a JSON manifest followed by markup, styles and scripts that use
`lab`. See [packages/sdk/REFERENCE.md](packages/sdk/REFERENCE.md) for the full API, and
[templates/](templates/README.md) for twelve working tools and the conventions they follow.

```html
<script type="application/lab-manifest">
{ "id": "my-click", "version": 1, "sdkVersion": "0", "title": "My Click", "category": "Metronome" }
</script>

<lab-play-button clock></lab-play-button>
<lab-tempo clock></lab-tempo>
<script>
  lab.clock.onBeat(({ time, beat }) => lab.sound.click(time, { accent: beat === 0 }));
</script>
```

## Checks

```powershell
npm run typecheck
npm test            # unit tests (Vitest)
npm run test:e2e    # browser tests (Playwright; reuses running dev servers)
```

First-time e2e setup: `npx playwright install chromium --only-shell`.

## Security

See [docs/sandbox-security.md](docs/sandbox-security.md) for the threat model, what the tests
verify, and the known gaps.
