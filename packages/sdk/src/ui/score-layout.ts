/** Pure helpers for <lab-score>'s display options (no DOM), so they can be tested in Node. */

export type ScoreHide = "current" | "played" | null;

/** Read the hide attribute: "current", "played", or nothing. */
export function parseHide(value: string | null): ScoreHide {
  return value === "current" || value === "played" ? value : null;
}

/**
 * Whether a measure is hidden while `playing` is the measure being played (-1 when stopped):
 * "current" hides that measure, so the reader has to look ahead; "played" hides it and every
 * measure before it, so only what's still to come stays on the page.
 */
export function measureHidden(hide: ScoreHide, measure: number, playing: number) {
  if (!hide || playing < 0) return false;
  return hide === "current" ? measure === playing : measure <= playing;
}

/** Fields that can sit inside a line of music as [K:G] and still mean the same. */
const INLINE_FIELDS = new Set(["K", "L", "M", "P", "Q", "R", "N"]);

/**
 * The same tune with every line of music joined into one, for layout="line": field lines in the
 * body become inline fields, lyrics lines are joined into one `w:` line, comments go. Returns null
 * when the tune can't be joined safely (several voices), so the score keeps its own lines.
 */
export function oneLine(abc: string): string | null {
  const lines = abc.replace(/\r\n?/g, "\n").split("\n");
  const keyLine = lines.findIndex((line) => /^K:/.test(line));
  if (keyLine < 0) return abc;
  const header = lines.slice(0, keyLine + 1);
  const music: string[] = [];
  const words: string[] = [];
  for (const raw of lines.slice(keyLine + 1)) {
    const line = raw.trim();
    if (!line || line.startsWith("%")) continue;
    const field = /^([A-Za-z+]):(.*)$/.exec(line);
    if (field) {
      const [, name, value] = field as unknown as [string, string, string];
      if (name === "V") return null;
      if (name === "w") words.push(value.trim());
      else if (INLINE_FIELDS.has(name)) music.push(`[${name}:${value.trim()}]`);
      continue;
    }
    // A comment after the music, and the backslash that continues a line.
    music.push(line.replace(/(^|[^\\])%.*$/, "$1").replace(/\\\s*$/, "").trim());
  }
  const body = music.filter(Boolean).join(" ");
  return [...header, body, ...(words.length ? [`w:${words.join(" ")}`] : [])].join("\n");
}

/**
 * Roughly how wide (in abcjs units, before scaling) one line of this music needs so notes aren't
 * squeezed: a share per note or rest and a little per bar line.
 */
export function lineWidth(abc: string) {
  const keyLine = abc.search(/^K:.*$/m);
  const body = (keyLine < 0 ? abc : abc.slice(keyLine).replace(/^K:.*$/m, ""))
    .replace(/^[A-Za-z+]:.*$/gm, "") // field lines (lyrics too)
    .replace(/"[^"]*"/g, "") // chord symbols and annotations
    .replace(/![^!]*!|\+[^+\s]*\+/g, "") // decorations
    .replace(/\[[A-Za-z]:[^\]]*\]/g, ""); // inline fields
  const notes = body.match(/[_^=]*[A-Ga-gzxZ][,']*/g)?.length ?? 0;
  const bars = body.match(/\|/g)?.length ?? 0;
  return 60 + notes * 32 + bars * 14;
}
