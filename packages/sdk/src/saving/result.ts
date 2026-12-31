/** What lab.result() sends on: a tool's report, checked, with lists no longer than a report holds. */
import {
  SessionResultSchema,
  describeIssues,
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
