# Sandbox security model

Tools are written by an AI or by other users, so the app treats every tool as hostile. The
goal: a tool can do anything with its own page and its own saved data, and nothing else.

## Layers

1. **Separate site.** The sandbox is served from a different site than the app (locally
   `127.0.0.1:5174` vs `localhost:5173`; in production a dedicated domain, such as a second
   Firebase Hosting site on `web.app`). Browsers with site isolation put it in its own process,
   so a frozen tool can't freeze the app.
2. **`sandbox="allow-scripts"` iframe** with no `allow-same-origin`. The document gets an opaque
   origin, so it has no cookies, storage or access to the parent page. It also can't submit
   forms, open popups, show modal dialogs or navigate the top window.
3. **Content Security Policy** (`apps/sandbox/headers.mjs`): `default-src 'none'`, and
   `connect-src` limited to the sandbox's own `/sounds/` path so the SDK can load its sample
   library. No other fetch, XHR, WebSocket or beacon, and no remote images, fonts or scripts.
   No eval. `frame-ancestors` restricts embedding to the app. The `/sounds/` exception only
   reaches static files we host; at worst a tool could put data in a query string that lands in
   our own hosting logs.
4. **Host-side protocol** (`apps/web/src/sandbox/controller.ts`). Every message from the frame
   must come from that iframe with origin `"null"` and pass a zod schema. Storage requests are
   size-limited (100 KB) and rate-limited (10/s), and console output is capped.
5. **Watchdogs.** The host pings the tool every second and removes the iframe after 4 s of
   silence. A second `load` event means the tool navigated its frame; it is removed
   immediately.

## Verified by tests

`tests/e2e/sandbox.spec.ts` runs hostile tools in real Chromium and checks that each of these
is blocked: fetch (app, external, the sandbox outside `/sounds/`, and a `/sounds/../` path
escape), XHR, WebSocket, remote images, cookies, localStorage, IndexedDB, reading the parent DOM
or URL, top-level navigation, popups, WebRTC and oversized saves. It also checks that the sample
library loads, self-navigation, links and refresh tags going nowhere (also with patched
prototypes), same-page links still working, infinite loops, error reporting and storage.

## Known gaps

- **Navigation can leak data before it is stopped (narrowed).** A tool can still navigate its
  own frame with script (`location.href = …`) to an external URL with data in the query string;
  the host removes the frame on the next `load`, after the request was sent. No CSP directive
  covers a frame navigating itself, and the Navigation API's cancelable `navigate` event is
  switched off in opaque-origin documents, so this can't be cancelled from inside the sandbox
  today. What is closed: links (`<a>`, `<area>`, clicked by the user or by script) are cancelled
  by a capture listener the bootstrap installs before tool code runs, and `<meta http-equiv>` and
  `<base>` are stripped from tool HTML, so neither sends a request. What is narrowed: the lint
  rules reject code that sets the page's address, and published tools must pass
  `checkPublishable` (`packages/protocol/src/publish-check.ts`): no address changes and no
  password, email, phone, code or payment fields, so a public tool can't pose as a sign-in box
  and send what someone types. `firestore.rules` repeats both checks for community writes
  (`npm run test:rules` runs them against the emulator). Static checks can be dodged by a
  determined author (for example `window["loc" + "ation"]`), so what leaks stays limited to
  what the tool knows: its own code, its own saved progress and what the person types into it.
  The tool never receives user identity, tokens or other tools' data, and that must stay true.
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
  non-extractable `CryptoKey` in IndexedDB (`apps/web/src/services/secrets.ts`). Requests go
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
pitch readings, attack times, a level and MIDI notes. A tool can't record audio, the browser's
permission prompt names the app, the app shows a "Listening" indicator with Stop buttons outside
the sandbox, and input stops when the tool is closed. The app re-checks the manifest on every
request, so a tool that skips the SDK and posts `input.start` itself is refused (tested).

## Production checklist

- The sandbox domain must not be same-site with the app (different registrable domain, or a
  public-suffix host like `*.web.app`).
- Serve `run.html` with exactly the headers from `documentHeaders()`, and assets with
  `assetHeaders()`. Generate `firebase.json` headers from `headers.mjs`; don't copy them by hand.
- Set `APP_ORIGINS` and `SANDBOX_ORIGIN` at build time for both apps (`VITE_SANDBOX_ORIGIN` for
  the web app).
