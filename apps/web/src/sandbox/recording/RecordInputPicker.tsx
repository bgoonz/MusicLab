import { useEffect, useRef, useState } from "react";
import type { MicFailureReport } from "../../services/analytics/failures";
import { micProblem, micProblemKind } from "../../services/sound/mic-access";
import { isNoMicrophone } from "../../services/sound/raw-mic";
import { classes } from "../../app/interaction/classes";
import {
  DEFAULT_RECORD_INPUT,
  listRecordInputs,
  loadRecordInput,
  openRecordInput,
  saveRecordInput,
  type OpenInput,
  type RecordInput,
} from "../../services/sound/record-input";
import { t, tn } from "../../i18n";
import { Sentence } from "../../app/text/RichText";
import { Field } from "../../ui";
import styles from "./RecordInputPicker.module.css";
import { InputCheck } from "./input-check";

const c = classes(styles);

/** Tools that record takes (lab.takes.record) get the input picker under them. */
export const recordsTakes = (html: string) =>
  /\blab\.takes\.record\b/.test(html);

/** The inputs to choose from: a chosen one that is unplugged stays in the list, so another can be chosen instead. */
export function inputOptions(
  devices: readonly { id: string; label: string }[],
  input: Pick<RecordInput, "deviceId" | "label">,
): { id: string; label: string }[] {
  const { deviceId: id, label: name } = input;
  if (!id || devices.some((device) => device.id === id)) return [...devices];
  return [...devices, { id, label: t("{name} (not connected)", { name }) }];
}

const CHECK_MS = 60_000;
const CHANNELS = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * Under a tool that records takes: which input they're recorded from (a microphone, or one input of
 * an audio interface for a guitar), with a level check to set the gain. The choice is kept on this
 * device. Collapsed to one line until opened.
 */
export function RecordInputPicker({
  busy,
  onMicError,
}: {
  busy: boolean;
  /** A microphone that couldn't be opened here, for the tool run's failure count. */
  onMicError?: MicFailureReport;
}) {
  const [input, setInput] = useState<RecordInput>(loadRecordInput);
  const [devices, setDevices] = useState<
    { id: string; label: string }[] | null
  >(null);
  const [checking, setChecking] = useState(false);
  const [opening, setOpening] = useState(false);
  const [level, setLevel] = useState(0);
  const [channels, setChannels] = useState(0);
  const [error, setError] = useState("");
  // One input at a time; one that opens after Stop (or after the panel closed) is shut at once.
  const open = useRef(new InputCheck<OpenInput>());

  const stopCheck = () => {
    open.current.stop();
    setChecking(false);
    setOpening(false);
    setLevel(0);
  };
  useEffect(() => stopCheck, []);
  // A take needs the input: the check lets it go.
  useEffect(() => {
    if (busy) stopCheck();
  }, [busy]);
  useEffect(() => {
    if (!checking) return;
    let frame = 0;
    const started = performance.now();
    const loop = () => {
      const input = open.current.current;
      if (!input) return;
      if (performance.now() - started > CHECK_MS) return stopCheck();
      setLevel(input.level());
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [checking]);
  // Labels are known once the microphone was allowed; list quietly when it already is.
  useEffect(() => {
    listRecordInputs(false).then(
      (list) => {
        if (list.some((d) => d.label && !/^Input \d+$/.test(d.label)))
          setDevices(list);
      },
      () => {},
    );
  }, []);

  const choose = (next: RecordInput) => {
    stopCheck();
    setError("");
    setInput(next);
    saveRecordInput(next);
    setChannels(0);
  };
  const problem = (e: unknown) => {
    // A missing input here is the chosen one, unplugged: say so rather than "no microphone".
    const kind = micProblemKind(e);
    setError(
      kind === "missing" || kind === "unavailable"
        ? t(
            "That input isn't connected. Choose another one (or the built-in microphone) and try again.",
          )
        : isNoMicrophone(e)
          ? (e as Error).message
          : micProblem(e).text,
    );
  };
  const showInputs = async () => {
    setError("");
    try {
      setDevices(await listRecordInputs(true, onMicError));
    } catch (e) {
      problem(e);
    }
  };
  const check = async () => {
    setError("");
    if (checking) return stopCheck();
    if (open.current.opening) return;
    setOpening(true);
    try {
      const opened = await open.current.start(() =>
        openRecordInput(input, { meter: true, onMicError }),
      );
      // Stopped, or the panel closed, while the browser asked: nothing is left open.
      if (!opened) return;
      setOpening(false);
      setChannels(opened.channels);
      setChecking(true);
      if (!devices) listRecordInputs(false).then(setDevices, () => {});
    } catch (e) {
      setOpening(false);
      problem(e);
    }
  };

  const summary = `${input.deviceId ? input.label : t("Default microphone")}${input.channel ? ` · ${t("input {number}", { number: input.channel })}` : ""}`;
  const missing = input.channel > 0 && channels > 0 && input.channel > channels;
  return (
    <details className={c("record-input")} data-testid="record-input">
      <summary>
        <Sentence
          text={t("Recording from {input}")}
          input={<strong>{summary}</strong>}
        />
      </summary>
      <p className={c("muted")}>
        {t(
          "Takes are recorded from this input. For a guitar, choose your audio interface and the input it's plugged into.",
        )}
      </p>
      <div className={c("row")}>
        {devices ? (
          <Field label={t("Input device")}>
            <select
              value={input.deviceId}
              disabled={busy}
              onChange={(event) => {
                const device = devices.find((d) => d.id === event.target.value);
                choose({
                  ...input,
                  deviceId: device?.id ?? "",
                  label: device?.label ?? DEFAULT_RECORD_INPUT.label,
                });
              }}
            >
              <option value="">{t("Default microphone")}</option>
              {inputOptions(devices, input).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <button
            type="button"
            onClick={() => void showInputs()}
            disabled={busy}
          >
            {t("Show inputs")}
          </button>
        )}
        <Field label={t("Input channel")}>
          <select
            value={input.channel}
            disabled={busy}
            onChange={(event) =>
              choose({ ...input, channel: Number(event.target.value) })
            }
          >
            <option value={0}>{t("All inputs, mixed")}</option>
            {CHANNELS.map((n) => (
              <option key={n} value={n}>
                {t("Input {number}", { number: n })}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className={c("row")}>
        <button
          type="button"
          onClick={() => void check()}
          disabled={busy || opening}
          aria-pressed={checking}
        >
          {checking ? t("Stop checking") : t("Check input")}
        </button>
        <meter
          className={c("meter")}
          min={0}
          max={1}
          low={0.25}
          high={0.9}
          optimum={0.5}
          value={level}
          aria-label={t("Input level")}
          data-testid="record-input-level"
        />
      </div>
      <p className={c("muted")} role="status">
        {missing
          ? tn(
              channels,
              "This input has {count} channel, so input {input} isn't there: all inputs are mixed instead.",
              "This input has {count} channels, so input {input} isn't there: all inputs are mixed instead.",
              { count: channels, input: input.channel },
            )
          : checking && level >= 0.95
            ? t("Too loud: turn down the gain on the interface.")
            : checking
              ? t(
                  "Play a few notes: set the gain so the bar moves well but doesn't reach the end.",
                )
              : ""}
      </p>
      {error && (
        <p className={c("error input-error")} role="alert">
          {error}
        </p>
      )}
    </details>
  );
}
