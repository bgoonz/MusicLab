import {
  SettingsWithEdits,
  type AccountSettings,
} from "../account/settings-edits";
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

/** The records that can have edits waiting here. */
interface Edited {
  routines: EditableRecords<RoutineRecord>;
  lessons: LessonRepository;
}

/**
 * The account's storage with what is changed on its routines, lessons and lists of settings kept on this device until it is sent
 * (kept-edits.ts); what waited since the last time goes now.
 */
export function keepingEdits<
  S extends {
    repositories(uid: string): Edited & {
      settings: AccountSettings;
      /** Read only from the server, for a backup. */
      fromServer?: () => Edited & { settings: AccountSettings };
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
        const settings = new SettingsWithEdits(all.settings, uid);
        const kinds = [routines, lessons, settings];
        byAccount.set(uid, kinds);
        for (const kind of kinds) void kind.flush();
        return {
          ...all,
          routines,
          lessons,
          settings,
          // A backup has what waits here too.
          ...(all.fromServer && {
            fromServer: () => {
              const server = all.fromServer!();
              return {
                ...server,
                routines: new RoutinesWithEdits(server.routines, uid),
                lessons: new LessonsWithEdits(server.lessons, uid),
                settings: new SettingsWithEdits(server.settings, uid),
              };
            },
          }),
        };
      } catch {
        // Storage blocked: the account's own, as they are.
        return all;
      }
    },
  };
}
