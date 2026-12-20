import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "../app/icons";
import { t } from "../i18n";
import { IS_NATIVE } from "../platform";
import { appendSpoken, recognizer, type Recognition } from "../services/speech";

/**
 * Say it instead of typing it (Bryan, 19 December: a mic on every place people talk to the AI). The words
 * appear in the box as they are spoken, after anything already typed; press again (or pause) to stop.
 * Hidden where the browser has no recognizer (Firefox) and in the phone apps, whose iOS build has no
 * speech permission string (asking without one quits the app).
 */
export const dictationAvailable = () => !IS_NATIVE && recognizer() !== null;

type DictationProps = {
  /** The box's text now. */
  value: string;
  /** Sets the box's text: what was there when the mic started, then the words heard so far. */
  onChange: (text: string) => void;
  /** What the box is for, for the button's label ("Speak your request"). */
  label?: string;
  disabled?: boolean;
  className?: string;
};

export function MicButton({
  value,
  onChange,
  label,
  disabled,
  className,
}: DictationProps) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<Recognition | null>(null);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  // Stop listening when the box goes away (a page change, a dialog closes).
  useEffect(() => () => current.current?.abort(), []);
  useEffect(() => {
    if (disabled) current.current?.stop();
  }, [disabled]);

  if (!dictationAvailable()) return null;

  const stop = () => current.current?.stop();
  const start = () => {
    const Recognizer = recognizer();
    if (!Recognizer) return;
    const before = latest.current.value;
    const recognition = new Recognizer();
    current.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || "en-US";
    recognition.onresult = (event) => {
      // In one continuous session `results` holds every phrase so far, finished or not.
      let heard = "";
      for (let i = 0; i < event.results.length; i++)
        heard += ` ${event.results[i]![0].transcript}`;
      latest.current.onChange(appendSpoken(before, heard.replace(/\s+/g, " ")));
    };
    recognition.onerror = (event) => {
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      )
        setError(
          t("Allow the microphone for this site to speak instead of typing."),
        );
      else if (event.error === "audio-capture")
        setError(t("No microphone was found."));
      else if (event.error === "network")
        setError(t("Speech needs an internet connection in this browser."));
      else if (event.error !== "no-speech" && event.error !== "aborted")
        setError(t("Couldn't hear that. Try again."));
    };
    recognition.onend = () => {
      if (current.current === recognition) current.current = null;
      setListening(false);
    };
    try {
      recognition.start();
      setError("");
      setListening(true);
    } catch {
      current.current = null;
      setError(t("Couldn't start the microphone. Try again."));
    }
  };

  const name = listening
    ? t("Stop listening")
    : (label ?? t("Speak instead of typing"));
  return (
    <>
      <button
        type="button"
        className={[
          "icon-button mic-button",
          listening && "listening",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        data-testid="mic-button"
        aria-label={name}
        aria-pressed={listening}
        title={name}
        disabled={disabled && !listening}
        onClick={listening ? stop : start}
      >
        <Icon name="mic" size={20} />
      </button>
      {error && (
        <span className="mic-error small" role="status">
          {error}
        </span>
      )}
    </>
  );
}

/**
 * A text box with the mic in its bottom-right corner. The box is the only child:
 *
 * <Dictation value={text} onChange={setText}><textarea value={text} … /></Dictation>
 */
export function Dictation({
  children,
  ...mic
}: DictationProps & { children: ReactNode }) {
  if (!dictationAvailable()) return <>{children}</>;
  return (
    <div className={["dictation", mic.className].filter(Boolean).join(" ")}>
      {children}
      <MicButton {...mic} className={undefined} />
    </div>
  );
}
