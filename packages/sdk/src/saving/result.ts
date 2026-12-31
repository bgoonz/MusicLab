/** What lab.result() sends on: a tool's report, checked, with lists no longer than a report holds. */
import {
  SessionResultSchema,
  describeIssues,
  joinResults,
  type SessionResult,
} from "@practice-lab/protocol";

const MISSED = 30;
const CORRECT = 60;

/**
 * A long session can miss more different items than one report holds: the first ones are kept (tools list
 * the most missed first), and the newest right ones. Refusing the report would freeze the recap instead.
 */
export function sessionResult(result: SessionResult): SessionResult {
  const fits = (value: unknown, from: number, to?: number) =>
    Array.isArray(value) ? value.slice(from, to) : value;
  const parsed = SessionResultSchema.safeParse(
    result && typeof result === "object"
      ? {
          ...result,
          missed: fits(result.missed, 0, MISSED),
          correctItems: fits(result.correctItems, -CORRECT),
        }
      : result,
  );
  if (!parsed.success)
    throw new TypeError(
      `lab.result: ${describeIssues(parsed.error, "result")}`,
    );
  return parsed.data;
}

/**
 * lab.result for one session. A tool of several modes, each counting from nothing, names the one reporting (`part`:
 * anything that is a new one each time a mode is opened): what the ones before it reported stays in the report.
 */
export function createReport(send: (result: SessionResult) => void) {
  let part: unknown;
  let before: SessionResult | undefined;
  let last: SessionResult | undefined;
  return (result: SessionResult, options?: { part?: unknown }) => {
    const now = sessionResult(result);
    if (options?.part !== part) {
      if (last) before = joinResults(before, last);
      part = options?.part;
    }
    last = now;
    send(joinResults(before, now));
  };
}
