/**
 * What this tab remembers of a lesson it is in, so that a reload goes back into the call as it was left. Kept
 * for the tab only (sessionStorage), and forgotten at Leave: after that the lesson opens at the sound check.
 */
const sessionKey = (roomId: string, userId: string) =>
  `practice-lab:live-session:${roomId}:${userId}`;
const mediaKey = (roomId: string, userId: string) =>
  `practice-lab:live-media:${roomId}:${userId}`;

/** Whether someone has their microphone and their camera on (a camera that is only missing counts as on), and music mode. */
export interface MediaOn {
  mic: boolean;
  camera: boolean;
  music: boolean;
}

/** This tab's last session id for a room (kept across reloads), so a reload isn't mistaken for another device. */
export function lastSession(roomId: string, userId: string) {
  try {
    return sessionStorage.getItem(sessionKey(roomId, userId));
  } catch {
    return null;
  }
}

export function rememberSession(
  roomId: string,
  userId: string,
  session: string,
) {
  try {
    sessionStorage.setItem(sessionKey(roomId, userId), session);
  } catch {
    // Without storage a reload asks once before taking over; nothing else changes.
  }
}

/** Left: the next time this lesson opens here, it asks for Join again. */
export function forgetSession(roomId: string, userId: string) {
  try {
    sessionStorage.removeItem(sessionKey(roomId, userId));
    sessionStorage.removeItem(mediaKey(roomId, userId));
  } catch {
    // Nothing was kept.
  }
}

/**
 * With what a page that goes straight back into the call starts. Not known: microphone and camera off, never on
 * by surprise, and music mode on, as in a new lesson.
 */
export function lastMedia(roomId: string, userId: string): MediaOn {
  try {
    const kept = JSON.parse(
      sessionStorage.getItem(mediaKey(roomId, userId)) ?? "{}",
    ) as Partial<MediaOn> | null;
    return {
      mic: kept?.mic === true,
      camera: kept?.camera === true,
      music: kept?.music !== false,
    };
  } catch {
    return { mic: false, camera: false, music: true };
  }
}

export function rememberMedia(roomId: string, userId: string, on: MediaOn) {
  const key = mediaKey(roomId, userId);
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ mic: on.mic, camera: on.camera, music: on.music }),
    );
  } catch {
    try {
      // Better not known than what it was before.
      sessionStorage.removeItem(key);
    } catch {
      // Nothing was kept.
    }
  }
}
