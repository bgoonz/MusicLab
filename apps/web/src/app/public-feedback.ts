/**
 * Whether a feedback message looks like a credential, so the browser can skip the public GitHub
 * copy. The Worker (`apps/worker/src/feedback.ts`) repeats these patterns and is the real gate.
 */
const SECRET_PATTERNS = [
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
