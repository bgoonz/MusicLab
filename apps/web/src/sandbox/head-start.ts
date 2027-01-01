import {
  LIMITS,
  jsonByteLength,
  type HostToSandbox,
} from "@practice-lab/protocol";
import { LocalProgressRepository } from "../services/tools/progress";

/**
 * A tool the page's own HTML started before the app loaded (apps/web/head-start.js), on a first visit. The app
 * works out the message it would start the tool with; when the tool got the same one, SandboxController takes
 * over the running frame, moving it without a reload, and reads what the tool said meanwhile. Otherwise the
 * frame goes and the tool starts as it always has.
 */
export interface HeadStart {
  frame: HTMLIFrameElement;
  /** What the tool was started with; null while its sandbox was still loading. */
  init: Record<string, unknown> | null;
  /** The app's end of the swipe channel (SandboxController), on a touch screen. */
  port: MessagePort | null;
  /** The newest data the tool saved. The page kept it on the device; the app checks it and saves it again. */
  saved: { data: unknown } | null;
  messages: { data: unknown; origin: string }[];
  loads: number;
  stop(): void;
}

declare global {
  interface Window {
    __headStart?: HeadStart;
    /** Set by prerender-snapshots.ts: hands it the message a tool is started with, for head-start.js. */
    __toolStart?: (init: HostToSandbox) => void;
  }
}

/** How long the frame may wait for its tool page before it goes (a page that opened something else). */
const TAKEN_BY_MS = 6_000;

let shelf: HTMLElement | null = null;

/**
 * Just before React draws, which empties the page: hold the frame above the page, where it is. The tool's page
 * then takes it (takeHeadStart).
 */
export function keepHeadStart() {
  const early = window.__headStart;
  if (!early) return;
  if (!early.frame.isConnected) return dropHeadStart();
  const box = early.frame.getBoundingClientRect();
  shelf = document.createElement("div");
  shelf.style.cssText = `position:absolute;z-index:1;top:${box.top + scrollY}px;left:${box.left + scrollX}px;width:${box.width}px;height:${box.height}px`;
  document.body.append(shelf);
  shelf.moveBefore(early.frame, null);
  window.setTimeout(dropHeadStart, TAKEN_BY_MS);
  // A link followed before the tool's page took it: it mustn't lie over the page that opens. The router changes the
  // address without an event of its own.
  const path = location.pathname;
  const watch = () => {
    if (!shelf) return;
    if (location.pathname !== path) dropHeadStart();
    else requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}

/**
 * Take the frame away. The tool may be in use: the page kept what it saved, and the save it sends as its page
 * closes is kept here, so the app starts the tool again from it. Nobody is signed in on a device that gets a
 * head start.
 */
function dropHeadStart() {
  const early = window.__headStart;
  window.__headStart = undefined;
  if (early) {
    early.stop();
    const id = (early.init?.tool as { manifest: { id: string } } | undefined)
      ?.manifest.id;
    const source = early.frame.contentWindow;
    if (id) {
      const last = (event: MessageEvent<unknown>) => {
        if (event.source === null || event.source !== source) return;
        if (event.origin !== "null") return;
        const data = savedIn(event.data);
        if (data) keep(id, data.params ?? null);
      };
      window.addEventListener("message", last);
      window.setTimeout(
        () => window.removeEventListener("message", last),
        1_000,
      );
    }
    early.frame.remove();
  }
  shelf?.remove();
  shelf = null;
}

/**
 * The save in a tool's message, or null for any other message. Read by hand: every visit loads this file, and the
 * messages' schema (SandboxToHostSchema) brings all of them, 4 KiB that only a tool's page needs.
 */
function savedIn(message: unknown): { params?: unknown } | null {
  if (!message || typeof message !== "object") return null;
  const said = message as Record<string, unknown>;
  return said.type === "request" &&
    Number.isInteger(said.id) &&
    said.method === "storage.save"
    ? said
    : null;
}

/** Where the app reads it as the tool starts again (services/tools/progress.ts). */
function keep(toolId: string, data: unknown) {
  if (jsonByteLength(data) > LIMITS.stateBytes) return;
  void new LocalProgressRepository().save(toolId, data).catch(() => {
    // Full or blocked storage: the tool's next save says so (controller.ts).
  });
}

/** The same message, whatever order its parts are in. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const [one, two] = [a, b] as Record<string, unknown>[];
  // A part left out and one that is undefined are the same once sent.
  const keys = new Set([...Object.keys(one!), ...Object.keys(two!)]);
  return [...keys].every((key) => same(one![key], two![key]));
}

/**
 * What may differ: the app sends the theme and the output again as they change, a phone may have been turned (the app
 * says so as it takes the tool, as when one is turned later: #watchPhone in controller.ts), and whether the note service is there
 * matters to no tool that gets a head start (canHeadStart in apps/web/prerender.ts).
 */
const MAY_DIFFER = {
  theme: undefined,
  output: undefined,
  phone: undefined,
  mediaParts: undefined,
  mediaModels: undefined,
  mediaNotesBy: undefined,
  mediaPiano: undefined,
};

/** Take over the frame started early, when it was started as `init` says; null to start the tool as usual. */
export function takeHeadStart(
  init: HostToSandbox,
  container: HTMLElement,
): HeadStart | null {
  const early = window.__headStart;
  if (!early) return null;
  if (
    early.loads > 1 ||
    !early.init ||
    !same({ ...early.init, ...MAY_DIFFER }, { ...init, ...MAY_DIFFER })
  ) {
    dropHeadStart();
    return null;
  }
  container.moveBefore(early.frame, null);
  early.stop();
  window.__headStart = undefined;
  shelf?.remove();
  shelf = null;
  return early;
}
