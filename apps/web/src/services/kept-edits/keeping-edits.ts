import type { LessonRepository } from "../lessons/lessons";
import { LessonsWithEdits } from "../lessons/lesson-edits";
import { RoutinesWithEdits } from "../practice/routines/routine-edits";
import type { RoutineRecord } from "../practice/routines/routines";
import type { EditableRecords } from "../records";

/** Each account's, for the one listener that sends them when back online. */
const byAccount = new Map<string, { flush(): Promise<void> }[]>();

/**
 * The account's storage with what is changed on its routines and lessons kept on this device until it is sent
 * (kept-edits.ts); what waited since the last time goes now.
 */
export function keepingEdits<
  S extends {
    repositories(uid: string): {
      routines: EditableRecords<RoutineRecord>;
      lessons: LessonRepository;
    };
  },
>(storage: S): S {
  if (typeof window !== "undefined")
    window.addEventListener("online", () => {
      for (const kinds of byAccount.values())
        for (const kind of kinds) void kind.flush();
    });
  return {
    ...storage,
    repositories(uid: string) {
      const all = storage.repositories(uid);
      try {
        const routines = new RoutinesWithEdits(all.routines, uid);
        const lessons = new LessonsWithEdits(all.lessons, uid);
        byAccount.set(uid, [routines, lessons]);
        void routines.flush();
        void lessons.flush();
        return { ...all, routines, lessons };
      } catch {
        // Storage blocked: the account's own, as they are.
        return all;
      }
    },
  };
}
