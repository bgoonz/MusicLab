// Sandbox bootstrap. Runs inside an opaque-origin iframe, installs `window.lab`, receives one
// tool from the host and executes it. Tool code shares this realm, so nothing here is a secret
// from the tool. The sandbox attributes, CSP and the host's validation are the security boundary.
import {
  HostToSandboxSchema,
  listenForToolSwipe,
  LIMITS,
  SDK_VERSION,
  SNAPSHOT_MAX_CHARS,
  type SandboxToHost,
  type InputEvent,
  type RequestMethod,
  type Excerpt,
  type Output,
  type ReviewItem,
  type SettingValues,
  type Theme,
  type Tool,
  type MediaPartModels,
} from "@practice-lab/protocol";
import { installPanel, prepareLab } from "@practice-lab/sdk/lean";
import "./fonts.css";
import { badInit } from "./bad-init";
import { postToParent } from "./parent-origin";
import { requestTimeout } from "./request-timeouts";

declare const __APP_ORIGINS__: string[];

const allowedOrigins = new Set(__APP_ORIGINS__);
let hostOrigin: string | null = null;
let started = false;

// Which parts of the SDK to load (sandboxAddress in the SDK's source.ts). Taken out of the address before any tool code
// runs, so a tool finds the empty hash it always did.
const partsWanted = location.hash;
if (partsWanted)
  history.replaceState(null, "", location.pathname + location.search);

// ---------- side channels the CSP does not cover ----------
// WebRTC can reach the network regardless of connect-src. Removing the constructors is a
// best-effort measure. docs/security/sandbox-security.md lists the remaining channels.
for (const name of [
  "RTCPeerConnection",
  "webkitRTCPeerConnection",
  "RTCDataChannel",
  "RTCIceTransport",
]) {
  try {
    delete (window as unknown as Record<string, unknown>)[name];
    Object.defineProperty(window, name, {
      value: undefined,
      writable: false,
      configurable: false,
    });
  } catch {
    /* not present in this browser */
  }
}

// Modal dialogs are blocked by the sandbox. Say so instead of failing silently.
const dialogNotice = (name: string) =>
  console.warn(
    `${name}() is not available in tools. Show the message in the page instead.`,
  );
window.alert = () => dialogNotice("alert");
window.confirm = () => {
  dialogNotice("confirm");
  return false;
};
window.prompt = () => {
  dialogNotice("prompt");
  return null;
};

// ---------- messaging ----------
function send(message: SandboxToHost) {
  if (hostOrigin) {
    window.parent.postMessage(message, hostOrigin);
    return;
  }
  // Before the host has spoken: to the parent's own origin when the browser says which it is, else to
  // each origin that may embed us (postMessage drops it unless the origin matches, so only an allowed
  // host gets it). Safari throws for an origin it can't parse, such as the iOS app's
  // capacitor://localhost; that one is skipped and the others still get the message (parent-origin.ts).
  postToParent(message, allowedOrigins);
}

function clip(value: string) {
  return value.length > LIMITS.logChars
    ? `${value.slice(0, LIMITS.logChars - 1)}…`
    : value;
}

function describe(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (value === undefined) return "undefined";
  if (typeof value === "function")
    return `[function ${value.name || "anonymous"}]`;
  if (value instanceof Node) return `<${value.nodeName.toLowerCase()}>`;
  try {
    const seen = new WeakSet();
    return (
      JSON.stringify(value, (_key, item: unknown) => {
        if (typeof item === "object" && item !== null) {
          if (seen.has(item)) return "[circular]";
          seen.add(item);
        }
        return typeof item === "bigint" ? `${item}n` : item;
      }) ?? String(value)
    );
  } catch {
    return String(value);
  }
}

// Simple rate limit so a tool logging in a tight loop can't flood the host.
let windowStart = 0;
let sentInWindow = 0;
let throttled = false;
function allowLog() {
  const now = performance.now();
  if (now - windowStart > 1000) {
    windowStart = now;
    sentInWindow = 0;
    throttled = false;
  }
  sentInWindow += 1;
  if (sentInWindow <= 60) return true;
  if (!throttled) {
    throttled = true;
    send({
      type: "console",
      level: "warn",
      message: "Console output throttled (more than 60 messages per second).",
    });
  }
  return false;
}

for (const level of ["log", "info", "warn", "error", "debug"] as const) {
  const original = console[level].bind(console);
  console[level] = (...args: unknown[]) => {
    original(...args);
    if (allowLog())
      send({
        type: "console",
        level,
        message: clip(args.map(describe).join(" ")),
      });
  };
}

window.addEventListener("error", (event) => {
  if (!allowLog()) return;
  const error = event.error as Error | undefined;
  send({
    type: "error",
    source: "runtime",
    message: clip(event.message || describe(error) || "Unknown error"),
    stack: error?.stack ? clip(error.stack) : undefined,
    line: Number.isInteger(event.lineno) ? event.lineno : undefined,
    column: Number.isInteger(event.colno) ? event.colno : undefined,
  });
});

window.addEventListener("unhandledrejection", (event) => {
  if (!allowLog()) return;
  const reason = event.reason as unknown;
  send({
    type: "error",
    source: "promise",
    message: clip(`Unhandled promise rejection: ${describe(reason)}`),
    stack:
      reason instanceof Error && reason.stack ? clip(reason.stack) : undefined,
  });
});

// Policy violations are reported as warnings so the author (or the AI repair loop) can see
// that a tool tried to use something the sandbox does not allow.
document.addEventListener("securitypolicyviolation", (event) => {
  if (!allowLog()) return;
  // The browser's developer tools fetching the sandbox's own source maps (or scripts) through the
  // page can trip connect-src. That isn't the tool's doing, so it isn't reported: reporting it would
  // show every tool as broken and start the AI repair loop for nothing.
  const sandboxFile = event.blockedURI.startsWith(`${location.origin}/assets/`);
  if (
    event.effectiveDirective === "connect-src" &&
    (sandboxFile || /\.map(\?|#|$)/.test(event.blockedURI))
  )
    return;
  const directive = event.effectiveDirective;
  const why =
    directive === "connect-src"
      ? "Tools cannot use the network."
      : event.blockedURI === "eval"
        ? "Tools cannot use eval() or new Function()."
        : "Tools can only use code and assets that are part of the tool or the SDK.";
  send({
    type: "console",
    level: "warn",
    message: clip(
      `Blocked by the sandbox (${directive}): ${event.blockedURI || "inline"}. ${why}`,
    ),
  });
});

// ---------- host requests (storage) ----------
let nextRequestId = 1;
const pending = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (error: Error) => void }
>();

function request(method: RequestMethod, params?: unknown): Promise<unknown> {
  const id = nextRequestId++;
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method} timed out`));
    }, requestTimeout(method));
    pending.set(id, {
      resolve: (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      reject: (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
    });
    send({ type: "request", id, method, params });
  });
}

// ---------- musical input forwarded by the host ----------
const inputListeners = new Set<(event: InputEvent) => void>();

// ---------- running a tool ----------
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

/** Scripts parsed by DOMParser are inert; recreate them so they execute, in document order. */
function activateScripts(root: Node) {
  const scripts =
    root instanceof HTMLScriptElement
      ? [root]
      : root instanceof Element
        ? [...root.querySelectorAll("script")]
        : [];
  for (const inert of scripts) {
    const live = document.createElement("script");
    for (const attribute of inert.attributes)
      live.setAttribute(attribute.name, attribute.value);
    if (inert.src) live.async = false;
    live.textContent = inert.textContent;
    inert.replaceWith(live);
  }
}

// Results are small, but a tool calling lab.result() in a loop shouldn't flood the host.
let lastResultAt = 0;
let pendingResult: ReturnType<typeof setTimeout> | null = null;
function reportResult(message: SandboxToHost) {
  const wait = 250 - (performance.now() - lastResultAt);
  if (pendingResult) clearTimeout(pendingResult);
  pendingResult = setTimeout(
    () => {
      pendingResult = null;
      lastResultAt = performance.now();
      send(message);
    },
    Math.max(0, wait),
  );
}

type PreparedLab = Awaited<ReturnType<typeof prepareLab>>;

function runTool(
  sdk: PreparedLab,
  tool: Tool,
  theme: Theme,
  settings?: SettingValues,
  review?: string[],
  defaults?: SettingValues,
  inputLatencyMs?: number,
  excerpt?: Excerpt,
  reviewItems?: ReviewItem[],
  panel?: boolean,
  phone?: boolean,
  output?: Output,
  lockScreen?: boolean,
  mediaAnalyze?: boolean,
  mediaSession?: boolean,
  mediaOpen?: boolean,
  mediaLink?: boolean,
  mediaLines?: boolean,
  mediaParts?: boolean,
  mediaModels?: MediaPartModels[],
  mediaNotesBy?: string,
  mediaPiano?: boolean,
  mediaCarryOn?: boolean,
  pickPassage?: boolean,
  myFiles?: boolean,
  sounds?: Record<string, string>,
) {
  applyTheme(theme);
  document.title = tool.manifest.title;
  const lab = sdk.install({
    manifest: tool.manifest,
    request,
    onInput: (listener) => inputListeners.add(listener),
    settings,
    defaults,
    review,
    reviewItems,
    inputLatencyMs,
    output,
    saveOutputOffset: (measurement) =>
      send({ type: "output-offset", ...measurement }),
    excerpt,
    report: (result) => reportResult({ type: "result", result }),
    activity: (source, active, held) =>
      send({ type: "activity", source, active, ...(held ? { held } : {}) }),
    soundFailed: () => send({ type: "sound-failed" }),
    samplesFailed: () => send({ type: "samples-failed" }),
    lockScreen,
    mediaAnalyze,
    mediaSession,
    mediaOpen,
    mediaLink,
    mediaLines,
    mediaParts,
    mediaModels,
    mediaNotesBy,
    mediaPiano,
    mediaCarryOn,
    pickPassage,
    myFiles,
    sounds,
  });

  const parsed = new DOMParser().parseFromString(tool.html, "text/html");
  for (const node of [...parsed.head.childNodes, ...parsed.body.childNodes]) {
    const imported = document.importNode(node, true);
    document.body.appendChild(imported);
    try {
      activateScripts(imported);
    } catch (error) {
      send({ type: "error", source: "load", message: clip(describe(error)) });
    }
  }
  send({ type: "loaded" });
  reportSize();
  // Phones: settings and "How to use" behind the app's Settings button (only when the app draws one).
  if (panel) {
    installPanel({
      help: tool.manifest.instructions,
      phone,
      report: (state) => send({ type: "panel", ...state }),
      onInput: (listener) => inputListeners.add(listener),
    });
  }
  return lab;
}

/**
 * Tell the host how tall the page's content is. Measured from the body, not the viewport, so a
 * tool sized to the frame (height: 100vh) reports the frame's height and doesn't grow it.
 */
function reportSize() {
  let last = -1;
  let queued = false;
  const measure = () => {
    queued = false;
    const body = document.body;
    // The body's box, or what overflows it when a tool gives the body a fixed height.
    const bottom = Math.max(
      body.getBoundingClientRect().bottom + window.scrollY,
      body.offsetTop + body.scrollHeight,
    );
    const height = Math.ceil(
      bottom + (parseFloat(getComputedStyle(body).marginBottom) || 0),
    );
    if (height === last) return;
    last = height;
    send({ type: "size", height: Math.min(100_000, Math.max(0, height)) });
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(measure);
  };
  new ResizeObserver(queue).observe(document.body);
  // Content can also grow inside a body whose own size is fixed.
  new MutationObserver(queue).observe(document.body, {
    childList: true,
    subtree: true,
  });
  queue();
}

type HostMessage = ReturnType<typeof HostToSandboxSchema.parse>;

/** The SDK with the parts the app asked for. The page says ready once it is here, and the tool comes after that. */
let sdk: PreparedLab | null = null;

function start(init: Extract<HostMessage, { type: "init" }>, sdk: PreparedLab) {
  const lab = runTool(
    sdk,
    init.tool,
    init.theme,
    init.settings,
    init.review,
    init.defaults,
    init.inputLatencyMs,
    init.excerpt,
    init.reviewItems,
    init.panel,
    init.phone,
    init.output,
    init.lockScreen,
    init.mediaAnalyze,
    init.mediaSession,
    init.mediaOpen,
    init.mediaLink,
    init.mediaLines,
    init.mediaParts,
    init.mediaModels,
    init.mediaNotesBy,
    init.mediaPiano,
    init.mediaCarryOn,
    init.pickPassage,
    init.myFiles,
    init.sounds,
  );
  const rest = () => void lab.loadRest().catch(() => undefined);
  if ("requestIdleCallback" in window)
    setTimeout(() => requestIdleCallback(rest, { timeout: 5000 }), 1500);
  else setTimeout(rest, 3000);
}

window.addEventListener("message", (event: MessageEvent<unknown>) => {
  if (event.source !== window.parent || !allowedOrigins.has(event.origin))
    return;
  if (hostOrigin && event.origin !== hostOrigin) return;

  const parsed = HostToSandboxSchema.safeParse(event.data);
  if (!parsed.success) {
    const problem = started ? null : badInit(event.data, parsed.error);
    if (problem)
      send({ type: "error", source: "load", message: clip(problem) });
    return;
  }
  const message = parsed.data;

  if (message.type === "init") {
    if (started || !sdk) return;
    started = true;
    hostOrigin = event.origin;
    // Optional on tool pages. Keep the port out of the tool's window message handlers.
    if (event.ports[0]) {
      event.stopImmediatePropagation();
      const port = event.ports[0];
      listenForToolSwipe(document.documentElement, port.postMessage.bind(port));
    }
    start(message, sdk);
    return;
  }
  receive(message);
});

function receive(message: HostMessage) {
  switch (message.type) {
    case "ping":
      send({ type: "pong", id: message.id });
      break;
    case "snapshot": {
      const { id, width, height } = message;
      // Loaded when asked: most tool runs never need it.
      void import("./snapshot")
        .then(({ snapshotPage }) => snapshotPage(width, height))
        .then((image) =>
          send(
            image.length <= SNAPSHOT_MAX_CHARS
              ? { type: "snapshot", id, image }
              : { type: "snapshot", id, error: "The picture was too big." },
          ),
        )
        .catch((error: unknown) =>
          send({
            type: "snapshot",
            id,
            error: clip(describe(error)).slice(0, 400),
          }),
        );
      break;
    }
    case "theme":
      applyTheme(message.theme);
      break;
    case "key": {
      // As if pressed in the tool: its own listeners first, then the SDK's shortcuts (ui/keys.ts).
      const code =
        message.key === " "
          ? "Space"
          : /\d/.test(message.key)
            ? `Digit${message.key}`
            : message.key === "?"
              ? "Slash"
              : "KeyK";
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent("keydown", {
          key: message.key,
          code,
          bubbles: true,
          cancelable: true,
        }),
      );
      break;
    }
    case "piano-key":
      // As if pressed in the tool, down and up: <lab-keyboard> plays it (computer-keys.ts), or K starts/stops.
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent(message.down ? "keydown" : "keyup", {
          key: message.key,
          code: message.code,
          bubbles: true,
          cancelable: true,
        }),
      );
      break;
    case "input":
      for (const listener of inputListeners) {
        try {
          listener(message.event);
        } catch (error) {
          queueMicrotask(() => {
            throw error;
          });
        }
      }
      break;
    case "response": {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.ok) entry.resolve(message.result);
      else
        entry.reject(
          // A reason the tool can act on ("mic-blocked"), from apps that send one.
          Object.assign(
            new Error(message.error ?? "Request failed"),
            message.code ? { code: message.code } : {},
          ),
        );
      break;
    }
  }
}

// Ready once the parts of the SDK are here. If one never comes the page stays silent, as when the runtime itself doesn't
// load, and the app loads it once more (READY_AFTER_LOAD_MS in its controller.ts).
void prepareLab(partsWanted).then(
  (prepared) => {
    sdk = prepared;
    send({ type: "ready", sdkVersion: SDK_VERSION });
  },
  () => undefined,
);
