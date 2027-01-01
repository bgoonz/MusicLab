/**
 * Edits instead of whole files (step 4 of docs/plans/ai-and-money/ai-build-cost-and-speed.md; built 11 December, on
 * since run 3 that day: 8 of 8 changes applied as edits first time, 2.8 s instead of 44 s, 57% cheaper). A change or fix rewrites the whole tool today, 7,000 to
 * 12,000 tokens for a one-line change, and takes as long as a new build. With edits on, the model returns
 * only the parts that change, as "find this exact text, replace it with this" blocks, and the server
 * applies them strictly: every block must match the tool's text exactly once, in order. If any block
 * doesn't, or the edited tool fails any check a whole file gets, the model is asked once for the whole
 * file, as before. The model may also answer with the whole file when a change touches most of it.
 * No fuzzy matching and no separate "apply" model: a merge is exact or it isn't made.
 */

/** Turn edits on here (and for the bench with --edits). */
export const EDITS_ENABLED = true;

export interface EditBlock {
  search: string;
  replace: string;
}

const SEARCH = "<<<<<<< SEARCH";
const DIVIDER = "=======";
const REPLACE = ">>>>>>> REPLACE";

const NEARLY_A_MARKER = /^\s*(<{4,}|>{4,})\s*(SEARCH|REPLACE)\b/i;

/** How the model is told to answer with edits (a change, a fix, or a correction of its own file). */
export const EDIT_FORMAT = `Reply with at most two short sentences saying what you changed, then only the changes, as one or more blocks in exactly this form:

${SEARCH}
the exact lines of the current file to replace, copied character for character, with enough of the lines around them to be found exactly once
${DIVIDER}
the lines that replace them
${REPLACE}

Blocks are applied in order, each to the file as the blocks before it left it. To add something, put the lines next to where it goes in SEARCH and repeat them in the replacement with the addition. Keep every other part of the file exactly as it is, including the manifest id. If the change touches most of the file, return the whole file in one \`\`\`html block instead.`;

/** The edit blocks in a reply and the sentences before them, or null when it has none. */
export function parseEdits(
  reply: string,
): { blocks: EditBlock[]; summary: string; complete: boolean } | null {
  const lines = reply.split(/\r?\n/);
  const blocks: EditBlock[] = [];
  // The sentences before the first block (the summary the musician sees).
  const before: string[] = [];
  let started = false;
  let complete = true;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.trim() !== SEARCH) {
      // A block whose marker is written wrongly would be left out unseen: the whole file is asked for instead.
      if (NEARLY_A_MARKER.test(lines[i]!)) complete = false;
      if (!started) before.push(lines[i]!);
      continue;
    }
    started = true;
    const search: string[] = [];
    const replace: string[] = [];
    let part: string[] = search;
    let closed = false;
    for (i++; i < lines.length; i++) {
      const line = lines[i]!;
      if (part === search && line.trim() === DIVIDER) {
        part = replace;
        continue;
      }
      if (part === replace && line.trim() === REPLACE) {
        closed = true;
        break;
      }
      part.push(line);
    }
    if (!closed) complete = false;
    else
      blocks.push({ search: search.join("\n"), replace: replace.join("\n") });
  }
  if (!blocks.length && complete) return null;
  return {
    blocks,
    summary: before
      .join(" ")
      .replace(/```\w*/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 400),
    complete,
  };
}

/** Occurrences of `needle` in `text`, without overlaps. */
function count(text: string, needle: string): number {
  let n = 0;
  for (
    let at = text.indexOf(needle);
    at >= 0;
    at = text.indexOf(needle, at + needle.length)
  )
    n++;
  return n;
}

export type Applied =
  | { ok: true; text: string }
  | { ok: false; problem: string };

/**
 * The file with every block applied in order, each matching exactly once in the file as the blocks
 * before it left it; or what stopped it, phrased for the model.
 */
export function applyEdits(
  text: string,
  blocks: readonly EditBlock[],
): Applied {
  // The reply's lines are split on either line ending, so the file is read with plain ones too.
  let current = text.replace(/\r\n/g, "\n");
  for (const [index, block] of blocks.entries()) {
    const which = blocks.length > 1 ? `Edit ${index + 1}` : "The edit";
    if (!block.search.trim())
      return { ok: false, problem: `${which} has nothing in its SEARCH part.` };
    // A block sent twice by mistake: an addition repeats its SEARCH text, so it would match again
    // and add the same lines twice.
    const earlier = blocks
      .slice(0, index)
      .findIndex(
        (b) => b.search === block.search && b.replace === block.replace,
      );
    if (earlier >= 0)
      return {
        ok: false,
        problem: `${which} repeats Edit ${earlier + 1} word for word.`,
      };
    const found = count(current, block.search);
    if (found !== 1)
      return {
        ok: false,
        problem:
          found === 0
            ? `${which}'s SEARCH text isn't in the tool exactly as written.`
            : `${which}'s SEARCH text is in the tool ${found} times; it must match exactly once.`,
      };
    const at = current.indexOf(block.search);
    current =
      current.slice(0, at) +
      block.replace +
      current.slice(at + block.search.length);
  }
  return { ok: true, text: current };
}

/**
 * Lines that differ between two files (in one and not the other, counted with repeats): how much a
 * change moved, for the benchmark's "nothing outside the change moved".
 */
export function changedLines(before: string, after: string): number {
  const counts = new Map<string, number>();
  for (const line of before.split("\n"))
    counts.set(line, (counts.get(line) ?? 0) + 1);
  let added = 0;
  for (const line of after.split("\n")) {
    const left = counts.get(line) ?? 0;
    if (left > 0) counts.set(line, left - 1);
    else added++;
  }
  let removed = 0;
  for (const left of counts.values()) removed += left;
  return added + removed;
}
