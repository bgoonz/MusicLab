/** localStorage: an account's routine edits still to be sent (routine-edits.ts). Apart, for the first page's size. */
export const routineEditsKey = (uid: string) =>
  `practice-lab:routine-edits:${uid}`;

/** The account is deleted: its waiting edits go too. */
export function forgetRoutineEdits(uid: string) {
  try {
    localStorage.removeItem(routineEditsKey(uid));
  } catch {
    // Storage blocked: nothing was kept.
  }
}
