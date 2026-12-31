import { useEffect, useReducer, useRef, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { t } from "../../i18n";
import { describeAudioSession } from "../../services/sound/audio-session";
import { onLatencyChange } from "../../services/sound/latency";
import {
  currentOutput,
  isOutputSettled,
  onOutputChange,
  type OutputChange,
} from "../../services/sound/output-device";
import { Button, TryAgain } from "../../ui";
import type { SandboxController } from "../controller";
import {
  lastSoundCheckDetails,
  needsSoundCheck,
  skipSoundCheck,
  soundChecked,
  type SoundCheckDetails,
  type SoundCheckState,
} from "./sound-check";
import styles from "./SoundCheck.module.css";

const c = classes(styles);

/**
 * The automatic sound check (sound-check.ts), over the tool while it runs: what's happening, what to do if
 * the headphones can't be heard, and Skip. The tool starts by itself when it's done.
 */
export function SoundCheckCover({
  state,
  onSkip,
  onReady,
}: {
  state: SoundCheckState;
  onSkip: () => void;
  onReady: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => card.current?.focus({ preventScroll: true }), []);
  const holding = state.stage === "hold";
  const done = state.kind === "done";
  const title = done
    ? t("All set")
    : holding
      ? t("Hold one side to the microphone")
      : t("Checking your sound");
  return (
    <div className={c("cover")} data-testid="sound-check">
      <div
        ref={card}
        className={c("card")}
        role="group"
        aria-label={title}
        tabIndex={-1}
      >
        <div className={c("dots")} data-done={done || undefined} aria-hidden>
          <i />
          <i />
          <i />
        </div>
        <div role="status">
          <h2>{title}</h2>
          <p>
            {done
              ? holding
                ? t("Put your headphones back on.")
                : t("Your timing will be judged by what you really hear.")
              : holding
                ? t(
                    "On headphones, hold one side right against this device's microphone until this goes away. On speakers, turn the volume up.",
                  )
                : t(
                    "You'll hear a few chirps. Stay quiet for a few seconds: nothing to tap.",
                  )}
          </p>
        </div>
        {done ? (
          holding && (
            <Button
              variant="primary"
              onClick={onReady}
              data-testid="sound-check-ready"
            >
              {t("Start")}
            </Button>
          )
        ) : (
          <Button size="sm" onClick={onSkip} data-testid="sound-check-skip">
            {t("Skip")}
          </Button>
        )}
      </div>
    </div>
  );
}

const rounded = (value: unknown) =>
  typeof value === "number" ? Math.round(value * 1000) / 1000 : value;

/**
 * The details under a failed check, one fact per line, for a screenshot: the audio session (this page's
 * type, and in the iPhone app its category, options and route), the context, the microphone's settings as
 * the device applied them, and what was heard.
 */
export function soundCheckLines(
  details: SoundCheckDetails | null,
  session: Record<string, unknown>,
): string[] {
  const show = (value: unknown) =>
    typeof value === "object" ? JSON.stringify(value) : String(rounded(value));
  const lines = Object.entries(session).map(
    ([key, value]) => `${key}: ${show(value)}`,
  );
  if (!details) return [...lines, "No check yet."];
  const { track, ...facts } = details;
  return [
    ...lines,
    ...Object.entries(facts).map(([key, value]) => `${key}: ${show(value)}`),
    track ? `track: ${JSON.stringify(track)}` : "track: none",
  ];
}

/**
 * Under a tool that judges timing: one quiet line once it has been checked, a note when the check heard
 * nothing, and for tools that only take taps (so never open the microphone) an offer to check headphones,
 * which can play a quarter of a second late.
 */
export function SoundCheckBar({
  controller,
  hears,
  listening,
  failed,
  onClose,
}: {
  controller: () => SandboxController | null;
  /** The tool judges what the microphone hears, so the check runs by itself when it starts listening. */
  hears: boolean;
  listening: boolean;
  /** Why the last check measured nothing. */
  failed: string | null;
  onClose: () => void;
}) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [heard, setHeard] = useState(false);
  const [changed, setChanged] = useState(false);
  const [details, setDetails] = useState<string | null>(null);
  useEffect(() => {
    if (listening) setHeard(true);
  }, [listening]);
  useEffect(() => onLatencyChange(refresh), []);
  useEffect(() => {
    let known = currentOutput().identified;
    return onOutputChange((change: OutputChange) => {
      // The first look as the page opens, or a name the browser only now gives, isn't a change of headphones.
      if (
        isOutputSettled() &&
        (change === "maybe-device" || (change === "device" && known))
      )
        setChanged(true);
      known = currentOutput().identified;
      refresh();
    });
  }, []);
  useEffect(() => setDetails(null), [failed]);

  const check = () => {
    setChanged(false);
    onClose();
    controller()
      ?.checkSound()
      .catch(() => undefined);
  };

  async function showDetails() {
    const session = await describeAudioSession().catch(
      (error: Error) => ({ session: error.message }) as Record<string, unknown>,
    );
    setDetails(soundCheckLines(lastSoundCheckDetails(), session).join("\n"));
  }

  if (failed !== null)
    return (
      <div
        className={c("bar prompt")}
        role="alert"
        data-testid="sound-check-bar"
      >
        <span>
          {failed}{" "}
          {t(
            "Timing uses this device's own figures, which can be a little off.",
          )}
        </span>
        {details && (
          <pre className={c("details")} data-testid="sound-check-details">
            {details}
          </pre>
        )}
        <span className={c("actions")}>
          {/* It plays a sound, so only a press does it. */}
          <TryAgain size="sm" variant="primary" reads={false} onRetry={check} />
          {!details && (
            <Button size="sm" onClick={() => void showDetails()}>
              {t("Details")}
            </Button>
          )}
          <Button size="sm" onClick={onClose}>
            {t("Close")}
          </Button>
        </span>
      </div>
    );

  const output = currentOutput();
  if (hears) {
    // Nothing about the microphone until the tool has opened it: it may be taking taps instead.
    if (!heard) return null;
    return (
      <div className={c("bar quiet")} data-testid="sound-check-bar">
        <span>
          {soundChecked(output)
            ? t("Timing is set for these speakers or headphones.")
            : t("Timing hasn't been checked on these speakers or headphones.")}
        </span>
        <Button variant="link" data-testid="sound-check-again" onClick={check}>
          {soundChecked(output) ? t("Check again") : t("Check now")}
        </Button>
      </div>
    );
  }
  if (!needsSoundCheck(output) || !(output.kind === "bluetooth" || changed))
    return null;
  return (
    <div
      className={c("bar prompt")}
      role="status"
      data-testid="sound-check-bar"
    >
      <span>
        {output.kind === "bluetooth"
          ? t(
              "Bluetooth headphones play late, often by a quarter of a second. Check them once so your taps are judged fairly.",
            )
          : t(
              "New speakers or headphones? Check them once so your taps are judged fairly.",
            )}
      </span>
      <span className={c("actions")}>
        <Button
          size="sm"
          variant="primary"
          data-testid="sound-check-now"
          onClick={check}
        >
          {t("Check now")}
        </Button>
        <Button
          size="sm"
          data-testid="sound-check-later"
          onClick={() => {
            skipSoundCheck(output.key);
            setChanged(false);
            refresh();
          }}
        >
          {t("Not now")}
        </Button>
      </span>
    </div>
  );
}
