/** The longest a tool that is ready waits for the account's settings; on a slow connection it starts without. */
export const LATE_SETTINGS_MS = 1_500;

/**
 * The account's settings (usual tempo, clef, sound) may still be on their way as a tool starts. `wait` gives them
 * a moment, and null once they are there.
 */
export function createLateSettings(limitMs = LATE_SETTINGS_MS) {
  let here = false;
  let waiting: (() => void)[] = [];
  return {
    set(now: boolean) {
      here = now;
      if (!here) return;
      for (const go of waiting) go();
      waiting = [];
    },
    wait(): Promise<void> | null {
      if (here) return null;
      return new Promise((resolve) => {
        const timer = setTimeout(resolve, limitMs);
        waiting.push(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    },
  };
}
