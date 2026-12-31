/** What decodeAudio needs from an AudioContext. */
export interface DecodingContext<B> {
  decodeAudioData(data: ArrayBuffer): Promise<B>;
  close(): Promise<void>;
}

/**
 * Decode a file's sound on a short-lived AudioContext, closed afterwards whether or not it could be
 * decoded. Browsers allow only a few live contexts, and a file that failed to decode (a video's sound,
 * a damaged file) used to leave its context open.
 */
export async function decodeAudio<B = AudioBuffer>(
  bytes: ArrayBuffer | Promise<ArrayBuffer>,
  create: () => DecodingContext<B> = () =>
    new AudioContext() as unknown as DecodingContext<B>,
): Promise<B> {
  const context = create();
  try {
    return await context.decodeAudioData(await bytes);
  } finally {
    void context.close().catch(() => {});
  }
}

/** Two channels of 32-bit samples. */
const FRAME_BYTES = 8;
/** What decoded sound may take: 15 minutes at 48 kHz on a phone, 40 on a computer. */
const ROOM_PHONE = 15 * 60 * 48_000 * FRAME_BYTES;
const ROOM_COMPUTER = 40 * 60 * 48_000 * FRAME_BYTES;

/**
 * Whether a recording this long can be decoded whole. Its size as a file says little: an hour is 1.4 GB of samples,
 * also from a 58 MB MP3, and a phone's browser ends the page over that. `rate`: what it is decoded at.
 */
export function roomToDecode(
  seconds: number,
  rate = 48_000,
  phone = typeof matchMedia === "function" &&
    matchMedia("(pointer: coarse)").matches,
): boolean {
  return seconds * rate * FRAME_BYTES <= (phone ? ROOM_PHONE : ROOM_COMPUTER);
}
