import type { LiveRoom, Role, TranscriptSegment } from "../services/lessons/live";

type Names = Pick<LiveRoom, "hostName" | "guestName">;

/** What each side is called on the page. Two people of one name are told apart by their side. */
export function sideNames(room: Names): Record<Role, string | null> {
  const { hostName, guestName } = room;
  return guestName && guestName.toLowerCase() === hostName.toLowerCase()
    ? { host: `${hostName} (host)`, guest: `${guestName} (guest)` }
    : { host: hostName, guest: guestName };
}

/**
 * The transcript with each line under the name of the side whose account wrote it. The name stored beside a line
 * is whatever its writer sent, and so are its line breaks, which could start a line in someone else's name.
 */
export function nameSpeakers(
  segments: TranscriptSegment[],
  room: Names & Pick<LiveRoom, "hostId">,
): TranscriptSegment[] {
  const names = sideNames(room);
  return segments.map((segment) => ({
    ...segment,
    speakerName:
      (segment.speakerId === room.hostId ? names.host : names.guest) ??
      "Musician",
    text: segment.text.replace(/\s+/g, " ").trim(),
  }));
}
