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
