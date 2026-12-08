import { useEffect, useRef, useState } from "react";

/**
 * Live speech-to-text for this side of the call, using the browser's built-in recognizer (Chrome,
 * Edge and Safari; not Firefox). Each person transcribes their own microphone, so every phrase
 * already knows who said it. It's free, but Chrome sends the audio to Google's speech service.
 */

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResult>;
}

interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  abort(): void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type RecognitionConstructor = new () => Recognition;

function recognizer(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechSupported = () => recognizer() !== null;

/** Transcribes while `enabled`, calling `onPhrase` with each finished phrase. */
export function useTranscriber(
  enabled: boolean,
  onPhrase: (text: string) => void,
  lang?: string,
) {
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const phrase = useRef(onPhrase);
  phrase.current = onPhrase;

  useEffect(() => {
    const Recognizer = recognizer();
    if (!enabled || !Recognizer) return;
    let stopped = false;
    let failures = 0;
    let current: Recognition | null = null;
    let restart: ReturnType<typeof setTimeout> | undefined;

    const start = () => {
      if (stopped) return;
      const recognition = new Recognizer();
      current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = lang || navigator.language || "en-US";
      recognition.onresult = (event) => {
        failures = 0;
        let partial = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i]!;
          const text = result[0].transcript.trim();
          if (result.isFinal) {
            if (text) phrase.current(text);
          } else partial += ` ${text}`;
        }
        setInterim(partial.trim());
      };
      recognition.onerror = (event) => {
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          stopped = true;
          setError(
            "The browser blocked speech recognition. Allow the microphone for this site to get a transcript.",
          );
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          failures++;
          setError(`Transcription paused (${event.error}). Retrying…`);
        }
      };
      recognition.onend = () => {
        setListening(false);
        setInterim("");
        if (stopped) return;
        if (failures >= 5) {
          setError(
            "Transcription stopped after repeated errors. Turn it off and on to try again.",
          );
          return;
        }
        // Chrome ends a session after a pause or about a minute; start the next one.
        restart = setTimeout(start, failures ? 1000 * failures : 250);
      };
      try {
        recognition.start();
        setListening(true);
        setError("");
      } catch {
        failures++;
        restart = setTimeout(start, 1000);
      }
    };

    start();
    return () => {
      stopped = true;
      clearTimeout(restart);
      current?.abort();
      setListening(false);
      setInterim("");
    };
  }, [enabled, lang]);

  return { supported: speechSupported(), listening, interim, error };
}
