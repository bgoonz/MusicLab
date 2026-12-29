import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "../packages/protocol/src/index";
import { cutScript } from "./cut-script";

/**
 * In a `.lab-settings` grid a field is named by a `<span class="lab-label">` before its control
 * (templates/README.md), so every field's name looks the same: small capitals above the control. A bare
 * word there is drawn in body type, unlike the fields beside it (Keyboard Shapes' and Fretboard Shapes'
 * Advanced, until template polish on 15 December 2026). A checkbox or radio keeps its words after the box.
 */

/** Templates still naming fields with bare words, and how many. Each number only goes down; delete the line once it's 0. */
const STILL_BARE: Record<string, number> = {
  // Remove this exception when Loop a Passage's Advanced settings use .lab-label.
  "video-loop-practice.html": 10,
};

const VOID = new Set([
  "input",
  "br",
  "img",
  "hr",
  "meta",
  "link",
  "source",
  "wbr",
]);

/** Drop `<script>` and `<style>` blocks, including `</script >` and uppercase tags. */
function withoutScriptsAndStyles(html: string): string {
  let out = html;
  for (const name of ["script", "style"]) {
    const lower = out.toLowerCase();
    const open = `<${name}`;
    const close = `</${name}`;
    let next = "";
    let i = 0;
    while (i < out.length) {
      const start = lower.indexOf(open, i);
      if (start < 0) {
        next += out.slice(i);
        break;
      }
      const boundary = lower[start + open.length];
      if (boundary && /[a-z0-9]/.test(boundary)) {
        next += out.slice(i, start + open.length);
        i = start + open.length;
        continue;
      }
      const gt = lower.indexOf(">", start);
      const endTag = gt < 0 ? -1 : lower.indexOf(close, gt + 1);
      const endGt = endTag < 0 ? -1 : lower.indexOf(">", endTag + close.length);
      if (gt < 0 || endTag < 0 || endGt < 0) {
        next += out.slice(i);
        break;
      }
      next += out.slice(i, start);
      i = endGt + 1;
    }
    out = next;
  }
  return out;
}

/** Labels that sit directly in a `.lab-settings` grid, hold a select or a text field, and start with bare text. */
function bareLabels(html: string): string[] {
  const markup = withoutScriptsAndStyles(html);
  const open: { tag: string; settings: boolean }[] = [];
  const found: string[] = [];
  let label: { first: string | null; field: boolean; text: string } | null =
    null;
  for (const [, close, name, attrs = "", text] of markup.matchAll(
    /<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g,
  )) {
    if (text !== undefined) {
      if (label && text.trim()) {
        label.first ??= "text";
        // The words before the control, not its options'.
        if (label.first === "text" && !label.field) label.text += text;
      }
      continue;
    }
    const tag = name!.toLowerCase();
    if (close) {
      while (open.length && open.pop()!.tag !== tag);
      if (tag === "label" && label) {
        if (label.field && label.first === "text")
          found.push(label.text.replace(/\s+/g, " ").trim());
        label = null;
      }
      continue;
    }
    const classes = /\bclass="([^"]*)"/.exec(attrs)?.[1]?.split(/\s+/) ?? [];
    if (tag === "label" && open.at(-1)?.settings)
      label = { first: null, field: false, text: "" };
    else if (label) {
      const type = /\btype="([^"]*)"/.exec(attrs)?.[1] ?? "text";
      if (tag === "span" && classes.includes("lab-label"))
        label.first ??= "name";
      else if (tag === "input" && (type === "checkbox" || type === "radio"))
        label.first ??= "box";
      else if (tag === "select" || tag === "textarea" || tag === "input")
        label.field = true;
    }
    if (!VOID.has(tag) && !attrs.trimEnd().endsWith("/"))
      open.push({ tag, settings: classes.includes("lab-settings") });
  }
  return found;
}

describe("settings grids name each field with .lab-label", () => {
  it("finds a bare name, and not a checkbox's words or a named field", () => {
    expect(
      bareLabels(`<div class="lab-settings">
        <label>Key labels <select id="a"></select></label>
        <label><span class="lab-label">Clef</span><select id="b"></select></label>
        <label><input type="checkbox" id="c" /> Name the root too</label>
      </div>
      <div class="bar-row"><label>Riff <select id="d"></select></label></div>`),
    ).toEqual(["Key labels"]);
  });

  const dir = import.meta.dirname;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".html")))
    it(file, () => {
      const bare = bareLabels(readFileSync(join(dir, file), "utf8"));
      expect(bare.length, bare.join(", ")).toBeLessThanOrEqual(
        STILL_BARE[file] ?? 0,
      );
    });
});

/**
 * A merged tool gives each mode only the settings listed in its script (SETTING_DEFAULTS, settingsFor), so a
 * manifest setting missing there does nothing: Silent bars at random and the tuner's flats until 25 December
 * 2026.
 */
describe("a merged tool's modes get every setting of its manifest", () => {
  const dir = import.meta.dirname;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".html"))) {
    const source = readFileSync(join(dir, file), "utf8");
    if (!source.includes("function settingsFor(name) {")) continue;
    it(file, () => {
      const defaults = new Function(
        `${cutScript(file, "const SETTING_DEFAULTS =")} return SETTING_DEFAULTS;`,
      )() as Record<string, unknown>;
      const settings = parseToolFile(source).manifest.settings!;
      expect(defaults).toEqual(
        Object.fromEntries(settings.map((s) => [s.key, s.default])),
      );
      const given = cutScript(file, "function settingsFor(name) {");
      // The setting that picks the mode is read by the tool around them.
      const picker = Object.keys(defaults)[0]!;
      for (const { key } of settings)
        if (key !== picker)
          expect(given).toMatch(new RegExp(`\\bv\\.${key}\\b`));
    });
  }
});
