import type { z } from "zod";

/**
 * A schema failure as readable lines, one per problem: "path.to.field: message". A problem with
 * the whole value (an empty path) is labelled `root` when given.
 */
export function issueList(error: z.ZodError, root = ""): string[] {
  return error.issues.map(
    (issue) => `${issue.path.join(".") || root}: ${issue.message}`,
  );
}

/** {@link issueList} joined into one line, for an error message. */
export function describeIssues(error: z.ZodError, root = ""): string {
  return issueList(error, root).join("; ");
}
