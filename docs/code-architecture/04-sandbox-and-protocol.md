# 4. Sandbox and protocol

How a tool is kept away from the musician's account, and how it is allowed to ask for things. The threat model, including known gaps, is [sandbox security](../security/sandbox-security.md). This chapter is the mechanism.

## The tool file format

A tool is one HTML document. `packages/protocol/src/tool-file.ts` is the only parser and serializer.

```html
<script type="application/json" id="lab-manifest">
{ "id": "gap-click-ramp", "version": 1, "sdkVersion": "0", "title": "…", … }
</script>
<!-- then ordinary markup, a <style>, and scripts that call window.lab -->
```

`parseToolFile` reads the manifest, checks it with `ToolSchema`, and returns `{ manifest, html }`. `serializeToolFile` writes the same shape. The HTML body is capped (`LIMITS.toolHtmlBytes`, 256 KB). Saved state from `lab.save` is capped at 100 KB.

The manifest's `id` is lowercase letters, digits and dashes. For a template, that id is the filename without `.html`. `manifest.version` is the stored version number. `sdkVersion` must be the current `SDK_VERSION` (`"0"`).

## The manifest

`packages/protocol/src/manifest.ts`.

| Field | Role |
|---|---|
| `id`, `version`, `sdkVersion` | Identity. The repository refuses a version whose id or version disagrees with the record |
| `title`, `description`, `category`, `instructions` | What the Library and the AI show |
| `permissions` | The only capabilities the host will grant (see below) |
| `settings` | Fields a routine or a link can preset |
| `review` | The tool can bring back items it reported as missed (`lab.review`) |
| `excerpt` | The tool can use a score passage the musician imported (`lab.excerpt`) |

**Permissions are the only capability switch.** Network, the tool's own storage, popups and navigation are never available, no matter what the manifest says.

| Permission | What the host will do |
|---|---|
| `microphone` | Open the mic and forward pitch, onsets, level |
| `midi` | Forward MIDI notes |
| `youtube` | The older YouTube player |
| `video` | YouTube, TikTok, Facebook or Instagram in the practice player, and `lab.openLink` |
| `audio` | The musician's recording, older player |
| `media` | The musician's audio or video file, with markers |
| `export` | Offer a file to save. The app still asks about every file |
| `record` | Takes and the looper. The audio stays in the app |

## The five security layers

### 1. Separate site

The sandbox is served from a different registrable site than the app. Site isolation gives it its own process, so a frozen tool cannot freeze the app, and the watchdog can remove the frame.

On the website that site is `practice-lab-sandbox.pages.dev`. In local development it is `127.0.0.1`, while the app is `localhost`. In the phone, the packed copy is `plsandbox://sandbox` (iOS) or `https://offline-sandbox.practicelabmusic.com` (Android), which are different origins from the webview (`capacitor://localhost` / `https://localhost`). The offline copy is served by native code with the headers from `offlineSandboxHeaders()` in `headers.mjs`. Player pages are left out of that copy: those sites need the network anyway.

`frame-ancestors` lists `deploy.json` `appOrigins` and nothing else. A page on another origin cannot embed `run.html`.

### 2. `sandbox="allow-scripts"` iframe

`SandboxController` sets exactly this:

```ts
iframe.setAttribute("sandbox", "allow-scripts"); // no allow-same-origin
iframe.setAttribute("allow", "autoplay");        // no microphone or midi delegation
iframe.referrerPolicy = "no-referrer";
```

No `allow-same-origin` means an **opaque origin**: no cookies, no storage, no access to the parent, no forms, no popups, no modal dialogs, no top-level navigation. Messages from the frame arrive with `event.origin === "null"`. Any other origin means isolation is broken, and the host stops with status `unavailable`.

### 3. Content Security Policy

`apps/sandbox/headers.mjs` is the one source of truth. `server.mjs` sends it locally. `scripts/build-prod.mjs` writes the Cloudflare `_headers` file from it. `headers.test.ts` fails when they drift.

For `run.html` (`documentHeaders`):

```
default-src  'none'
script-src   'unsafe-inline' blob: {sandboxOrigin}
style-src    'unsafe-inline' {sandboxOrigin}
img-src      data: blob: {sandboxOrigin}
font-src     data: {sandboxOrigin}
media-src    data: blob: {sandboxOrigin}
connect-src  {sandboxOrigin}/sounds/ {sandboxOrigin}/scores/
worker-src   blob:
frame-src    'none'
object-src   'none'
form-action  'none'
base-uri     'none'
frame-ancestors {appOrigins}
```

`connect-src` is the only network path: the sample library and the bundled score library on the sandbox's own origin. `unsafe-inline` scripts are required because the tool's code is inline. There is no `eval` allowance beyond what the lint already rejects in tool source.

Also set: `Permissions-Policy` denying camera, geolocation, payment, USB, serial, HID, Bluetooth, display-capture, WebAuthn and clipboard-read; `Referrer-Policy: no-referrer`; `nosniff`; `Cache-Control: no-store` on the document.

Assets are readable cross-origin (`Access-Control-Allow-Origin: *`), because an opaque-origin document makes every asset request cross-origin.

#### The player pages

`youtube.html`, `tiktok.html`, `facebook.html` and `instagram.html` each get a different policy (`playerHeaders`). `PLAYER_SOURCES` names the only third-party origins that page may load. YouTube may frame `youtube-nocookie.com` and load `youtube.com` scripts. The others are narrower. The tool's own document still has `frame-src 'none'`.

`score.html` (`scoreHeaders`) loads no frames and opens no network. It draws a score the app handed it.

### 4. Validated message protocol

`packages/protocol/src/messages.ts` defines both directions. `run.ts` parses with `HostToSandboxSchema` and drops anything else. `SandboxController` parses with `SandboxToHostSchema` and, for a `request`, checks the method against the manifest's permissions again.

Host → sandbox, in outline:

| Type | When |
|---|---|
| `init` | Once, delivering the tool, theme, settings, review items, excerpt |
| `ping` | Watchdog |
| `input` | A pitch, onset, MIDI note, or similar, after the host did the I/O |
| `storage` | The answer to `lab.save` / `lab.load` |
| replies | The answer to a `request` id |

Sandbox → host, in outline:

| Type | When |
|---|---|
| `ready`, `loaded` | Handshake |
| `pong` | Watchdog |
| `console`, `error` | Forwarded, truncated, rate-limited |
| `request` | A method name plus a payload. The method list is `RequestMethod` |
| `result` | The session tally for a routine |
| `activity` | Clock or sound started or stopped |
| `size` | The tool's height |
| `snapshot` | A picture of the tool, only as an answer to an id the host asked for |
| `panel` | The phone layout's collapsed or open panel |

A new method is four edits that ship together: the schema in `messages.ts`, the SDK wrapper, the handler in `controller.ts`, and the sandbox side in `run.ts`. The "where to change" table in [conventions](11-conventions-and-invariants.md) lists them.

Requests the host handles include storage, input start/stop, latency calibration, the video and media players, takes, the looper, export, `link.open`, `tool.open`, full page, and `memory`. The controller is the list that actually runs. The schema is the list that is even parsed.

### 5. Watchdogs

The host pings. If `pong` stops, the iframe is removed and the status becomes `unresponsive`. A boot that never reaches `ready` becomes `unavailable`. Console traffic is capped so a tool cannot fill memory by logging. `lab.save` payloads over the byte cap are refused. Samples that fail to load degrade inside the SDK (a synth stands in) and the host is told with `samples-failed`.

## Extra hardening in `run.ts`

On boot the sandbox deletes the WebRTC constructors and replaces `alert`, `confirm` and `prompt` with functions that do nothing. A tool shares a JavaScript realm with the SDK: `Object.freeze` on `window.lab` stops casual replacement, and it does not stop a tool from reading anything else on the page. The boundary is the iframe, the CSP and the host's checks.

```ts
Object.defineProperty(window, "lab", {
  value: Object.freeze(lab),
  writable: false,
  configurable: false,
});
```

## Static lint before anything runs

`packages/protocol/src/lint.ts` scans tool source before the sandbox executes it, and the generator refuses a file that fails. The rules reject network calls, storage, dialogs, `eval`, external URLs, and constructing an `AudioContext` (the SDK owns the one audio engine). `templates/templates.test.ts` runs the same lint on every template, so an example cannot teach a pattern the sandbox would block.

Lint is a filter on the way in. The CSP and the opaque origin are what hold if a tool gets past it.

## How tool code is actually executed

`run.ts` loads the SDK, or for the site's own templates the parts they name ([how](05-practice-sdk.md#parts-loaded-only-for-the-sites-own-templates)), and says `ready`. It receives `init`, installs `window.lab`, parses the HTML with `DOMParser`, adopts the nodes into the live document, and recreates each `<script>` so the browser runs it. Scripts do not run inside `DOMParser`'s document. The tool then posts `loaded`.

There is one tool per iframe. Switching tools destroys the frame and starts again. Theme and a few later messages can update a running tool; they do not deliver a second HTML document.

## Tool pictures

A tool built with AI gets a picture of itself for its card. The host cannot see inside the frame, so the sandbox draws its own page.

`ToolFrame` asks, a couple of seconds after the tool starts, via `SandboxController.snapshot`. `run.ts` lazily loads `apps/sandbox/src/snapshot.ts`, which copies the top of the page with computed styles inlined, turns canvases and images into `<img>` elements, puts that in an SVG `foreignObject`, and draws it on a canvas (`img-src data:` allows the canvas read). Web fonts fall back to system fonts. A tainted canvas means no picture. The host accepts a snapshot only as the answer to an id it just asked for.

`tool/useThumbnailCapture.ts` decides when: the saved tool's current version, built with AI, with no picture of that version yet. The picture is stored on the tool record and, for a published tool of that version, on the community entry. See [data model](07-data-model.md#tools).

Template cards are different. They are painted files in `apps/web/public/social/` and WebP thumbnails, produced by `scripts/pictures/template-images.ts` and `npm run card-thumbs`. A new template's checklist is in [gotchas](../gotchas/app-sdk-tools.md).

## Height reporting

`reportSize()` measures the **body**, not the viewport, with a `ResizeObserver` and a `MutationObserver` batched into one frame. Measuring the body means a tool sized to `100vh` reports the frame's height instead of growing forever. The host caps the result (3,000 px) and `ToolFrame` applies it as `--content-height`. Inside a tool stage the page scrolls, not the frame.

Until `loaded`, `ToolFrame` covers the frame with a placeholder of the same size (`tool-starting.ts`), so a dark-theme page does not flash a white iframe. It fades out once the tool is running. A failure screen replaces it.
