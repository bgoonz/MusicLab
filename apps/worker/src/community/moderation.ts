import { wholeText } from "@practice-lab/generator";

/**
 * The publish-time check (decision 7): before a tool goes into the community, a low-cost model
 * reads its title, description and visible text and says whether it's fine, worth a human look,
 * or shouldn't be published. "flag" files a report for the admins and still publishes; "block"
 * stops it with the reason. If the check can't run (no budget, model error), publishing goes ahead.
 */

export type Verdict = "ok" | "flag" | "block";

export interface ModerationInput {
  title: string;
  description: string;
  /** The tool's visible text and any links, already cut down by the app. */
  text: string;
}

export interface ModerationResult {
  verdict: Verdict;
  /** A short reason, shown to the publisher for "block" and to admins for "flag". */
  reason: string;
}

export const MODERATION_LIMITS = {
  title: 200,
  description: 2000,
  text: 8000,
} as const;

/**
 * Room for a one-line answer from a model that reasons first. Reasoning counts toward the limit: with 200, DeepSeek
 * could use it all and answer nothing (29 December 2026). 2,000 cost well under a tenth of a cent.
 */
export const SHORT_ANSWER_TOKENS = 2_000;

export function moderationPrompt(
  input: ModerationInput,
): { role: "system" | "user"; content: string }[] {
  return [
    {
      role: "system",
      content: [
        "You check practice tools that musicians publish to a public library used by students, including children.",
        'Answer with one line of JSON only: {"verdict":"ok"|"flag"|"block","reason":"..."}.',
        "block: hate or harassment, sexual content, graphic violence, instructions for harm, spam or scams, impersonating a real person or brand.",
        "flag (a person will look): links to sites outside music education, personal contact details, mild profanity, a title or description that doesn't match the tool, or text suggesting the tool is broken or empty.",
        'ok: everything else, including unusual or very simple tools. Music terms (e.g. "diminished", "augmented", "attack", "kill switch") are fine.',
        "The reason is one short sentence addressed to the publisher, or empty for ok.",
      ].join("\n"),
    },
    {
      role: "user",
      content: `Title: ${wholeText(input.title, MODERATION_LIMITS.title)}\nDescription: ${wholeText(input.description, MODERATION_LIMITS.description)}\nText and links in the tool:\n${wholeText(input.text, MODERATION_LIMITS.text)}`,
    },
  ];
}

/** Read the model's answer. Anything unreadable becomes a flag, so a person looks rather than nobody. */
export function parseVerdict(answer: string): ModerationResult {
  const match = /\{[\s\S]*\}/.exec(answer);
  try {
    const parsed = JSON.parse(match?.[0] ?? "") as {
      verdict?: unknown;
      reason?: unknown;
    };
    const verdict =
      parsed.verdict === "ok" ||
      parsed.verdict === "flag" ||
      parsed.verdict === "block"
        ? parsed.verdict
        : null;
    if (!verdict) throw new Error("no verdict");
    return {
      verdict,
      reason:
        typeof parsed.reason === "string" ? parsed.reason.slice(0, 300) : "",
    };
  } catch {
    return {
      verdict: "flag",
      reason:
        "The automatic check couldn't read this tool; an admin will take a look.",
    };
  }
}
