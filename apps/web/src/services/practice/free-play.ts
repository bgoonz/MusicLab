import type { SessionRecord } from "./routines/routines";

/**
 * Free play: practice in a tool outside a routine. The tool frame already reports when a tool is
 * sounding or listening (the drill timer and the screen wake lock run on it); this counts that time
 * and keeps it as a session record, so thirty minutes in the metronome is stored like a routine drill.
 *
 * The rules (Phase 0, task 0.7 of the professional tool plan; shown in docs/features/app/practice-time.md):
 * - Only time with the tool sounding or listening counts. A stop (the musician pressed Stop) holds the
 *   count; playing again carries on in the same sitting.
 * - Under {@link FREE_PLAY_MIN_SECONDS} nothing is saved: opening a tool to hear what it does is not practice.
 * - A tab in the background keeps counting for {@link FREE_PLAY_HIDDEN_LIMIT_SECONDS} at a time (a click
 *   or backing track goes on while the musician reads the music in another tab or app), then holds
 *   until the tab is shown again. Phones that silence a hidden page without telling the tool are covered
 *   by the same limit.
 * - A gap of more than {@link FREE_PLAY_ASLEEP_SECONDS} on a page that shows counts for nothing: the page looks at the
 *   clock every {@link FREE_PLAY_TICK_MS}, so the device was asleep (a laptop closed with a tool playing).
 * - A tool that only makes sounds (a keyboard, a quiz) counts the gaps between its sounds up to
 *   {@link FREE_PLAY_SOUND_GAP_SECONDS}; a longer silence starts a new burst, and nothing is counted for it.
 * - A drone counts while it goes on, by the rules of a click: nobody need be playing. Ten minutes in the background, and
 *   no new sitting at the cap until something is played or the drone is started again.
 * - A quiet stretch of {@link FREE_PLAY_SITTING_GAP_SECONDS} ends the sitting; the next sound starts a new record.
 * - A sitting counts at most {@link FREE_PLAY_SITTING_MAX_SECONDS}: a metronome left running overnight in a
 *   tab that stays open is not eight hours of practice. At the cap the count stops and the record is
 *   saved as it is; a clock that is stopped and played again starts a new sitting.
 * - A routine drill never comes through here: only the three free tool pages use it (use-free-play.ts),
 *   so a drill is counted once, in its routine's session.
 */
export const FREE_PLAY_MIN_SECONDS = 60;
export const FREE_PLAY_HIDDEN_LIMIT_SECONDS = 600;
export const FREE_PLAY_ASLEEP_SECONDS = 180;
export const FREE_PLAY_TICK_MS = 60_000;
export const FREE_PLAY_SOUND_GAP_SECONDS = 30;
export const FREE_PLAY_SITTING_GAP_SECONDS = 900;
/** The most one sitting counts (three hours). */
export const FREE_PLAY_SITTING_MAX_SECONDS = 10_800;
/** While a tool plays on, the sitting is saved again this often (and at every stop, hide and close). */
export const FREE_PLAY_SAVE_EVERY_MS = 180_000;

/**
 * "sustained": a clock, listening or a player, reported once when it starts and again when it stops.
 * "sound": a sound played, reported while sounds go on and never stopped (the frame's `onActivity`).
 * "held": a drone that goes on sounding, reported every few seconds after the "sound" that began it.
 */
export type FreePlaySource = "sustained" | "sound" | "held";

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
  /** Count up to now. Called every {@link FREE_PLAY_TICK_MS}, so a longer gap gives a sleep away. */
  tick(): void;
  /** Save the sitting if it has reached the minimum and has grown since the last save. */
  flush(): void;
  /** The sitting now, with time still running included; null before anything played. */
  sitting(): Sitting | null;
}

export interface FreePlayOptions {
  /**
   * Keeps the sitting. When it returns a promise, the sitting counts as saved only once that
   * resolves; a rejection leaves it unsaved, so the next flush tries again even if no time was added.
   */
  save: (sitting: Sitting) => void | Promise<unknown>;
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
  let current: (Sitting & { saved: number; sending: number }) | null = null;
  let sustained = false;
  /** Where the running time has been counted up to. */
  let since = 0;
  /** When the current burst of sounds last sounded (a sounds-only tool). */
  let lastSound: number | null = null;
  let hiddenAt: number | null = visible ? null : now();

  /** Count the time since `since`, if a clock, listening or player is running. */
  function accrue(at: number) {
    const asleep =
      hiddenAt === null && at - since > ms(FREE_PLAY_ASLEEP_SECONDS);
    if (current && sustained && !asleep && !capped()) {
      const end =
        hiddenAt === null
          ? at
          : Math.min(at, hiddenAt + ms(FREE_PLAY_HIDDEN_LIMIT_SECONDS));
      if (end > since) {
        const add = Math.min(
          (end - since) / 1000,
          FREE_PLAY_SITTING_MAX_SECONDS - current.seconds,
        );
        current.seconds += add;
        current.endedAt = since + add * 1000;
      }
    }
    since = at;
  }

  /** The sitting has counted all it may. */
  function capped() {
    return current !== null && current.seconds >= FREE_PLAY_SITTING_MAX_SECONDS;
  }

  function saveCurrent() {
    if (!current) return;
    const sitting = current;
    const rounded = Math.round(sitting.seconds);
    if (
      rounded < FREE_PLAY_MIN_SECONDS ||
      rounded <= Math.max(sitting.saved, sitting.sending)
    )
      return;
    // Counted as saved only once the store says so: a failed save is tried again at the next flush.
    sitting.sending = rounded;
    const done = () => {
      sitting.saved = Math.max(sitting.saved, rounded);
    };
    const failed = () => {
      if (sitting.sending === rounded) sitting.sending = sitting.saved;
    };
    let result: void | Promise<unknown>;
    try {
      result = save({
        id: sitting.id,
        startedAt: sitting.startedAt,
        endedAt: sitting.endedAt,
        seconds: rounded,
      });
    } catch {
      failed();
      return;
    }
    if (result && typeof result.then === "function") {
      void result.then(done, failed);
    } else {
      done();
    }
  }

  /** A new sitting, after the old one has been quiet for too long (its last state is saved first). */
  function startSittingIfNeeded(at: number) {
    if (
      current &&
      !capped() &&
      at - current.endedAt <= ms(FREE_PLAY_SITTING_GAP_SECONDS)
    )
      return;
    saveCurrent();
    current = {
      id: newId(),
      startedAt: at,
      endedAt: at,
      seconds: 0,
      saved: 0,
      sending: 0,
    };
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
      if (source === "held") {
        // A clock or a player counts already; and at the cap this is the same sitting, going on.
        if (sustained || capped()) return;
        if (
          hiddenAt !== null &&
          at > hiddenAt + ms(FREE_PLAY_HIDDEN_LIMIT_SECONDS)
        ) {
          lastSound = null;
          return;
        }
      }
      // A clock that has counted its three hours is still running: its sounds are not a new sitting.
      if (source === "sound" && sustained && capped()) return;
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
          if (gap <= FREE_PLAY_SOUND_GAP_SECONDS) {
            current!.seconds = Math.min(
              FREE_PLAY_SITTING_MAX_SECONDS,
              current!.seconds + gap,
            );
          }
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
      if (isVisible && sustained && current && !capped()) {
        const quietFor = at - current.endedAt;
        if (quietFor > ms(FREE_PLAY_SITTING_GAP_SECONDS)) {
          saveCurrent();
          current = null;
          startSittingIfNeeded(at);
        }
      }
    },
    tick() {
      accrue(now());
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
