import {
  LIMITS,
  SandboxToHostSchema,
  jsonByteLength,
  type HostToSandbox,
  type Permission,
  type SandboxError,
  type Theme,
  type Tool,
} from "@practice-lab/protocol";
import type { ProgressRepository } from "../services/progress";

/**
 * - booting: iframe created, waiting for the tool to load
 * - running: tool loaded and answering pings
 * - unresponsive: stopped answering (infinite loop, frozen page) and was killed
 * - navigated: tried to leave the sandbox page and was killed
 * - unavailable: the sandbox never started (server down, misconfigured)
 * - stopped: disposed by the app
 */
export type SandboxStatus = "booting" | "running" | "unresponsive" | "navigated" | "unavailable" | "stopped";

export type SandboxEvent =
  | { kind: "status"; status: SandboxStatus; reason?: string }
  | { kind: "console"; level: "log" | "info" | "warn" | "error" | "debug"; message: string }
  | ({ kind: "error" } & Omit<SandboxError, "type">)
  | { kind: "host"; level: "info" | "warn"; message: string };

export interface SandboxOptions {
  container: HTMLElement;
  sandboxOrigin: string;
  tool: Tool;
  theme: Theme;
  progress: ProgressRepository;
  onEvent: (event: SandboxEvent) => void;
  /** How often to ping the tool and how long it may stay silent before it is killed. */
  watchdog?: { intervalMs: number; timeoutMs: number };
  /** How long the sandbox may take to boot. */
  bootTimeoutMs?: number;
}

const ALLOW: Record<Permission, string> = { microphone: "microphone", midi: "midi" };
const MAX_EVENTS = 1_000;
const MAX_REQUESTS_PER_SECOND = 10;

/**
 * Owns one sandboxed iframe running one tool. Everything that arrives from the iframe is
 * untrusted: it is validated, rate-limited and answered only through the narrow protocol.
 */
export class SandboxController {
  readonly #options: Required<Pick<SandboxOptions, "watchdog" | "bootTimeoutMs">> & SandboxOptions;
  readonly #iframe: HTMLIFrameElement;
  #status: SandboxStatus = "booting";
  #ready = false;
  #loads = 0;
  #pingId = 0;
  #lastPong = 0;
  #events = 0;
  #invalidMessages = 0;
  #requestWindow = { start: 0, count: 0 };
  #timers: number[] = [];

  constructor(options: SandboxOptions) {
    this.#options = { watchdog: { intervalMs: 1_000, timeoutMs: 4_000 }, bootTimeoutMs: 15_000, ...options };
    const { tool, sandboxOrigin, container } = this.#options;

    const iframe = document.createElement("iframe");
    // allow-scripts only: an opaque origin with no same-origin access, forms, popups, modals
    // or top-level navigation.
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("allow", ["autoplay", ...tool.manifest.permissions.map((p) => ALLOW[p])].join("; "));
    iframe.referrerPolicy = "no-referrer";
    iframe.title = tool.manifest.title;
    iframe.className = "tool-iframe";
    this.#iframe = iframe;

    window.addEventListener("message", this.#onMessage);
    // Listeners go on before src is set, so the first load event is always the sandbox page.
    iframe.addEventListener("load", this.#onLoad);
    iframe.src = new URL("/run.html", sandboxOrigin).href;
    container.appendChild(iframe);

    this.#timers.push(window.setTimeout(() => {
      if (!this.#ready && this.#status === "booting") {
        this.#halt("unavailable", `The sandbox at ${sandboxOrigin} did not start. Is it running (npm run dev)?`);
      }
    }, this.#options.bootTimeoutMs));
  }

  get status() {
    return this.#status;
  }

  setTheme(theme: Theme) {
    this.#options.theme = theme;
    if (this.#ready) this.#post({ type: "theme", theme });
  }

  /** Stop the tool. Initiated by the app, so it emits no status event. */
  dispose() {
    this.#teardown();
    if (this.#status === "booting" || this.#status === "running") this.#status = "stopped";
  }

  // ---------- internals ----------

  #setStatus(status: SandboxStatus, reason?: string) {
    if (this.#status === status) return;
    this.#status = status;
    this.#options.onEvent({ kind: "status", status, reason });
  }

  #teardown() {
    window.removeEventListener("message", this.#onMessage);
    this.#iframe.removeEventListener("load", this.#onLoad);
    for (const timer of this.#timers) {
      window.clearTimeout(timer);
      window.clearInterval(timer);
    }
    this.#timers = [];
    // Removing the iframe destroys its browsing context, including a frozen or navigated page.
    this.#iframe.remove();
  }

  #halt(status: SandboxStatus, reason?: string) {
    this.#teardown();
    this.#setStatus(status, reason);
  }

  #post(message: HostToSandbox) {
    // An opaque-origin frame can only be addressed with "*". We halt the frame as soon as it
    // navigates, so messages never go to a page other than the sandbox.
    this.#iframe.contentWindow?.postMessage(message, "*");
  }

  #emit(event: SandboxEvent) {
    this.#events += 1;
    if (this.#events < MAX_EVENTS) this.#options.onEvent(event);
    else if (this.#events === MAX_EVENTS) this.#options.onEvent({ kind: "host", level: "warn", message: `Stopped showing tool output after ${MAX_EVENTS} messages.` });
  }

  #onLoad = () => {
    this.#loads += 1;
    if (this.#loads > 1) this.#halt("navigated", "The tool tried to navigate away from the sandbox and was stopped.");
  };

  #startWatchdog() {
    const { intervalMs, timeoutMs } = this.#options.watchdog;
    this.#lastPong = performance.now();
    this.#timers.push(window.setInterval(() => {
      if (performance.now() - this.#lastPong > timeoutMs) {
        this.#halt("unresponsive", `The tool stopped responding for over ${Math.round(timeoutMs / 1000)} seconds and was stopped.`);
        return;
      }
      this.#post({ type: "ping", id: ++this.#pingId });
    }, intervalMs));
  }

  #allowRequest() {
    const now = performance.now();
    if (now - this.#requestWindow.start > 1_000) this.#requestWindow = { start: now, count: 0 };
    this.#requestWindow.count += 1;
    return this.#requestWindow.count <= MAX_REQUESTS_PER_SECOND;
  }

  #onMessage = (event: MessageEvent<unknown>) => {
    if (event.source !== this.#iframe.contentWindow || this.#status === "stopped") return;
    if (event.origin !== "null") {
      this.#halt("unavailable", `The sandbox is not isolated (origin ${event.origin}). Check the iframe sandbox attribute.`);
      return;
    }

    const parsed = SandboxToHostSchema.safeParse(event.data);
    if (!parsed.success) {
      this.#invalidMessages += 1;
      if (this.#invalidMessages === 1) this.#emit({ kind: "host", level: "warn", message: "Ignored a malformed message from the tool." });
      return;
    }
    const message = parsed.data;

    switch (message.type) {
      case "ready":
        if (this.#ready) return;
        this.#ready = true;
        this.#post({ type: "init", tool: this.#options.tool, theme: this.#options.theme });
        this.#startWatchdog();
        break;
      case "loaded":
        if (this.#status === "booting") this.#setStatus("running");
        break;
      case "pong":
        this.#lastPong = performance.now();
        break;
      case "console":
        this.#emit({ kind: "console", level: message.level, message: message.message });
        break;
      case "error": {
        const { type: _type, ...rest } = message;
        this.#emit({ kind: "error", ...rest });
        break;
      }
      case "request":
        void this.#handleRequest(message.id, message.method, message.params);
        break;
    }
  };

  async #handleRequest(id: number, method: "storage.load" | "storage.save", params: unknown) {
    const respond = (ok: boolean, result?: unknown, error?: string) => {
      if (this.#ready && this.#status !== "stopped") this.#post({ type: "response", id, ok, result, error });
    };
    if (!this.#allowRequest()) {
      respond(false, undefined, "Too many requests; save less often.");
      return;
    }
    const toolId = this.#options.tool.manifest.id;
    try {
      if (method === "storage.load") {
        respond(true, await this.#options.progress.load(toolId));
      } else {
        if (jsonByteLength(params) > LIMITS.stateBytes) {
          respond(false, undefined, `Saved data must be at most ${LIMITS.stateBytes} bytes.`);
          return;
        }
        await this.#options.progress.save(toolId, params ?? null);
        respond(true);
      }
    } catch (error) {
      respond(false, undefined, error instanceof Error ? error.message : "Storage failed.");
    }
  }
}
