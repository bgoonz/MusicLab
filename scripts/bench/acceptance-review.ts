// The musician's review of acceptance results: what the probes can't judge (musical correctness),
// checked against each case's reviewer list and answer key in tests/acceptance/corpus.json.
//
// A review is blind: the packet gives each tool a code, in a shuffled order, with the case's prompt and
// checklist but never the model, arm or step that built it (Investigation 03). The key that maps codes
// back stays with whoever runs the comparison. Answers come back per code; two reviewers who disagree
// on a tool leave it unjudged until someone adjudicates.
//
// Only people answer today. `reviewerPrompt` is what a model reviewer would be sent; nothing here
// calls one (a paid reviewer needs Bryan's approval and a cap, like a paid build).
import { createHash } from "node:crypto";

export interface ReviewCase {
  id: string;
  prompt: string;
  context?: string;
  image?: string;
  reviewer: string[];
}

export interface PacketItem {
  /** A code that names the tool without saying what built it. */
  code: string;
  case: string;
  prompt: string;
  /** The case's reviewer list: each line is one yes/no judgment, with its answer key. */
  checklist: string[];
}

export interface Packet {
  seed: string;
  items: PacketItem[];
}

/** Code → the graded tool's label (`run--case--setup` for a benchmark). Kept apart from the packet. */
export type PacketKey = Record<string, string>;

export interface ReviewAnswer {
  code: string;
  reviewer: string;
  /** One per checklist line: true (right), false (wrong) or null (couldn't tell). */
  items: (boolean | null)[];
  note?: string;
}

export interface Reviewed {
  tool: string;
  case: string;
  /** Musically correct by the checklist: true, false, or null (unreviewed, unsure or disputed). */
  musical: boolean | null;
  reviewers: number;
  disputed: boolean;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * A blind packet for the tools graded (one entry per tool, whatever browsers graded it). The order and
 * codes come from `seed`: a new seed per review round rotates the order, as the investigation asks.
 */
export function buildPacket(
  tools: { tool: string; case: string }[],
  cases: ReviewCase[],
  seed: string,
): { packet: Packet; key: PacketKey } {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const unique = [...new Map(tools.map((t) => [t.tool, t])).values()].filter(
    (t) => byId.has(t.case),
  );
  const coded = unique
    .map((t) => ({ ...t, code: hash(`${seed}:${t.tool}`).slice(0, 8) }))
    .sort((a, b) => (a.code < b.code ? -1 : 1));
  const key: PacketKey = {};
  const items = coded.map((t) => {
    key[t.code] = t.tool;
    const c = byId.get(t.case)!;
    return {
      code: t.code,
      case: c.id,
      prompt: c.prompt,
      checklist: c.reviewer,
    };
  });
  return { packet: { seed, items }, key };
}

/** One reviewer's verdict on one tool: every line right, any line wrong, or not enough to say. */
function verdict(answer: ReviewAnswer, lines: number): boolean | null {
  if (answer.items.length !== lines) return null;
  if (answer.items.some((i) => i === false)) return false;
  return answer.items.every((i) => i === true) ? true : null;
}

/** Scores the answers against the packet; a tool two reviewers disagree on stays unjudged. */
export function scoreReviews(
  packet: Packet,
  key: PacketKey,
  answers: ReviewAnswer[],
): Reviewed[] {
  return packet.items.map((item) => {
    const mine = answers.filter((a) => a.code === item.code);
    const verdicts = mine.map((a) => verdict(a, item.checklist.length));
    const decided = verdicts.filter((v): v is boolean => v !== null);
    const disputed = new Set(decided).size > 1;
    return {
      tool: key[item.code]!,
      case: item.case,
      musical: disputed || !decided.length ? null : decided[0]!,
      reviewers: mine.length,
      disputed,
    };
  });
}

/**
 * Answers keyed by tool label (fixtures and tests, where blindness doesn't matter) → answers by code.
 */
export function answersByLabel(
  key: PacketKey,
  byLabel: Record<string, { reviewer: string; items: (boolean | null)[] }[]>,
): ReviewAnswer[] {
  const codeOf = new Map(
    Object.entries(key).map(([code, tool]) => [tool, code]),
  );
  return Object.entries(byLabel).flatMap(([tool, list]) => {
    const code = codeOf.get(tool);
    return code ? list.map((a) => ({ code, ...a })) : [];
  });
}

/**
 * What a model reviewer would be sent for one tool: the request, the checklist with its answer key,
 * and the tool's file. It answers one JSON array of true/false/null. Not sent anywhere today.
 */
export function reviewerPrompt(item: PacketItem, toolSource: string): string {
  return [
    "You are a music teacher checking a practice tool someone asked for. Judge only musical correctness.",
    `The request: ${item.prompt}`,
    "Answer each line with true (right), false (wrong) or null (can't tell from the file):",
    ...item.checklist.map((line, i) => `${i + 1}. ${line}`),
    "Reply with one JSON array, one value per line, and nothing else.",
    "The tool's file:",
    "```html",
    toolSource,
    "```",
  ].join("\n");
}
