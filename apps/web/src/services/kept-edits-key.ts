/** localStorage: an account's edits still to be sent (kept-edits.ts). Apart, for the first page's size. */
export const routineEditsKey = (uid: string) =>
  `practice-lab:routine-edits:${uid}`;
export const lessonEditsKey = (uid: string) =>
  `practice-lab:lesson-edits:${uid}`;

/** The account is deleted: its waiting edits go too. */
export function forgetKeptEdits(uid: string) {
  try {
    localStorage.removeItem(routineEditsKey(uid));
    localStorage.removeItem(lessonEditsKey(uid));
  } catch {
    // Storage blocked: nothing was kept.
  }
}
