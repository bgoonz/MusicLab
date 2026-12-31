# Sandbox security model

Tools are written by an AI or by other users, so the app treats every tool as hostile. The
goal: a tool can do anything with its own page and its own saved data, and nothing else.

## Layers

1. **Separate site.** The sandbox is served from a different site than the app (locally
   `127.0.0.1:5174` vs `localhost:5173`; in production its own Cloudflare Pages site,
   `practice-lab-sandbox.pages.dev`). Browsers with site isolation put it in its own process,
   so a frozen tool can't freeze the app.
2. **`sandbox="allow-scripts"` iframe** with no `allow-same-origin`. The document gets an opaque
   origin, so it has no cookies, storage or access to the parent page. It also can't submit
   forms, open popups, show modal dialogs or navigate the top window.
3. **Content Security Policy** (`apps/sandbox/headers.mjs`): `default-src 'none'`, and
   `connect-src` limited to the sandbox's own `/sounds/` and `/scores/` paths so the SDK can load its
   sample and score libraries. No other fetch, XHR, WebSocket or beacon, and no remote images, fonts or scripts.
   No eval. `frame-ancestors` restricts embedding to the app. Those two exceptions only
   reaches static files we host; at worst a tool could put data in a query string that lands in
   our own hosting logs.
4. **Host-side protocol** (`apps/web/src/sandbox/controller.ts`). Every message from the frame
   must come from that iframe with origin `"null"` and pass a zod schema. Storage requests are
   size-limited (100 KB) and rate-limited (10/s), and console output is capped. `lab.memory`
   requests (items and files a tool keeps) go through the same rate limit and are filed by the host
   under the tool's storage key, so a tool reaches only its own items; ids are made by the host, and
   sizes and counts are capped per tool and per device ([tool memory](../features/tools/tool-memory.md)).
   "Open in Score Player" in My files sends a tool one file it didn't ask for (`open-file`, `packages/protocol/src/storage/file-pick.ts`):
   only one of our own listed templates on its own page (`apps/web/src/files/opening/open-in.ts`), only the file the musician
   pressed, once, up to 128 MB, and never its folder or the list. Community, AI-built and changed tools get none.
5. **Watchdogs.** The host pings the tool every second and removes the iframe after 4 s of
   silence. A second `load` event means the tool navigated its frame; it is removed
   immediately.

## Verified by tests

`tests/e2e/tool-page/sandbox.spec.ts` runs hostile tools in real Chromium and checks that each of these
is blocked: fetch (app, external, the sandbox outside its libraries, and a `/sounds/../` path
escape), XHR, WebSocket, remote images, cookies, localStorage, IndexedDB, reading the parent DOM
or URL, top-level navigation, popups, WebRTC and oversized saves. It also checks that the sample
library loads, self-navigation, infinite loops, error reporting and storage.

## Known gaps

- **Navigation can leak data before it is stopped.** A tool can navigate its own frame to an
  external URL with data in the query string; the host removes the frame on the next `load`,
  after the request was sent. What leaks is limited to what the tool knows: its own code and
  its own saved progress. The tool never receives user identity, tokens or other tools' data,
  and that must stay true.
- **WebRTC and DNS prefetch** can reach the network outside CSP. The bootstrap removes the
  `RTCPeerConnection` constructors, but a determined tool could recover them from a nested
  `about:blank` frame. The same data limit applies.
- **Same-process browsers.** Without site isolation (Safari, Chrome on Android below a memory
  threshold) an infinite loop in a tool also blocks the app until the browser's hang dialog.
  The watchdog can only act when the frame runs in its own process.
- **Shared sandbox process.** All tools share the sandbox site, so a just-killed frozen tool
  can delay the next tool by about a second while the browser tears down its process.
  Per-tool subdomains on a public-suffix domain would remove this if it ever matters.

## API keys

- **Keys you bring:** stored in localStorage encrypted with AES-GCM; the encryption key is a
  non-extractable `CryptoKey` in IndexedDB (`apps/web/src/services/ai/secrets.ts`). Requests go
  from the browser straight to openrouter.ai. The sandbox origin can't reach the app's storage,
  so tools can never read the key. Code running on the app's own origin (XSS, a malicious
  extension) could still use it, which is why the app must never run third-party or
  user-provided script outside the sandbox.
- **Server key:** `OPENROUTER_API_KEY` in `.env`, read only by `apps/server`, which listens on
  loopback. Anyone who can reach the server can spend the key; before hosting it, put it
  behind sign-in, App Check and per-user rate limits.
- Generated code is untrusted like any other tool. It never sees either key and always runs in
  the sandbox.

## Microphone and MIDI

Browsers refuse `getUserMedia` in opaque-origin frames ("Invalid security origin"), so a tool
can never open the microphone, and the iframe gets no microphone or MIDI delegation at all. When
a tool that declares `"microphone"` or `"midi"` in its manifest asks, the app
(`apps/web/src/sandbox/input.ts`) opens the device itself and forwards only musical events:
pitch readings, attack times, a level and MIDI notes. With `"record"` the app records takes and Looper
layers itself; a tool gets summaries, waveforms and notes, never the audio. A tool can't record on its own, the browser's
permission prompt names the app, the app shows a "Listening" indicator with Stop buttons outside
the sandbox, and input stops when the tool is closed. The app re-checks the manifest on every
request, so a tool that skips the SDK and posts `input.start` itself is refused (tested).
Stopping, pausing or hiding something is answered even when the tool has used up its ten requests a second (tested).

## Recordings opened in the player

A tool with `"media"` never gets the sound of a song opened in the app's player. The app may send that song to one of
its services only for its own templates on their own pages (`openTool` in `ToolFrame.tsx`), and MuScriptor also for a
routine's step that is one of them, unchanged (`ownTemplate`: the page checks the loaded tool itself with
`templateSource`, never a name or a manifest). Any other tool is told that MuScriptor isn't there, a request for it is refused before the song is read (tested), and separating a song takes the
player's own button.

## Video and links

Tools with the `video` (or older `youtube`) permission can offer one video at a time (YouTube, TikTok,
Facebook or Instagram) through the validated host protocol. The app constructs the embed URL from the video ID and bounded playback options and
renders a separate cross-origin player document after a user click. That document has its own
Content Security Policy for that site's player. The tool document's policy keeps external
scripts and nested frames blocked. `lab.openLink` asks the app to open a YouTube, TikTok or Instagram
search or video link; the app rebuilds the address (`packages/protocol/src/media/open-link.ts`) and acts only
after a press in the tool, so the frame still has no popups.

## Production checklist

- The sandbox domain must not be same-site with the app (different registrable domain, or a
  public-suffix host like `*.web.app`).
- Serve `run.html` with exactly the headers from `documentHeaders()`, and assets with
  `assetHeaders()`. The build writes them from `headers.mjs` (the Pages `_headers` file); don't copy them by hand.
- Set `APP_ORIGINS` and `SANDBOX_ORIGIN` at build time for both apps (`VITE_SANDBOX_ORIGIN` for
  the web app).
