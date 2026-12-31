import type { InputEvent, RequestMethod } from "@practice-lab/protocol";
import { tell } from "./listeners";

/**
 * `lab.view`: ask the app to show the tool full page. The tool's frame then covers the window (on an
 * iPhone too, where pages can't use the browser's own full screen), and the app keeps its own Exit
 * button on top. Entering needs a press in the tool; the app may say no. Leaving always works.
 */
export interface View {
  /** True while the app shows this tool full page. */
  readonly fullPage: boolean;
  /** Ask for full page (true) or to go back (false). Resolves with whether the tool is now full page. */
  setFullPage(on: boolean): Promise<boolean>;
  /** Called whenever full page starts or ends, including when the musician leaves with the app's Exit button. */
  onChange(listener: (fullPage: boolean) => void): () => void;
}

export function createView(
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
  onInput: (listener: (event: InputEvent) => void) => void,
): View {
  let fullPage = false;
  const listeners = new Set<(fullPage: boolean) => void>();
  const set = (on: boolean) => {
    if (on === fullPage) return;
    fullPage = on;
    if (typeof document !== "undefined")
      document.documentElement.toggleAttribute("data-lab-full-page", on);
    tell(listeners, on);
  };
  onInput((event) => {
    if (event.kind === "view") set(event.fullPage);
  });
  // Escape inside the tool leaves full page too (the app's own Escape can't see keys pressed in here), unless it
  // was used already (a rename, a typed tempo, Stop) or closes a dialog. On `window`, and set up after the
  // shortcuts (lab.ts), so that everything else has had the key by then.
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", (event) => {
      if (
        fullPage &&
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector("dialog[open]")
      )
        void request("view", { fullPage: false }).finally(() => set(false));
    });
  }
  return {
    get fullPage() {
      return fullPage;
    },
    async setFullPage(on) {
      const result = await request("view", { fullPage: on });
      set(result === true);
      return fullPage;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
