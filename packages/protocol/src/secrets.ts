/**
 * Whether a feedback message looks like a credential. The browser checks it to skip the public
 * GitHub copy (`apps/web/src/app/feedback/public-feedback.ts`); the Worker checks it again and is the real
 * gate (`apps/worker/src/feedback/feedback.ts`). One list, so a pattern added here covers both. Kept
 * specific so ordinary feedback still files. Deploy the Worker and the app from the same commit.
 */
export const SECRET_PATTERNS: readonly RegExp[] = [
  /\bsk_(?:live|test)_[A-Za-z0-9]{8,}/,
  /\brk_(?:live|test)_[A-Za-z0-9]{8,}/,
  /\bsk-or-v1-[A-Za-z0-9]{8,}/,
  /\bsk-ant-[A-Za-z0-9_-]{8,}/,
  /\bghp_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{16,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}/,
];

export function messageHasSecret(message: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(message));
}
