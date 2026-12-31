/**
 * Whether Song Studio left a song on this device that isn't shown yet: still being written when the page closed, or
 * ready and not opened. Known without loading any of the code that finishes it (sandbox/media/song-work).
 */
const KEY = "practice-lab:songs-kept";

export function songsKept(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function markSongsKept(any: boolean) {
  try {
    if (any) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: nothing was kept either.
  }
}
