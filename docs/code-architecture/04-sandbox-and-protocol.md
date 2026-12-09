# 4. Sandbox and protocol

> The threat model, what the tests verify and the known gaps live in
> [`docs/security/sandbox-security.md`](../security/sandbox-security.md). This document explains **how the code is
> structured** to deliver it.

## The tool file format

A tool is one HTML file: a manifest in a typed script tag, then everything else.

```html
<script type="application/lab-manifest">
  { "id": "my-click", "version": 1, "sdkVersion": "0", "title": "My Click", "category": "Metronome" }
</script>

<style>
  /* CSS */
</style>
<div><!-- markup --></div>
<script>
  lab.clock.onBeat(({ time, beat }) =>
    lab.sound.click(time, { accent: beat === 0 }),
  );
</script>
```

`packages/protocol/src/tool-file.ts` owns both directions:

- `parseToolFile(source)` — finds the manifest tag with one regex, `JSON.parse`s it, validates with
  `ToolManifestSchema`, treats **everything else in the file** as `html`, and validates the whole
  thing with `ToolSchema`. Throws `ToolFileError` with a readable message.
- `serializeToolFile(tool)` — pretty-prints the manifest with `<` escaped as `\u003c` so the JSON
  cannot close its own script element, then the HTML.

This one format is used for templates, AI output, export, import, the Workshop's text editor and
community publishing. There is no second representation.

## The manifest

```ts
{
  id: /^[a-z0-9][a-z0-9-]{1,79}$/,      // lowercase, digits, dashes
  version: int >= 1,                     // always rewritten to the stored version number
  sdkVersion: "0",                       // literal; bump when the lab surface breaks
  title: <= 80 chars,
  description: <= 300 chars,
  category: "Metronome" | "Play-along" | "Rhythm" | "Ear training"
          | "Technique" | "Sight-reading" | "Theory",
  instructions?: <= 1000 chars,          // how to practice, not how the code works
  permissions: ("microphone" | "midi" | "video" | "media" | "export" | "record" | "youtube" | "audio")[],
                                         // youtube/audio: older names, still accepted
  settings?: SettingField[],             // what a routine may preset (max 16)
  review?: boolean,                      // can bring back items it reported as missed
  excerpt?: boolean,                     // can use an imported MusicXML passage
}
```

Hard limits (`LIMITS` in `manifest.ts`), enforced on both sides:

| Limit                     | Value         |
| ------------------------- | ------------- |
| Tool HTML                 | 256,000 bytes |
| `lab.save()` payload      | 100,000 bytes |
| One console/error message | 4,000 chars   |

**Permissions are the only capability switch.** Everything not listed — network, its own storage,
popups, navigation — is never available to any tool, regardless of manifest.

## The five security layers

### 1. Separate site

The sandbox is served from a different registrable site than the app. Site isolation gives it its
own OS process, so a frozen tool cannot freeze the app and the watchdog can actually act.

### 2. `sandbox="allow-scripts"` iframe

`SandboxController` sets exactly this, and nothing else:

```ts
iframe.setAttribute("sandbox", "allow-scripts"); // no allow-same-origin
iframe.setAttribute("allow", "autoplay"); // no microphone/midi delegation
iframe.referrerPolicy = "no-referrer";
```

No `allow-same-origin` means an **opaque origin**: no cookies, no storage, no access to the parent,
no forms, no popups, no modal dialogs, no top-level navigation. Messages from the frame arrive with
`event.origin === "null"`; if the host ever sees anything else it halts with
`status: "unavailable"`, because that would mean the isolation is broken.

### 3. Content Security Policy

`apps/sandbox/headers.mjs` is the one source of truth, used by `server.mjs` locally and converted
into a Cloudflare `_headers` file by `scripts/build-prod.mjs`.

```
default-src  'none'
script-src   'unsafe-inline' blob: {sandboxOrigin}   inline tool code + SDK chunks + audio worklets
style-src    'unsafe-inline' {sandboxOrigin}
img-src      data: blob: {sandboxOrigin}
font-src     data: {sandboxOrigin}
media-src    data: blob: {sandboxOrigin}
connect-src  {sandboxOrigin}/sounds/                 the ONLY network path, for MP3 samples
worker-src   blob:
frame-src    'none'
object-src   'none'
form-action  'none'
base-uri     'none'
manifest-src 'none'
frame-ancestors {appOrigins}                         only the app may embed it
```

Plus `Permissions-Policy` denying camera, geolocation, payment, USB, serial, HID, Bluetooth,
display-capture, WebAuthn and clipboard-read; `Referrer-Policy: no-referrer`; `nosniff`;
`Cache-Control: no-store`.

Assets get `Access-Control-Allow-Origin: *` and `Cross-Origin-Resource-Policy: cross-origin`,
because an opaque-origin document makes every asset request cross-origin.

The practice player pages (`youtube.html`, `tiktok.html`, `facebook.html`, `instagram.html`) each get
their own, different policy — that is the whole point of keeping them in separate documents.
`PLAYER_SOURCES` in `headers.mjs` lists, per site, the only third-party origins its page may load
(`playerHeaders(provider, …)`): YouTube may frame `youtube-nocookie.com` and load `youtube.com`
scripts; TikTok and Instagram may only frame their own site; Facebook may load
`connect.facebook.net` and frame/load images from `facebook.com`. `server.mjs` (local) and the
generated `_headers` file (Cloudflare Pages) apply them; `vite.config.ts` builds the four pages.

#### The player pages

The app shows a player page in its own iframe beside the tool (`VideoPanel.tsx`), only after the
musician presses "Load …", so nothing connects to the site before that. Every page shares
`src/players/loop.ts` (passage, repeat, gap, speed where the site allows it, pass count, obeying
the app's commands) and `src/players/bridge.ts` (the `lab-video-command` / `lab-video-state`
messages with the app, defined in `protocol/src/video.ts`). Each site file adapts its embed:

| Page           | Embed                                    | What works                                                                                                                                                                                 |
| -------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `youtube.ts`   | IFrame Player API                        | play, pause, seek, speed, state                                                                                                                                                            |
| `tiktok.ts`    | `tiktok.com/player/v1/{id}`, postMessage | play, pause, seek, state, **after the musician presses ▶ inside the player once** (TikTok sends `onPlayerReady` only then; checked 2 December 2026 from localhost and a public HTTPS site) |
| `facebook.ts`  | Facebook SDK `fb-video` (no app ID)      | play, pause, seek, state; public videos only                                                                                                                                               |
| `instagram.ts` | `instagram.com/{p,reel}/{id}/embed/`     | shown only; Instagram offers no control or events                                                                                                                                          |

`lab.media` needs no player page: the musician's own file plays in the app's `MediaPanel.tsx`
(with `mediaGraph.ts` for pitch shifting and the focus filters) and is never sent to the tool.

### 4. Validated message protocol

Both directions are discriminated unions in `packages/protocol/src/messages.ts`, and **both sides
`safeParse` before acting**.

- Host → sandbox: `init`, `ping`, `response`, `theme`, `input`, `snapshot` (`id`, `width`, `height`)
- Sandbox → host: `ready`, `loaded`, `pong`, `error`, `console`, `request`, `result`, `size`,
  `activity` (`source: "clock" | "sound"`, `active`; see
  [tool activity](03-runtime-architecture.md#flow-1-running-a-tool)), `snapshot` (`id`, and a JPEG
  `image` data: URL up to `SNAPSHOT_MAX_CHARS`, or an `error`; see [tool pictures](#tool-pictures))

Requests a tool may make (`REQUEST_METHODS`): `storage.load`, `storage.save`, `input.start`,
`input.stop`, `latency.calibrate`, `video.player`, `video.control`, `media.player`, `media.control`,
`file.export`, `takes`, and the older `youtube.player`, `audio.player`, `audio.control`. Nothing else
exists. The video, media, export and takes methods need the matching permission (`takes` needs
`"record"`); player and recorder state comes back as `input` events of kind `video`, `media` or
`takes`. Starting a take also needs a press inside the tool (transient user activation with focus in
its frame), and only one recording runs at a time, at least a second apart.

Host-side guards in `SandboxController`:

| Guard                     | Value                                                                     |
| ------------------------- | ------------------------------------------------------------------------- |
| Source check              | `event.source === iframe.contentWindow` **and** `event.origin === "null"` |
| Requests                  | 10 per second, then refused with a message                                |
| Size reports              | 30 per second, capped at 3,000 px                                         |
| Events surfaced to the UI | 1,000, then one warning and silence                                       |
| `storage.save` payload    | `jsonByteLength <= LIMITS.stateBytes`                                     |
| Malformed messages        | Counted; one warning on the first, then ignored                           |

Sandbox-side guards in `run.ts`:

| Guard           | Value                                                                  |
| --------------- | ---------------------------------------------------------------------- |
| Console output  | 60 messages/second, then a throttle notice                             |
| `lab.result`    | Debounced to one per 250 ms                                            |
| Request timeout | 10 s (60 s for `latency.calibrate`, which plays clicks and may prompt) |
| `init`          | Accepted once; later `init`s ignored                                   |
| Host origin     | Must be in `__APP_ORIGINS__`, and pinned to the first one that spoke   |

### 5. Watchdogs

- **Ping/pong** every 1 s; 4 s of silence → the iframe is removed, status `unresponsive`.
- **Load counting**: the `load` listener is attached _before_ `src` is set, so the first load is
  always the sandbox page. A second `load` means the tool navigated its own frame → removed
  immediately, status `navigated`.
- **Boot timeout**: 15 s without `ready` → status `unavailable` with a "is the sandbox running?"
  message.

Removing the iframe destroys its browsing context, which is the only reliable way to stop a frozen
or navigated page.

## Extra hardening in `run.ts`

- `RTCPeerConnection`, `webkitRTCPeerConnection`, `RTCDataChannel` and `RTCIceTransport` are
  deleted and redefined as non-configurable `undefined`. WebRTC can reach the network regardless of
  `connect-src`; this is best-effort, and the remaining gap is documented in the security doc.
- `alert`, `confirm` and `prompt` are replaced with functions that log a helpful warning, because
  the sandbox would otherwise block them silently.
- Every `console` level is wrapped to forward to the host as well as the real console.
- `error`, `unhandledrejection` and `securitypolicyviolation` are all forwarded, so the Workshop's
  automatic repair loop sees exactly what the sandbox blocked, with a plain-language explanation
  ("Tools cannot use the network.", "Tools cannot use eval() or new Function.").
  - CSP violations caused by devtools fetching the sandbox's _own_ source maps are filtered out.
    Otherwise every tool would look broken and the repair loop would fire for nothing. This is also
    why the production sandbox build uses `sourcemap: "hidden"`.

## Static lint before anything runs

`packages/protocol/src/lint.ts` catches six classes of mistake in generated code _before_ it is
saved, so the model can be told precisely what to change:

| Rule            | Catches                                                                   | Told to use instead      |
| --------------- | ------------------------------------------------------------------------- | ------------------------ |
| `network`       | `fetch(`, `XMLHttpRequest`, `new WebSocket`, `sendBeacon`, `EventSource(` | inline everything        |
| `storage`       | `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`          | `lab.save` / `lab.load`  |
| `dialogs`       | bare `alert(`, `confirm(`, `prompt(`                                      | show it in the page      |
| `eval`          | bare `eval(`, `new Function(`                                             | —                        |
| `external`      | `<script src>`, `<link href>`, `@import`, `<iframe>`                      | inline, or `lab`         |
| `audio-context` | `new AudioContext` / `webkitAudioContext` / `OfflineAudioContext`         | `lab.sound`, `lab.clock` |

The same rules are asserted against every template by `templates/templates.test.ts`, so the AI's
examples can never teach a pattern the sandbox would block.

## How tool code is actually executed

```ts
const parsed = new DOMParser().parseFromString(tool.html, "text/html");
for (const node of [...parsed.head.childNodes, ...parsed.body.childNodes]) {
  const imported = document.importNode(node, true);
  document.body.appendChild(imported);
  activateScripts(imported); // scripts parsed by DOMParser are inert; re-create them
}
```

`activateScripts` copies each inert `<script>` into a fresh element (setting `async = false` for
`src` scripts) so they run **in document order**. This is why a tool's scripts behave exactly as
they would in a normal page.

`window.lab` is installed _before_ any tool code runs:

```ts
Object.defineProperty(window, "lab", {
  value: Object.freeze(lab),
  writable: false,
  configurable: false,
});
```

Nothing in the sandbox is a secret from the tool — they share a realm. The boundary is the iframe,
the CSP and the host's validation, not JavaScript-level hiding.

## Tool pictures

A tool built with AI gets a picture of itself for its card (December 2026). The host can't see inside
the frame, so the sandbox draws its own page: `ToolFrame`'s `onSnapshot` asks 2.5 s after the tool
starts (`SandboxController.snapshot(800, 420)`), and `run.ts` lazily loads `apps/sandbox/src/snapshot.ts`,
which copies the top of the page (as tall as the 800 × 420 shape allows at the frame's width) with
each element's computed style inline, turns canvases, pictures and video frames into `<img>`s and
`::before`/`::after` into spans, puts it in an SVG `<foreignObject>` and draws that on a canvas
(`img-src data:` allows it). Web fonts fall back to system fonts; a tainted canvas (a browser that
taints `foreignObject`, or a tool canvas with outside pixels) just means no picture. The host only
accepts an answer to an `id` it asked for. A tool could send any picture of itself this way, which is
no more than it can already draw on its own page.

`tool/useThumbnailCapture.ts` decides when (Workshop and tool page): the saved tool's current version,
built with AI (`created`, `changed`, `repaired`), with no picture of that version yet. The picture is kept
on the `ToolRecord` and, for a published tool of that version, on its community entry; see
[data model](07-data-model.md#tools).

## Height reporting

`reportSize()` measures the **body**, not the viewport:

```ts
const bottom = Math.max(
  body.getBoundingClientRect().bottom + scrollY,
  body.offsetTop + body.scrollHeight,
);
```

watched by both a `ResizeObserver` and a `MutationObserver`, batched into `requestAnimationFrame`,
and only sent when the value changes. Measuring from the body means a tool sized to `100vh`
reports the frame's height instead of endlessly growing it. The host caps the result at 3,000 px
and `ToolFrame` applies it as the `--content-height` CSS variable. Inside a `.tool-stage` (tool,
practice, routine, community and running Workshop pages) the frame takes that height, so the page
scrolls rather than the frame.
