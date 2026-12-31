import {
  describeIssues,
  type HostToSandboxSchema,
} from "@practice-lab/protocol";

type Failure = NonNullable<
  ReturnType<typeof HostToSandboxSchema.safeParse>["error"]
>;

/**
 * What to say when a message from the app couldn't be read and it was the one that brings the tool: without it
 * nothing would ever show, and nothing would say why. Null for any other message, which can be let go.
 */
export function badInit(data: unknown, error: Failure): string | null {
  if ((data as { type?: unknown } | null)?.type !== "init") return null;
  return `The tool couldn't start: what the app sent with it couldn't be read (${describeIssues(error).slice(0, 300)}).`;
}
