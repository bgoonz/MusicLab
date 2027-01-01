import {
  HELP_MAX_PAGE,
  optionLabel,
  type SettingField,
} from "@practice-lab/protocol";
import type { ToolHelpInfo } from "./context";

/**
 * The page reader for page help (docs/plans/product/page-help-chat.md, part B): a short text outline of what
 * is on the page right now — headings, buttons, links, fields, messages — so the help can name the
 * controls the musician sees. Read when a question is sent, never before.
 *
 * A control or an area whose aria-label names something private has data-help-name, which is read in its place.
 *
 * Never read: text typed in fields and their dates and times (only whether a field is empty and how long its
 * text is; a number, a slider or a menu's choice is read),
 * password fields, anything inside [data-help-private], the help panel and page tip themselves,
 * and hidden elements. Keys, email addresses and long numbers are masked in whatever is left.
 */

export interface PageOutline {
  text: string;
  /** Interactive elements by the number shown before them, for "Show me". */
  refs: Map<number, Element>;
}

export interface OutlineHeader {
  path: string;
  title: string;
  signedIn: boolean;
  aiOff: boolean;
}

/** Areas whose contents are never sent: keys, billing, lesson notes and transcripts, names, admin data. */
export const PRIVATE = "[data-help-private]";
/** Areas that aren't private but aren't part of the page either: the help panel and the tip. */
const OWN = "[data-help-panel], [data-testid='page-tip']";
/** Elements whose own text is never read, nor anything inside them. */
const SKIP = `script, style, noscript, template, svg, ${PRIVATE}, ${OWN}`;
const CONTROL =
  "button, a[href], summary, input, select, textarea, [role='button'], [role='link'], [role='tab'], [role='switch'], [role='checkbox'], [role='menuitem'], [role='option']";
const MESSAGE = "[role='alert'], [role='status'], .banner";
const HEADING = /^H[1-6]$/;
const MAX_LINE = 300;

/** Masks things that must never leave the page: keys, email addresses and long numbers. */
export function redact(text: string): string {
  return text
    .replace(/\bsk-[A-Za-z0-9_-]{6,}/g, "[key]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/\b\d(?:[ -]?\d){11,18}\b/g, "[number]");
}

/** One line of outline: spaces collapsed, masked, and cut to a sensible length. */
export function line(text: string): string {
  const flat = redact(text.replace(/\s+/g, " ").trim());
  return flat.length > MAX_LINE ? `${flat.slice(0, MAX_LINE - 1)}…` : flat;
}

/** Joins lines up to the limit, saying when it had to stop. */
export function capLines(lines: string[], limit = HELP_MAX_PAGE - 200): string {
  const out: string[] = [];
  let size = 0;
  for (const l of lines) {
    if (size + l.length + 1 > limit) {
      out.push("…(the rest of the page is left out)");
      break;
    }
    out.push(l);
    size += l.length + 1;
  }
  return out.join("\n");
}

/** A tool's part of the outline: what the app knows about it, since its frame can't be read. */
export function describeTool(tool: ToolHelpInfo): string[] {
  const { manifest } = tool;
  const lines = [
    `Tool running on this page: "${line(manifest.title)}" (${manifest.category}). ${line(manifest.description)}`,
  ];
  if (manifest.instructions)
    lines.push(`How to use it (from the tool): ${line(manifest.instructions)}`);
  if (manifest.permissions.length)
    lines.push(`It uses: ${manifest.permissions.join(", ")}.`);
  if (manifest.settings?.length) {
    lines.push(
      "Its settings (shown in the tool's own panel), as they were when it opened; what they are now isn't known:",
    );
    for (const field of manifest.settings)
      lines.push(`- ${describeSetting(field, tool.presets?.[field.key])}`);
  }
  if (tool.listening.length)
    lines.push(`Listening now: ${tool.listening.join(", ")}.`);
  if (tool.failure) lines.push(`The tool was stopped: ${line(tool.failure)}`);
  if (tool.errors.length)
    lines.push(
      `Recent errors in the tool: ${tool.errors.map(line).join(" | ")}`,
    );
  return lines;
}

function describeSetting(field: SettingField, preset: unknown): string {
  const value = preset ?? field.default;
  const options =
    field.type === "select"
      ? ` (options: ${field.options.slice(0, 12).map(optionLabel).join(", ")})`
      : "";
  const unit = field.type === "number" && field.unit ? ` ${field.unit}` : "";
  return `${line(field.label)}: starts at ${String(value)}${unit}${preset !== undefined ? " (set when it was opened)" : ""}${options}`;
}

/** Reads the page into an outline. */
export function readPage(
  doc: Document,
  header: OutlineHeader,
  tools: ToolHelpInfo[],
): PageOutline {
  const refs = new Map<number, Element>();
  const lines: string[] = [
    `Page title: ${line(header.title)}`,
    `Signed in: ${header.signedIn ? "yes" : "no"} · AI features: ${header.aiOff ? "off (No AI)" : "on"}`,
  ];
  const current = doc.querySelector("nav [aria-current='page']");
  if (current && !current.closest(PRIVATE))
    lines.push(`Sidebar: "${line(current.textContent ?? "")}" is selected.`);

  const walker = new Outline(lines, refs);
  // Open dialogs and menus first: that's usually where someone is stuck.
  // A dialog inside a private area (or inside the help panel) stays out, like the rest of that area.
  const dialogs = [
    ...doc.querySelectorAll(
      "dialog[open], [role='dialog'], [role='alertdialog'], [role='menu']",
    ),
  ].filter(
    (dialog) => visible(dialog) && !dialog.closest(`${PRIVATE}, ${OWN}`),
  );
  for (const dialog of dialogs) {
    lines.push(
      "",
      `Open ${dialog.getAttribute("role") === "menu" ? "menu" : "dialog"}: ${line(name(dialog))}`,
    );
    walker.walk(dialog);
    walker.flush();
  }
  const main = doc.querySelector("main") ?? doc.body;
  lines.push("", "Page content:");
  walker.walk(main, new Set(dialogs));
  walker.flush();
  for (const tool of tools) lines.push("", ...describeTool(tool));
  return { text: capLines(lines), refs };
}

class Outline {
  private buffer = "";
  private next = 1;
  constructor(
    private readonly lines: string[],
    private readonly refs: Map<number, Element>,
  ) {}

  walk(node: Node, skip: Set<Element> = new Set()) {
    if (node.nodeType === Node.TEXT_NODE) {
      this.buffer += node.textContent ?? "";
      return;
    }
    if (
      !(node instanceof Element) ||
      skip.has(node) ||
      node.matches(SKIP) ||
      !visible(node)
    )
      return;
    if (HEADING.test(node.tagName)) {
      this.flush();
      const text = line(textWithoutPrivate(node));
      if (text) this.push(`${"#".repeat(Number(node.tagName[1]))} ${text}`);
      return;
    }
    if (node.matches(CONTROL)) {
      this.flush();
      const described = this.control(node);
      if (described) this.push(described);
      return;
    }
    if (node.tagName === "IFRAME") {
      this.flush();
      this.push(
        `[the tool's own screen: ${line(node.getAttribute("title") ?? "a practice tool")}; described at the end]`,
      );
      return;
    }
    if (node.matches(MESSAGE)) {
      this.flush();
      const text = line(textWithoutPrivate(node));
      if (text) this.push(`! ${text}`);
      return;
    }
    const block = isBlock(node);
    if (block) this.flush();
    for (const child of node.childNodes) this.walk(child, skip);
    if (block) this.flush();
  }

  flush() {
    const text = line(this.buffer);
    this.buffer = "";
    if (text) this.push(text);
  }

  private push(text: string) {
    if (this.lines.at(-1) !== text) this.lines.push(text);
  }

  private ref(element: Element) {
    const n = this.next++;
    this.refs.set(n, element);
    return `[${n}]`;
  }

  private control(element: Element): string | null {
    const label = line(name(element));
    const disabled =
      (element as HTMLButtonElement).disabled ||
      element.getAttribute("aria-disabled") === "true"
        ? " (disabled)"
        : "";
    if (element instanceof HTMLInputElement) {
      if (element.type === "hidden") return null;
      if (element.type === "password")
        return `${this.ref(element)} password field "${label}" (not read)`;
      if (element.type === "checkbox" || element.type === "radio")
        return `${this.ref(element)} ${element.type} "${label}": ${element.checked ? "on" : "off"}${disabled}`;
      // A setting of the page (a tempo, a volume). A date or a time is the musician's own, like typed text.
      if (["date", "time"].includes(element.type))
        return `${this.ref(element)} ${element.type} "${label}": ${element.value ? "filled in" : "empty"}${disabled}`;
      if (["number", "range", "color"].includes(element.type))
        return `${this.ref(element)} ${element.type} "${label}": ${element.value || "empty"}${disabled}`;
      if (["button", "submit", "reset"].includes(element.type))
        return `${this.ref(element)} button "${line(element.value || label)}"${disabled}`;
      return `${this.ref(element)} ${element.type === "search" ? "search box" : "text field"} "${label}": ${typed(element.value)}${disabled}`;
    }
    if (element instanceof HTMLTextAreaElement)
      return `${this.ref(element)} text box "${label}": ${typed(element.value)}${disabled}`;
    if (element instanceof HTMLSelectElement) {
      const chosen = element.selectedOptions[0]?.textContent ?? "";
      const options = [...element.options]
        .slice(0, 12)
        .map((o) => line(o.textContent ?? ""))
        .join(", ");
      return `${this.ref(element)} menu "${label}": ${line(chosen) || "nothing chosen"} (options: ${options}${element.options.length > 12 ? ", …" : ""})${disabled}`;
    }
    const role = element.getAttribute("role");
    const pressed =
      element.getAttribute("aria-pressed") === "true" ||
      element.getAttribute("aria-selected") === "true" ||
      element.getAttribute("aria-current")
        ? " (selected)"
        : "";
    const checked =
      role === "switch" || role === "checkbox"
        ? `: ${element.getAttribute("aria-checked") === "true" ? "on" : "off"}`
        : "";
    const expanded =
      element.getAttribute("aria-expanded") === "true" ? " (open)" : "";
    if (element instanceof HTMLAnchorElement) {
      const target = sitePath(element);
      return `${this.ref(element)} link "${label}"${target ? ` → ${target}` : " (to another site)"}${pressed}`;
    }
    const kind =
      role === "tab"
        ? "tab"
        : role === "switch" || role === "checkbox"
          ? "switch"
          : role === "menuitem" || role === "option"
            ? "menu item"
            : "button";
    return label
      ? `${this.ref(element)} ${kind} "${label}"${checked}${pressed}${expanded}${disabled}`
      : null;
  }
}

/** What a field holds, without reading it. */
function typed(value: string): string {
  return value.length
    ? `${value.length.toLocaleString("en-US")} characters typed`
    : "empty";
}

/** A link's path on this site, or null for links elsewhere (whose addresses are never passed on). */
function sitePath(link: HTMLAnchorElement): string | null {
  try {
    const url = new URL(link.href, link.ownerDocument.baseURI);
    if (url.origin !== link.ownerDocument.location.origin) return null;
    return `${url.pathname}${url.hash}`;
  } catch {
    return null;
  }
}

/** The accessible name, roughly: aria-label, aria-labelledby, a <label>, the text, then the placeholder or title. */
function name(element: Element): string {
  const given = element.getAttribute("data-help-name");
  if (given) return given;
  const aria = element.getAttribute("aria-label");
  // A control's repeats the words inside, so with private ones among them it isn't read either. A menu's or a
  // dialog's is its own title.
  if (aria && !(element.matches(CONTROL) && element.querySelector(PRIVATE)))
    return aria;
  const labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    // A label kept in a private area (a lesson's title, say) isn't read through the control it names.
    const text = labelledBy
      .split(/\s+/)
      .map((id) => element.ownerDocument.getElementById(id))
      .filter((label) => label && !label.closest(PRIVATE))
      .map((label) => textWithoutPrivate(label!))
      .join(" ")
      .trim();
    if (text) return text;
  }
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  ) {
    const labelElement = element.labels?.[0];
    // A <label> wrapping its field would otherwise bring the field's text with it (React keeps a
    // textarea's starting value as its text), so the fields inside a label are left out of its name.
    const label =
      labelElement && !labelElement.closest(PRIVATE)
        ? textWithoutPrivate(labelElement, FIELDS).trim()
        : "";
    if (label) return label;
    return (
      element.getAttribute("placeholder") ??
      element.getAttribute("title") ??
      element.name ??
      ""
    );
  }
  const text = textWithoutPrivate(element).trim();
  return text || element.getAttribute("title") || "";
}

const FIELDS = "textarea, select, input";

function textWithoutPrivate(element: Element, alsoLeaveOut = ""): string {
  const leaveOut = alsoLeaveOut ? `${PRIVATE}, ${alsoLeaveOut}` : PRIVATE;
  if (!element.querySelector(leaveOut)) return element.textContent ?? "";
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll(leaveOut).forEach((e) => e.remove());
  return copy.textContent ?? "";
}

function visible(element: Element): boolean {
  if (
    (element as HTMLElement).hidden ||
    element.getAttribute("aria-hidden") === "true"
  )
    return false;
  const check = (
    element as HTMLElement & { checkVisibility?: (o?: object) => boolean }
  ).checkVisibility;
  if (check)
    return check.call(element, {
      visibilityProperty: true,
      contentVisibilityAuto: true,
    });
  return element.getClientRects().length > 0;
}

function isBlock(element: Element): boolean {
  const view = element.ownerDocument.defaultView;
  const display = view ? view.getComputedStyle(element).display : "block";
  return !display.startsWith("inline") && display !== "contents";
}
