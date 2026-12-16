import { useEffect, useReducer, useState } from "react";
import type { OutputKind } from "@practice-lab/sdk/calibration";
import type { SandboxController } from "./controller";
import {
  OUTPUT_KIND_PHRASES,
  chooseOutputKind,
  currentOutput,
  isOutputSettled,
  loadOutputOffset,
  onOutputChange,
  whenOutputSettled,
  type OutputDevice,
} from "../services/output-device";
import { classes } from "../app/classes";
import { Button } from "../ui";
// The same bar as the microphone's timing notice, under the tool.
import styles from "./MicTiming.module.css";

const c = classes(styles);
const LATER = "practice-lab:output-timing-later";
const MAX_LATER = 24;

/** The outputs the musician said "Not now" to, newest last. */
function loadLater(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LATER) ?? "[]") as unknown;
    return Array.isArray(raw)
      ? raw.filter((key): key is string => typeof key === "string")
      : [];
  } catch {
    return [];
  }
}

function saveLater(keys: string[]) {
  try {
    localStorage.setItem(LATER, JSON.stringify(keys.slice(-MAX_LATER)));
  } catch {
    /* asked again next visit */
  }
}

/** The output's name where the app knows it (only the app shows it; tools never get it), else its kind. */
const nameOf = (output: OutputDevice) =>
  output.label ?? OUTPUT_KIND_PHRASES[output.kind];

const KIND_BUTTONS: [Exclude<OutputKind, "unknown">, string][] = [
  ["speaker", "Speaker"],
  ["wired", "Wired"],
  ["bluetooth", "Bluetooth"],
];

/**
 * Short notices about the speakers or headphones, under a tool that judges timing. Each output plays
 * late by its own amount (Bluetooth headphones often by 150 to 250 ms); the tool measures it in its
 * Advanced settings (<lab-timing>) and the app keeps one measurement per output
 * (services/output-device.ts). This bar only says when the output changed, offers to measure, and
 * asks what the musician is listening on where the browser can't tell. Detail lives in Settings.
 */
export function OutputTiming({
  controller,
}: {
  controller: () => SandboxController | null;
}) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  // (a) The app can't see the output and devices changed: ask what they're listening on now.
  const [asking, setAsking] = useState(false);
  // (b) The output that changed during this visit, until the notice is answered.
  const [changed, setChanged] = useState<string | null>(null);
  const [later, setLater] = useState(loadLater);
  // Outputs whose prompt was answered this visit ("Measure"), so it doesn't come straight back.
  const [answered, setAnswered] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    const stop = onOutputChange((change) => {
      // The first look as the page opens isn't a change the musician made.
      if (isOutputSettled()) {
        if (change === "maybe-device") setAsking(true);
        else if (change === "device") {
          setAsking(false);
          setChanged(currentOutput().key);
        }
      }
      refresh();
    });
    void whenOutputSettled().then(() => {
      if (live) refresh();
    });
    return () => {
      live = false;
      stop();
    };
  }, []);

  const output = currentOutput();
  const stored = loadOutputOffset(output.key);

  function measure() {
    controller()?.measureOutput();
    setAnswered((keys) => [...keys, output.key]);
    setChanged(null);
  }

  function notNow() {
    const keys = [...later.filter((key) => key !== output.key), output.key];
    saveLater(keys);
    setLater(keys);
    setChanged(null);
  }

  if (asking) {
    return (
      <div
        className={c("mic-timing prompt")}
        role="status"
        data-testid="output-timing"
      >
        <span>
          Changed speakers or headphones? Timing is measured for each. Now
          listening on:
        </span>
        <span className={c("actions")}>
          {KIND_BUTTONS.map(([kind, label]) => (
            <Button
              key={kind}
              size="sm"
              data-testid={`output-kind-${kind}`}
              onClick={() => {
                setAsking(false);
                chooseOutputKind(kind);
              }}
            >
              {label}
            </Button>
          ))}
          <Button
            size="sm"
            data-testid="output-no-change"
            onClick={() => setAsking(false)}
          >
            No change
          </Button>
        </span>
      </div>
    );
  }

  if (changed === output.key) {
    if (stored)
      return (
        <div
          className={c("mic-timing quiet")}
          role="status"
          data-testid="output-timing"
        >
          <span>
            Sound output changed to {nameOf(output)}. Using its measured timing
            ({stored.offsetMs} ms).
          </span>
          <Button
            variant="link"
            data-testid="output-dismiss"
            onClick={() => setChanged(null)}
          >
            Dismiss
          </Button>
        </div>
      );
    return (
      <div
        className={c("mic-timing prompt")}
        role="status"
        data-testid="output-timing"
      >
        <span>
          Sound output changed to {nameOf(output)}. Measure its timing (10
          seconds) so your playing is judged fairly.
        </span>
        <span className={c("actions")}>
          <Button
            size="sm"
            variant="primary"
            data-testid="output-measure"
            onClick={measure}
          >
            Measure
          </Button>
          <Button size="sm" data-testid="output-later" onClick={notNow}>
            Not now
          </Button>
        </span>
      </div>
    );
  }

  if (
    output.kind === "bluetooth" &&
    !stored &&
    !later.includes(output.key) &&
    !answered.includes(output.key)
  ) {
    return (
      <div
        className={c("mic-timing prompt")}
        role="status"
        data-testid="output-timing"
      >
        <span>
          Bluetooth headphones delay the sound, often by 150 to 250 ms. Measure
          once (10 seconds) so your timing is judged fairly.
        </span>
        <span className={c("actions")}>
          <Button
            size="sm"
            variant="primary"
            data-testid="output-measure"
            onClick={measure}
          >
            Measure
          </Button>
          <Button size="sm" data-testid="output-later" onClick={notNow}>
            Not now
          </Button>
        </span>
      </div>
    );
  }

  if (
    !output.identified &&
    (output.kind === "wired" || output.kind === "bluetooth") &&
    stored
  ) {
    return (
      <div
        className={c("mic-timing quiet")}
        role="status"
        data-testid="output-timing"
      >
        <span>
          Timing set for {OUTPUT_KIND_PHRASES[output.kind]} ({stored.offsetMs}{" "}
          ms).
        </span>
        <Button
          variant="link"
          data-testid="output-change"
          onClick={() => setAsking(true)}
        >
          Change
        </Button>
      </div>
    );
  }

  return null;
}
