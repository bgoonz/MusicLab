import type { InputEvent } from "@practice-lab/protocol";

/**
 * Phones: a tool's settings and its "How to use" live in one panel that slides in from the left, opened by
 * the app's Settings button above the tool (Bryan, 8 December 2026: "keep full functionality … even if that
 * means expanding and collapsing sections … a view that slides from the left for settings and how to use").
 * The tool itself then has the screen to itself: its display, its main button and its answers.
 *
 * What goes in: every `[data-lab-settings]` element, every `.lab-settings` grid and the `<details id="advanced">`
 * card, outermost first, unless it or a parent has `data-lab-inline`. The same nodes move (never copies), so a
 * tool's own code, ids and listeners keep working, and they move back when the screen gets wider than a phone.
 * On desktop nothing changes. Only when the app says it draws the button (init `panel: true`), and only while the app
 * says its window is phone-sized: a tool's frame can be narrow on a wide screen (beside a video), and there its
 * settings stay where they are.
 */
export interface PanelState {
  /** There is a panel to open (a phone-width screen, and settings or instructions to show). */
  available: boolean;
  /** The panel holds settings, not only "How to use". */
  settings: boolean;
  open: boolean;
}

export const PANEL_SELECTOR =
  "[data-lab-settings], .lab-settings, details#advanced";

interface Moved {
  node: HTMLElement;
  marker: Comment;
  /** A label the panel put around a bare control, so it keeps its name there. */
  wrapper?: HTMLElement;
  /** A <details> card's own open state, given back when it moves back. */
  wasOpen?: boolean;
}

export function installPanel(options: {
  help?: string;
  /** Whether the app's window is phone-sized as the tool starts (init); later changes come as panel input. */
  phone?: boolean;
  report: (state: PanelState) => void;
  onInput: (listener: (event: InputEvent) => void) => void;
}) {
  if (typeof document === "undefined") return;
  // Phone-sized window, as the app says (its own window, not this frame), from the start so nothing jumps.
  const phone = { matches: !!options.phone };
  const help = options.help?.trim() ?? "";
  const moved: Moved[] = [];
  let open = false;
  let lastReport = "";
  let made: ReturnType<typeof build> | null = null;
  const inerted: HTMLElement[] = [];
  /** What had the focus when the panel opened, which gets it back. */
  let opener: Element | null = null;

  function build() {
    const root = document.createElement("div");
    root.className = "lab-panel";
    root.hidden = true;
    root.innerHTML = `
      <div class="lab-panel-scrim"></div>
      <section class="lab-panel-sheet" role="dialog" aria-modal="true" aria-labelledby="lab-panel-title" tabindex="-1">
        <header class="lab-panel-head">
          <h2 id="lab-panel-title"></h2>
          <button type="button" class="lab-panel-done">Done</button>
        </header>
        <div class="lab-panel-body"></div>
        <section class="lab-panel-help" aria-labelledby="lab-panel-help-title">
          <h3 id="lab-panel-help-title">How to use</h3>
          <p></p>
        </section>
      </section>`;
    const sheet = root.querySelector<HTMLElement>(".lab-panel-sheet")!;
    const body = root.querySelector<HTMLElement>(".lab-panel-body")!;
    const helpBox = root.querySelector<HTMLElement>(".lab-panel-help")!;
    helpBox.querySelector("p")!.textContent = help;
    helpBox.hidden = !help;
    root
      .querySelector(".lab-panel-scrim")!
      .addEventListener("click", () => setOpen(false));
    root
      .querySelector(".lab-panel-done")!
      .addEventListener("click", () => setOpen(false));
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    });
    document.body.append(root);
    return {
      root,
      sheet,
      body,
      title: root.querySelector<HTMLElement>("#lab-panel-title")!,
    };
  }

  /** The outermost settings elements still in the tool (not already in the panel, not marked inline). */
  function candidates(): HTMLElement[] {
    const all = [
      ...document.querySelectorAll<HTMLElement>(PANEL_SELECTOR),
    ].filter(
      (el) => !el.closest("[data-lab-inline]") && !made?.root.contains(el),
    );
    return all.filter(
      (el) => !all.some((other) => other !== el && other.contains(el)),
    );
  }

  function moveIn() {
    const found = candidates();
    if (!found.length) return;
    made ??= build();
    for (const node of found) {
      const marker = document.createComment("lab-panel");
      node.before(marker);
      const entry: Moved = { node, marker };
      const bare =
        node.matches("select, input, textarea") && !node.closest("label");
      const name =
        node.getAttribute("aria-label") ||
        node.getAttribute("title") ||
        node.getAttribute("placeholder");
      if (bare && name) {
        const label = document.createElement("label");
        label.className = "lab-panel-field";
        const text = document.createElement("span");
        text.className = "lab-label";
        text.textContent = name;
        label.append(text, node);
        entry.wrapper = label;
        made.body.append(label);
      } else {
        made.body.append(node);
      }
      // A folded card is opened while the panel shows (setOpen) and folded again when it closes, so "closed"
      // still means out of sight.
      if (node instanceof HTMLDetailsElement) entry.wasOpen = node.open;
      moved.push(entry);
    }
  }

  function moveOut() {
    for (const { node, marker, wrapper, wasOpen } of moved
      .splice(0)
      .reverse()) {
      if (marker.isConnected) marker.replaceWith(node);
      else node.remove();
      wrapper?.remove();
      if (node instanceof HTMLDetailsElement && wasOpen !== undefined)
        node.open = wasOpen;
    }
  }

  function report() {
    const state: PanelState = {
      available: phone.matches && (moved.length > 0 || help.length > 0),
      settings: moved.length > 0,
      open,
    };
    const key = JSON.stringify(state);
    if (key === lastReport) return;
    lastReport = key;
    options.report(state);
  }

  function fit() {
    // The tool's frame is as tall as its page; let the page grow so a long panel needn't scroll inside a short tool.
    // Full page has a fixed frame, so there the panel scrolls itself.
    if (!made) return;
    const fullPage =
      document.documentElement.hasAttribute("data-lab-full-page");
    document.body.style.minHeight =
      open && !fullPage ? `${made.sheet.scrollHeight}px` : "";
  }

  function setOpen(next: boolean) {
    if (next && !phone.matches) next = false;
    if (next) {
      moveIn();
      made ??= build();
    }
    if (!made || next === open) {
      report();
      return;
    }
    open = next;
    const { root, sheet, title } = made;
    title.textContent = moved.length ? "Settings" : "How to use";
    for (const { node, wasOpen } of moved) {
      if (node instanceof HTMLDetailsElement) node.open = open || !!wasOpen;
    }
    if (open) {
      opener = document.activeElement;
      for (const child of document.body.children) {
        if (
          child === root ||
          !(child instanceof HTMLElement) ||
          child.inert ||
          child.classList.contains("lab-announcer")
        )
          continue;
        child.inert = true;
        inerted.push(child);
      }
      root.hidden = false;
      fit();
      requestAnimationFrame(() => {
        root.classList.add("lab-panel-open");
        sheet.focus({ preventScroll: true });
      });
    } else {
      for (const child of inerted.splice(0)) child.inert = false;
      root.classList.remove("lab-panel-open");
      root.hidden = true;
      fit();
      if (opener instanceof HTMLElement && opener !== document.body)
        opener.focus({ preventScroll: true });
      opener = null;
    }
    report();
  }

  function sync() {
    if (phone.matches) moveIn();
    else {
      setOpen(false);
      moveOut();
    }
    report();
  }

  options.onInput((event) => {
    if (event.kind !== "panel") return;
    if (event.phone !== phone.matches) {
      phone.matches = event.phone;
      sync();
    }
    setOpen(event.open);
  });
  // Settings a tool draws later go in as they appear (a merged tool's mode, opened after the tool starts),
  // so a phone never shows them on the screen until the panel is first opened. Entries the tool took out
  // (a mode it left) are forgotten, and so are those whose place in the tool is gone: a tool that draws
  // its settings again (innerHTML) has a new copy, so the old one leaves the panel rather than pile up.
  new MutationObserver(() => {
    if (!phone.matches) return;
    for (let i = moved.length - 1; i >= 0; i -= 1) {
      const { node, marker, wrapper } = moved[i]!;
      if (node.isConnected && marker.isConnected) continue;
      moved.splice(i, 1);
      // A node the tool put back in itself stays where the tool put it, and goes in again as a new entry.
      if (made?.body.contains(node)) node.remove();
      wrapper?.remove();
    }
    const before = moved.length;
    moveIn();
    for (const { node } of moved.slice(before))
      if (open && node instanceof HTMLDetailsElement) node.open = true;
    if (open) fit();
    report();
  }).observe(document.body, { childList: true, subtree: true });
  // After the tool's scripts have drawn their controls; again once everything has loaded, for slower ones.
  sync();
  if (document.readyState !== "complete")
    window.addEventListener("load", sync, { once: true });
  setTimeout(sync, 400);
}
