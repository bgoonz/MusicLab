/**
 * The quiet between two passes of a looped passage in the app's media player (MediaPanel). While it waits
 * the pass is already counted; cancelled (Stop, Play, another file), the next pass counts and repeats as usual.
 */
export function createPassGap() {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    get waiting() {
      return timer !== null;
    },
    /** Call `next` after `seconds`, unless cancelled first. */
    wait(next: () => void, seconds: number) {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        next();
      }, seconds * 1000);
    },
    cancel() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}

/** Looked at this often (MediaPanel's own timer), a passage's end closer than this gets a timer of its own. */
const END_NEAR_MS = 150;

/**
 * Ends a passage on time. The player looks about ten times a second, which alone let each pass run up to
 * 100 ms into the next beat, by a different amount each time. `left` is the milliseconds to the end at the
 * speed it plays, or null with no passage: asked again when the timer comes, so a seek, a new speed or a
 * moved end counts.
 */
export function createEndWatch(left: () => number | null, finish: () => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stop = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const check = () => {
    stop();
    const ms = left();
    if (ms === null) return;
    if (ms <= 0) finish();
    else if (ms < END_NEAR_MS)
      timer = setTimeout(check, Math.max(4, Math.ceil(ms)));
  };
  return { check, stop };
}
