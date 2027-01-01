import { useEffect, useRef } from "react";
import { classes } from "../../app/interaction/classes";
import type { Devices } from "../call/useCall";
import { liveAudio } from "./audio";
import styles from "../Live.module.css";

const c = classes(styles);

/** Above this peak (about -20 dBFS) for a while, someone is talking or playing into the microphone. */
const LOUD = 0.1;
/** How long it has to stay loud before a muted person is told (a cough or a knock doesn't count). */
const LOUD_FOR_MS = 400;
/** How long the hint stays after the sound stops. */
const HINT_HOLD_MS = 4000;

/**
 * Your microphone's level, as a thin bar: proof the other person can hear you, and a guide to setting
 * an interface's gain (red when it clips). Drawn straight onto the element (no React state) while
 * the page is visible, from the lesson's shared audio context.
 *
 * It listens to a copy of the microphone track, so it still hears you while you're muted (muting
 * silences only the track the call sends). That's how `onMutedSound` can say "you're muted" when
 * someone starts talking or playing without unmuting. It's called only when the answer changes.
 */
export function LevelMeter({
  stream,
  muted = false,
  onMutedSound,
}: {
  stream: MediaStream | null;
  muted?: boolean;
  onMutedSound?: (sounding: boolean) => void;
}) {
  const bar = useRef<HTMLSpanElement>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const report = useRef(onMutedSound);
  report.current = onMutedSound;

  useEffect(() => {
    const track = stream?.getAudioTracks()[0];
    if (!track) return;
    const copy = track.clone();
    copy.enabled = true;
    const { context } = liveAudio();
    let source: MediaStreamAudioSourceNode;
    try {
      source = context.createMediaStreamSource(new MediaStream([copy]));
    } catch {
      // Firefox may refuse a microphone at another sample rate: a lesson without the bar, not no lesson.
      copy.stop();
      return;
    }
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    let frame = 0;
    let shown = -1;
    let loudSince = 0;
    let lastLoud = 0;
    let hinting = false;
    const hint = (on: boolean) => {
      if (on === hinting) return;
      hinting = on;
      report.current?.(on);
    };
    const tick = () => {
      frame = requestAnimationFrame(tick);
      analyser.getFloatTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v));
      // dB from -60 to 0 across the bar; only touch the DOM when it moves visibly. Muted shows no level.
      const level = mutedRef.current
        ? 0
        : Math.round(
            Math.max(
              0,
              Math.min(1, (20 * Math.log10(peak || 1e-6) + 60) / 60),
            ) * 50,
          ) / 50;
      if (level !== shown && bar.current) {
        shown = level;
        bar.current.style.transform = `scaleX(${level})`;
        bar.current.dataset.clip =
          !mutedRef.current && peak > 0.98 ? "true" : "false";
      }
      const now = performance.now();
      if (!mutedRef.current) {
        loudSince = 0;
        hint(false);
        return;
      }
      if (peak > LOUD) {
        loudSince ||= now;
        lastLoud = now;
        if (now - loudSince >= LOUD_FOR_MS) hint(true);
      } else {
        // Short gaps between words or notes don't reset the count.
        if (now - lastLoud > 250) loudSince = 0;
        if (now - lastLoud > HINT_HOLD_MS) hint(false);
      }
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      copy.stop();
      hint(false);
    };
  }, [stream]);

  return (
    <span className={c("level")} aria-hidden="true" data-testid="mic-level">
      <span ref={bar} />
    </span>
  );
}

export function DevicePicker({
  label,
  kind,
  devices,
  value,
  onChange,
}: {
  label: string;
  kind: keyof Devices;
  devices: Devices;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const list = devices[kind];
  if (!list.length) return null;
  const known = list.some((d) => d.deviceId === value);
  return (
    <label className={c("small")}>
      {label}
      <select
        data-help-private
        value={known ? (value ?? "") : ""}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">Default</option>
        {list
          .filter((d) => d.deviceId && d.deviceId !== "default")
          .map((d) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label}
            </option>
          ))}
      </select>
    </label>
  );
}
