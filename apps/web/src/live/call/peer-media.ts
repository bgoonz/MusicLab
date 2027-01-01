/**
 * How the sound and the picture travel on a call's connection.
 *
 * The offer always has a place for video, also from a host with no camera: an answer can't add one, so
 * without it the guest's picture never arrived. Someone with no camera only receives there; when they get one,
 * `sendVideo` opens the other direction, which takes a new offer (useCall). It isn't opened in advance: a
 * browser may hold back the sound of a stream whose video never shows a frame.
 *
 * All of this works with a partner on an older version of the page, except that an older host with no camera
 * still leaves no place for the guest's.
 */

const wayFor = (
  peer: Pick<RTCPeerConnection, "getTransceivers">,
  kind: "audio" | "video",
) => peer.getTransceivers().find((t) => t.receiver.track.kind === kind);

/** What sends one kind of media, also while it has nothing to send. */
export const senderFor = (
  peer: Pick<RTCPeerConnection, "getTransceivers">,
  kind: "audio" | "video",
) => wayFor(peer, kind)?.sender;

/** The tracks to send on a new connection, and the host's place for the other person's video. */
export function addMedia(
  peer: Pick<RTCPeerConnection, "addTrack" | "addTransceiver">,
  stream: MediaStream,
  role: "host" | "guest",
) {
  for (const track of stream.getTracks()) peer.addTrack(track, stream);
  if (role === "host" && !stream.getVideoTracks().length)
    peer.addTransceiver("video", { direction: "recvonly" });
}

/**
 * Send this picture. Gives true when nothing was sent before, so it only arrives after a new offer and answer.
 * `stream` is the one the sound was sent with: the video has to name it, since an older version of the page
 * shows a video that names no stream in place of the sound. A browser that can't name it sends none.
 */
export async function sendVideo(
  peer: Pick<RTCPeerConnection, "getTransceivers">,
  stream: MediaStream,
  track: MediaStreamTrack,
): Promise<boolean> {
  const way = wayFor(peer, "video");
  if (!way) return false;
  const first = way.direction !== "sendrecv" && way.direction !== "sendonly";
  if (first && typeof way.sender.setStreams !== "function") return false;
  await way.sender.replaceTrack(track);
  if (!first) return false;
  way.sender.setStreams(stream);
  way.direction = "sendrecv";
  return true;
}

/** The other person's stream once a track arrives: always their sound and their picture together. */
export function withTrack(
  now: MediaStream | null,
  event: Pick<RTCTrackEvent, "track" | "streams">,
): MediaStream {
  const next = event.streams[0] ?? new MediaStream([event.track]);
  const missing = (now?.getTracks() ?? []).filter(
    (had) => !next.getTracks().some((track) => track.kind === had.kind),
  );
  return missing.length
    ? new MediaStream([...next.getTracks(), ...missing])
    : next;
}
