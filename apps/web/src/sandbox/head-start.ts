import type { HostToSandbox } from "@practice-lab/protocol";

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
}

function dropHeadStart() {
  window.__headStart?.stop();
  window.__headStart = undefined;
  shelf?.remove();
  shelf = null;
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
 * What may differ: the app sends the theme and the output again as they change, and whether the note service is there
 * matters to no tool that gets a head start (canHeadStart in apps/web/prerender.ts).
 */
const MAY_DIFFER = {
  theme: undefined,
  output: undefined,
  mediaParts: undefined,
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
