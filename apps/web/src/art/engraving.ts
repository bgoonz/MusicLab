import type { Drawing } from "./Art";

/**
 * A tool's own engraving, as the Worker keeps it (apps/worker/src/pictures/engraving.ts):
 * "engraving1;<width> <height>;<i|g|p><path data>;…", where i is ink, g marigold and p paper. A published tool's
 * comes from a stranger, so nothing but path commands and numbers is ever put on the page.
 */
const FILLS: Record<string, string> = {
  i: "var(--art-ink)",
  g: "var(--art-gold)",
  p: "var(--art-cut)",
};

/** The drawing, or null when it isn't one we can show. */
export function readEngraving(text: unknown): Drawing | null {
  if (typeof text !== "string" || !text.startsWith("engraving1;")) return null;
  const [, box, ...parts] = text.split(";");
  const size = /^(\d{1,3}) (\d{1,3})$/.exec(box ?? "");
  if (!size || !Number(size[1]) || !Number(size[2]) || !parts.length)
    return null;
  if (!parts.every((part) => /^[igp]M[MLCZ\d .-]*$/.test(part))) return null;
  return {
    svg: parts
      .map((part) => `<path fill="${FILLS[part[0]!]}" d="${part.slice(1)}"/>`)
      .join(""),
    width: Number(size[1]),
    height: Number(size[2]),
  };
}
