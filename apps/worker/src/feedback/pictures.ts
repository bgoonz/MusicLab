import { PROMPT_IMAGE_LIMITS } from "@practice-lab/protocol";
import type { EmailAttachment } from "../admin/alerts";

/**
 * Pictures sent with feedback. They go to the owner as attachments of one private email and nowhere else: never in
 * the public issue, the database or a log (docs/features/feedback-pictures.md).
 */

/** The largest /feedback request: a message and its pictures. */
export const MAX_BYTES =
  32 * 1024 +
  PROMPT_IMAGE_LIMITS.maxCount * (PROMPT_IMAGE_LIMITS.maxDataUrlChars + 8);

const DATA_URL =
  /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

/** What a file really is, from its first bytes; what it says it is doesn't count. */
function pictureType(base64: string): { type: string; ending: string } | null {
  if (base64.length < 16 || base64.length % 4) return null;
  const start = atob(base64.slice(0, 16));
  if (start.startsWith("\xff\xd8\xff"))
    return { type: "image/jpeg", ending: "jpg" };
  if (start.startsWith("\x89PNG\r\n\x1a\n"))
    return { type: "image/png", ending: "png" };
  if (start.startsWith("RIFF") && start.slice(8, 12) === "WEBP")
    return { type: "image/webp", ending: "webp" };
  return null;
}

/** The request's pictures as attachments, or null when any is too big, too many or not a picture. */
export function feedbackPictures(input: unknown): EmailAttachment[] | null {
  if (!Array.isArray(input) || input.length > PROMPT_IMAGE_LIMITS.maxCount)
    return null;
  const files: EmailAttachment[] = [];
  for (const url of input as unknown[]) {
    if (
      typeof url !== "string" ||
      url.length > PROMPT_IMAGE_LIMITS.maxDataUrlChars
    )
      return null;
    const base64 = DATA_URL.exec(url)?.[1];
    const kind = base64 ? pictureType(base64) : null;
    if (!base64 || !kind) return null;
    files.push({
      name: `picture-${files.length + 1}.${kind.ending}`,
      type: kind.type,
      base64,
    });
  }
  return files;
}

export const pictureCount = (count: number) =>
  `${count} ${count === 1 ? "picture" : "pictures"}`;
