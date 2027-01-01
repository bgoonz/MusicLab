import { PROMPT_IMAGE_LIMITS } from "@practice-lab/protocol";
import type { EmailAttachment } from "../admin/alerts";

/**
 * Pictures sent with feedback. They go to the owner as attachments of one private email and nowhere else: never in
 * the public issue, the database or a log (docs/features/app/feedback-pictures.md).
 */

/** The largest /feedback/pictures request: a message and its pictures. */
export const PICTURES_MAX_BYTES =
  32 * 1024 +
  PROMPT_IMAGE_LIMITS.maxCount * (PROMPT_IMAGE_LIMITS.maxDataUrlChars + 8);

const PREFIX = /^data:image\/(?:jpeg|png|webp);base64,/;

/**
 * The file in a base64 text, or null when any character isn't base64. The text goes into the email as it is, so
 * nothing else may be in it. `atob` refuses every wrong character but skips white space; the length shows that,
 * since each character left out makes the file shorter than the text says. (A pattern over every character took
 * 4 ms of the 10 ms a request gets on the free plan.)
 */
function decoded(base64: string): string | null {
  if (!base64 || base64.length % 4) return null;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  try {
    const file = atob(base64);
    return file.length === (base64.length / 4) * 3 - padding ? file : null;
  } catch {
    return null;
  }
}

/** What a file really is, from its first bytes; what it says it is doesn't count. */
function pictureType(file: string): { type: string; ending: string } | null {
  if (file.length < 12) return null;
  if (file.startsWith("\xff\xd8\xff"))
    return { type: "image/jpeg", ending: "jpg" };
  if (file.startsWith("\x89PNG\r\n\x1a\n"))
    return { type: "image/png", ending: "png" };
  if (file.startsWith("RIFF") && file.slice(8, 12) === "WEBP")
    return { type: "image/webp", ending: "webp" };
  return null;
}

/** The request's 1 to 3 pictures as attachments, or null when any is too big, too many or not a picture. */
export function feedbackPictures(input: unknown): EmailAttachment[] | null {
  if (
    !Array.isArray(input) ||
    !input.length ||
    input.length > PROMPT_IMAGE_LIMITS.maxCount
  )
    return null;
  const files: EmailAttachment[] = [];
  for (const url of input as unknown[]) {
    if (
      typeof url !== "string" ||
      url.length > PROMPT_IMAGE_LIMITS.maxDataUrlChars
    )
      return null;
    const prefix = PREFIX.exec(url)?.[0];
    if (!prefix) return null;
    const base64 = url.slice(prefix.length);
    const file = decoded(base64);
    const kind = file === null ? null : pictureType(file);
    if (!kind) return null;
    files.push({
      name: `picture-${files.length + 1}.${kind.ending}`,
      type: kind.type,
      base64,
    });
  }
  return files;
}

/** How many pictures the sender says they added, for the issue: 1 to 3, anything else counts as none. */
export const addedPictures = (input: unknown): number =>
  typeof input === "number" &&
  Number.isInteger(input) &&
  input >= 1 &&
  input <= PROMPT_IMAGE_LIMITS.maxCount
    ? input
    : 0;
