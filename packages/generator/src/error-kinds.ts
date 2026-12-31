/**
 * What kind of error a running tool reported, for counting the Workshop's automatic fixes by kind (step 5
 * of docs/plans/ai-and-money/ai-build-cost-and-speed.md): which static check would have prevented the most. A label
 * only; the error's text is never kept.
 */
export type RuntimeErrorKind =
  | "sdk-not-a-function"
  | "not-a-function"
  | "undefined-value"
  | "not-defined"
  | "sandbox-blocked"
  | "unhandled-rejection"
  | "syntax"
  | "other";

export function runtimeErrorKind(message: string): RuntimeErrorKind {
  // A made-up SDK name (the SDK-name check's business): "lab.mic.onNote is not a function".
  if (/\blab\.[\w$.]+ is not a function/.test(message))
    return "sdk-not-a-function";
  // The sandbox's own wording (apps/sandbox/src/run.ts) comes first: its text can name anything.
  if (/^Blocked by the sandbox/i.test(message)) return "sandbox-blocked";
  if (/^Unhandled promise rejection/i.test(message))
    return "unhandled-rejection";
  if (/is not a function/i.test(message)) return "not-a-function";
  if (
    /cannot (?:read|set) propert|(?:undefined|null) is not an object|of (?:undefined|null)\b/i.test(
      message,
    )
  )
    return "undefined-value";
  if (/is not defined|can't find variable/i.test(message)) return "not-defined";
  if (/syntaxerror|unexpected (?:token|end|identifier)/i.test(message))
    return "syntax";
  return "other";
}

/** Each kind once, in the order first reported. */
export function runtimeErrorKinds(
  errors: readonly string[],
): RuntimeErrorKind[] {
  return [...new Set(errors.map(runtimeErrorKind))];
}
