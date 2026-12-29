/** One take being started or recorded (RecordingSession.begin). */
export interface RecordingRun {
  /** False once the take was stopped or the page left: whatever opens late must be shut. */
  readonly alive: boolean;
  /** Run `cleanup` when the take ends (Stop, or leaving the page); at once if it already has. */
  onEnd(cleanup: () => void): void;
  /** Run `action` after `ms` (the count-in), unless the take ends first. */
  later(action: () => void, ms: number): void;
}

export interface SessionTimers {
  setTimeout(action: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const browserTimers: SessionTimers = {
  setTimeout: (action, ms) => window.setTimeout(action, ms),
  clearTimeout: (handle) => window.clearTimeout(handle as number),
};

/**
 * The /audio page's take recorder (AudioPracticePage): one take at a time, and everything a take opened
 * (the microphone, its recorder, the count-in's clicks and timer) is let go on Stop and when the page
 * goes away. Before, a second click opened a second microphone, Stop during the count-in was ignored,
 * and leaving the page kept recording.
 */
export class RecordingSession {
  #run: { alive: boolean; cleanups: (() => void)[]; timers: unknown[] } | null =
    null;
  readonly #timers: SessionTimers;

  constructor(timers: SessionTimers = browserTimers) {
    this.#timers = timers;
  }

  /** A take is starting or recording. */
  get busy(): boolean {
    return this.#run !== null;
  }

  /** Start a take; null while one is already starting or recording. */
  begin(): RecordingRun | null {
    if (this.#run) return null;
    const run = {
      alive: true,
      cleanups: [] as (() => void)[],
      timers: [] as unknown[],
    };
    this.#run = run;
    const timers = this.#timers;
    return {
      get alive() {
        return run.alive;
      },
      onEnd(cleanup) {
        if (run.alive) run.cleanups.push(cleanup);
        else cleanup();
      },
      later(action, ms) {
        if (!run.alive) return;
        run.timers.push(
          timers.setTimeout(() => {
            if (run.alive) action();
          }, ms),
        );
      },
    };
  }

  /** Stop the take (or the page left): cancel the count-in and let go of what it opened, newest first. */
  end() {
    const run = this.#run;
    this.#run = null;
    if (!run) return;
    run.alive = false;
    for (const timer of run.timers) this.#timers.clearTimeout(timer);
    for (const cleanup of run.cleanups.reverse()) {
      try {
        cleanup();
      } catch {
        // One failing step doesn't keep the rest open.
      }
    }
  }
}
