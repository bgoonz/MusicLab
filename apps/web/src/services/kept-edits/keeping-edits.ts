import type { LessonRepository } from "../lessons/lessons";
import { LessonsWithEdits } from "../lessons/lesson-edits";
import { RoutinesWithEdits } from "../practice/routines/routine-edits";
import type { RoutineRecord } from "../practice/routines/routines";
import type { EditableRecords } from "../records";

interface Keeps {
  readonly hasKept: boolean;
  flush(): Promise<void>;
}

/** Each account's, for sendAgain. */
const byAccount = new Map<string, Keeps[]>();

const FIRST_TRY_MS = 15_000;
const LAST_TRY_MS = 5 * 60_000;

/**
 * Sends what is still kept: at once when the browser says it is back online or the page is shown again, and otherwise
 * every 15 seconds, then less and less often. A browser on Wi-Fi that lets nothing through never says that it went
 * offline, nor that it is back.
 */
export function sendAgain(kept: () => Iterable<Keeps>): void {
  let wait = FIRST_TRY_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sending = false;
  const send = async () => {
    if (sending) return;
    sending = true;
    clearTimeout(timer);
    try {
      const waiting = [...kept()].filter((kind) => kind.hasKept);
      for (const kind of waiting) await kind.flush();
      const left = waiting.some((kind) => kind.hasKept);
      wait = left ? Math.min(wait * 2, LAST_TRY_MS) : FIRST_TRY_MS;
    } finally {
      sending = false;
      timer = setTimeout(() => void send(), wait);
    }
  };
  const soon = () => {
    wait = FIRST_TRY_MS;
    void send();
  };
  window.addEventListener("online", soon);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") soon();
  });
  timer = setTimeout(() => void send(), wait);
}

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
    sendAgain(() => [...byAccount.values()].flat());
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
