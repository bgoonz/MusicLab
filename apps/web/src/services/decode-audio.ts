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
