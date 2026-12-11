import type { SessionRecord } from "./routines";

/**
 * Free play: practice in a tool outside a routine. The tool frame already reports when a tool is
 * sounding or listening (the drill timer and the screen wake lock run on it); this counts that time
 * and keeps it as a session record, so thirty minutes in the metronome is stored like a routine drill.
 *
 * The rules (Phase 0, task 0.7 of the professional tool plan; shown in docs/features/practice-time.md):
 * - Only time with the tool sounding or listening counts. A stop (the musician pressed Stop) holds the
 *   count; playing again carries on in the same sitting.
 * - Under {@link FREE_PLAY_MIN_SECONDS} nothing is saved: opening a tool to hear what it does is not practice.
 * - A tab in the background keeps counting for {@link FREE_PLAY_HIDDEN_LIMIT_SECONDS} at a time (a click
 *   or backing track goes on while the musician reads the music in another tab or app), then holds
 *   until the tab is shown again. Phones that silence a hidden page without telling the tool are covered
 *   by the same limit.
 * - A tool that only makes sounds (a keyboard, a quiz) counts the gaps between its sounds up to
 *   {@link FREE_PLAY_SOUND_GAP_SECONDS}; a longer silence starts a new burst, and nothing is counted for it.
 * - A quiet stretch of {@link FREE_PLAY_SITTING_GAP_SECONDS} ends the sitting; the next sound starts a new record.
 * - A routine drill never comes through here: only the three free tool pages use it (use-free-play.ts),
 *   so a drill is counted once, in its routine's session.
 */
export const FREE_PLAY_MIN_SECONDS = 60;
export const FREE_PLAY_HIDDEN_LIMIT_SECONDS = 600;
export const FREE_PLAY_SOUND_GAP_SECONDS = 30;
export const FREE_PLAY_SITTING_GAP_SECONDS = 900;
/** While a tool plays on, the sitting is saved again this often (and at every stop, hide and close). */
export const FREE_PLAY_SAVE_EVERY_MS = 180_000;

/**
 * "sustained": a clock, listening or a player, reported once when it starts and again when it stops.
 * "sound": a sound played, reported while sounds go on and never stopped (the frame's `onActivity`).
 */
export type FreePlaySource = "sustained" | "sound";

/** One sitting: the time counted so far, saved as one session record under `id`. */
export interface Sitting {
  id: string;
  startedAt: number;
  /** When the last counted second ended (not when it was saved). */
  endedAt: number;
  seconds: number;
}

export interface FreePlayTracker {
  activity(change: "start" | "stop", source: FreePlaySource): void;
  visibility(visible: boolean): void;
  /** Save the sitting if it has reached the minimum and has grown since the last save. */
  flush(): void;
  /** The sitting now, with time still running included; null before anything played. */
  sitting(): Sitting | null;
}

export interface FreePlayOptions {
  save: (sitting: Sitting) => void;
  now?: () => number;
  newId?: () => string;
  /** False when the tab opens in the background. */
  visible?: boolean;
}

const ms = (seconds: number) => seconds * 1000;
const newSessionId = () => `session-${crypto.randomUUID().slice(0, 12)}`;

export function createFreePlayTracker({
  save,
  now = Date.now,
  newId = newSessionId,
  visible = true,
}: FreePlayOptions): FreePlayTracker {
  let current: (Sitting & { saved: number }) | null = null;
  let sustained = false;
  /** Where the running time has been counted up to. */
  let since = 0;
  /** When the current burst of sounds last sounded (a sounds-only tool). */
  let lastSound: number | null = null;
  let hiddenAt: number | null = visible ? null : now();

  /** Count the time since `since`, if a clock, listening or player is running. */
  function accrue(at: number) {
    if (current && sustained) {
      const end =
        hiddenAt === null
          ? at
          : Math.min(at, hiddenAt + ms(FREE_PLAY_HIDDEN_LIMIT_SECONDS));
      if (end > since) {
        current.seconds += (end - since) / 1000;
        current.endedAt = end;
      }
    }
    since = at;
  }

  function saveCurrent() {
    if (!current) return;
    const rounded = Math.round(current.seconds);
    if (rounded < FREE_PLAY_MIN_SECONDS || rounded <= current.saved) return;
    current.saved = rounded;
    save({
      id: current.id,
      startedAt: current.startedAt,
      endedAt: current.endedAt,
      seconds: rounded,
    });
  }

  /** A new sitting, after the old one has been quiet for too long (its last state is saved first). */
  function startSittingIfNeeded(at: number) {
    if (current && at - current.endedAt <= ms(FREE_PLAY_SITTING_GAP_SECONDS))
      return;
    saveCurrent();
    current = { id: newId(), startedAt: at, endedAt: at, seconds: 0, saved: 0 };
    lastSound = null;
  }

  return {
    activity(change, source) {
      const at = now();
      accrue(at);
      if (change === "stop") {
        if (source === "sustained") sustained = false;
        lastSound = null;
        saveCurrent();
        return;
      }
      startSittingIfNeeded(at);
      if (source === "sustained") {
        sustained = true;
        since = at;
        return;
      }
      // A sound while a clock or a player runs is already counted by that.
      if (!sustained) {
        if (lastSound !== null) {
          const gap = (at - lastSound) / 1000;
          if (gap <= FREE_PLAY_SOUND_GAP_SECONDS) current!.seconds += gap;
        }
        current!.endedAt = at;
        lastSound = at;
      }
    },
    visibility(isVisible) {
      const at = now();
      accrue(at);
      hiddenAt = isVisible ? null : at;
      // Back after a long time away with a clock still marked as running: that is a new sitting.
      if (isVisible && sustained && current) {
        const quietFor = at - current.endedAt;
        if (quietFor > ms(FREE_PLAY_SITTING_GAP_SECONDS)) {
          saveCurrent();
          current = null;
          startSittingIfNeeded(at);
        }
      }
    },
    flush() {
      accrue(now());
      saveCurrent();
    },
    sitting() {
      accrue(now());
      return current
        ? {
            id: current.id,
            startedAt: current.startedAt,
            endedAt: current.endedAt,
            seconds: current.seconds,
          }
        : null;
    },
  };
}

/** The tool a free-play record belongs to. */
export interface FreePlayTool {
  /** `template:<file>`, `tool:<id>` or `community:<id>`. */
  key: string;
  title: string;
}

/** A sitting as a session record: no routine, no drills, and the tool and seconds in `freePlay`. */
export function freePlayRecord(
  ownerId: string,
  sitting: Sitting,
  tool: FreePlayTool,
): SessionRecord {
  return {
    id: sitting.id,
    ownerId,
    routineId: "",
    routineTitle: tool.title,
    startedAt: sitting.startedAt,
    endedAt: sitting.endedAt,
    drills: [],
    pickUp: "",
    freePlay: {
      tool: tool.key,
      title: tool.title,
      seconds: Math.round(sitting.seconds),
    },
    updatedAt: sitting.endedAt,
  };
}
