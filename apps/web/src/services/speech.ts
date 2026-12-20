/**
 * The browser's built-in speech recognizer (Chrome, Edge and Safari; not Firefox). Used by live lessons'
 * transcript (live/useTranscriber.ts) and by the mic on every AI prompt (ui/Dictation.tsx). It's free, but
 * Chrome sends the audio to Google's speech service; Safari recognizes on the device or with Apple.
 */

export interface RecognitionResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

export interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResult>;
}

export interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export type RecognitionConstructor = new () => Recognition;

export function recognizer(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechSupported = () => recognizer() !== null;

/** Adds spoken words after what is already in the box, with one space between. */
export function appendSpoken(before: string, spoken: string): string {
  const words = spoken.trim();
  if (!words) return before;
  if (!before.trim()) return words;
  return /\s$/.test(before) ? before + words : `${before} ${words}`;
}
