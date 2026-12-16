import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * In a `.lab-settings` grid a field is named by a `<span class="lab-label">` before its control
 * (templates/README.md), so every field's name looks the same: small capitals above the control. A bare
 * word there is drawn in body type, unlike the fields beside it (Keyboard Shapes' and Fretboard Shapes'
 * Advanced, until template polish on 15 December 2026). A checkbox or radio keeps its words after the box.
 */

/** Templates still naming fields with bare words, and how many. Each number only goes down; delete the line once it's 0. */
const STILL_BARE: Record<string, number> = {
  // Its Advanced settings. The bug hunt of 15 December has this file on its branch: fix them once that's merged.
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

/** Labels that sit directly in a `.lab-settings` grid, hold a select or a text field, and start with bare text. */
function bareLabels(html: string): string[] {
  const markup = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "");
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
