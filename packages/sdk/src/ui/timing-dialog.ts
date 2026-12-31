/**
 * The measuring dialog behind lab.timing.measure() and <lab-timing>: twelve clicks, the musician
 * listening to the first four and tapping along with the other eight, in a modal <dialog> in the
 * tool's page. It only drives lab.timing.begin(); the maths and keeping the result are timing.ts's.
 */
import {
  TAP_CLICKS,
  TAP_LEAD_IN,
  type CalibrationResult,
  type OutputKind,
} from "../input/calibration";
import type { MeasureOptions, TapMeasurement, Timing } from "../timing/timing";
import { escapeHtml } from "./elements/shared";

/** How the copy names each output. */
export const KIND_PHRASES: Record<OutputKind, string> = {
  speaker: "this device's speaker",
  wired: "wired headphones",
  bluetooth: "Bluetooth headphones",
  unknown: "these speakers or headphones",
};

const CHOICES: [OutputKind, string][] = [
  ["speaker", "This device's speaker"],
  ["wired", "Wired headphones"],
  ["bluetooth", "Bluetooth headphones"],
];

const MODIFIERS = new Set([
  "Shift",
  "Control",
  "Alt",
  "AltGraph",
  "Meta",
  "OS",
  "CapsLock",
  "Fn",
  "FnLock",
  "NumLock",
  "ScrollLock",
]);

/** The measured offset as the musician reads it. */
export function describeOffset(ms: number, kind: OutputKind) {
  return ms <= 0
    ? `Measured: no delay to allow for on ${KIND_PHRASES[kind]}.`
    : `Measured: the sound reaches you about ${ms} ms late on ${KIND_PHRASES[kind]}. Beat lights and taps now allow for it.`;
}

let opened: Promise<CalibrationResult | null> | null = null;
let counter = 0;

/**
 * Open the dialog and run one measurement. Resolves with the last finished result (ok or not), or
 * null when it was closed before one finished. Only one is open at a time: a second call while one
 * is open gets the same promise.
 */
export function openTimingDialog(
  timing: Pick<Timing, "kind" | "begin">,
  doc: Document = document,
): Promise<CalibrationResult | null> {
  if (opened) return opened;
  opened = new Promise<CalibrationResult | null>((resolve) => {
    const id = `lab-timing-dialog-${++counter}`;
    const dialog = doc.createElement("dialog");
    dialog.className = "lab-timing-dialog";
    dialog.setAttribute("aria-labelledby", `${id}-title`);
    const body = doc.createElement("div");
    body.className = "lab-timing-dialog-body";
    dialog.append(body);

    let measurement: TapMeasurement | null = null;
    let last: CalibrationResult | null = null;
    let chosen: OutputKind | null = null;
    let closed = false;
    /** What was asked for while the sound is still starting, and whether Stop was pressed meanwhile. */
    let waiting: MeasureOptions | null = null;
    let stopped = false;
    const win = doc.defaultView ?? window;

    const button = (label: string, action: string, primary = false) =>
      `<button type="button" data-action="${action}"${primary ? ' class="lab-primary"' : ""}>${label}</button>`;
    const title = `<h2 id="${id}-title">Measure timing</h2>`;

    function intro(note = "") {
      const kind = timing.kind;
      const choose =
        kind === "unknown"
          ? `<fieldset class="lab-timing-kinds"><legend>Listening on</legend>${CHOICES.map(
              ([value, label]) =>
                `<label><input type="radio" name="${id}-kind" value="${value}"${chosen === value ? " checked" : ""} required /> ${label}</label>`,
            ).join("")}</fieldset>`
          : `<p>Measuring for ${KIND_PHRASES[kind]}.</p>`;
      body.innerHTML = `${title}
        <p>You'll hear 12 clicks. Listen to the first 4, then tap along with the other 8: tap the button or press any key.</p>
        ${choose}
        <p class="lab-timing-note lab-bad" role="alert"${note ? "" : " hidden"}>${escapeHtml(note)}</p>
        <div class="lab-timing-actions">${button("Start", "start", true)}${button("Cancel", "close")}</div>`;
      body
        .querySelectorAll<HTMLInputElement>('input[type="radio"]')
        .forEach((radio) =>
          radio.addEventListener("change", () => {
            chosen = radio.value as OutputKind;
          }),
        );
      const first = note
        ? body.querySelector<HTMLInputElement>('input[type="radio"]')
        : body.querySelector<HTMLButtonElement>('[data-action="start"]');
      first?.focus();
    }

    function running() {
      body.innerHTML = `${title}
        <p class="lab-timing-progress" aria-live="polite">Listen…</p>
        <button type="button" class="lab-timing-tap">Tap</button>
        <div class="lab-timing-actions">${button("Stop", "stop")}</div>`;
      const tap = body.querySelector<HTMLButtonElement>(".lab-timing-tap")!;
      // On press, not release: the tap is when the finger lands. (A click fires when it lifts.)
      let pressedAt = -Infinity;
      tap.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        pressedAt = performance.now();
        hit();
      });
      // A screen reader's press is a click alone (detail 0); some send a pointerdown with it, counted above.
      tap.addEventListener("click", (event) => {
        if (event.detail === 0 && performance.now() - pressedAt > 100) hit();
      });
      // Space has tapped already, as any key (onKey): letting go of it doesn't click as well.
      tap.addEventListener("keyup", (event) => {
        if (event.key === " ") event.preventDefault();
      });
      tap.focus();
    }

    function finished(result: CalibrationResult) {
      last = result;
      if (result.ok) {
        body.innerHTML = `${title}
          <p role="status">${escapeHtml(describeOffset(result.latencyMs, timing.kind))}</p>
          <div class="lab-timing-actions">${button("Done", "close", true)}${button("Measure again", "again")}</div>`;
      } else failed(result.message);
      body.querySelector<HTMLButtonElement>("button")?.focus();
    }

    function failed(message: string) {
      body.innerHTML = `${title}
        <p role="alert">${escapeHtml(message)}</p>
        <div class="lab-timing-actions">${button("Try again", "again", true)}${button("Close", "close")}</div>`;
      body.querySelector<HTMLButtonElement>("button")?.focus();
    }

    function hit() {
      if (!measurement) return;
      measurement.tap();
      const tap = body.querySelector<HTMLElement>(".lab-timing-tap");
      if (!tap) return;
      tap.classList.remove("hit");
      // Restart the flash on every tap.
      void tap.offsetWidth;
      tap.classList.add("hit");
    }

    async function start() {
      const asked = timing.kind === "unknown";
      if (asked && !chosen) {
        intro("Choose what you're listening on first.");
        return;
      }
      running();
      stopped = false;
      if (waiting) {
        // Stopped and started again before the sound was ready: the measurement on its way is the one.
        if (asked && chosen) waiting.kind = chosen;
        return;
      }
      let started: TapMeasurement;
      try {
        waiting = {
          ...(asked && chosen ? { kind: chosen } : {}),
          onClick(index, counts) {
            const progress = body.querySelector(".lab-timing-progress");
            if (!progress) return;
            progress.textContent = counts
              ? `Tap! ${index - TAP_LEAD_IN} of ${TAP_CLICKS}`
              : `Listen… ${index} of ${TAP_LEAD_IN}`;
          },
        };
        started = await timing.begin(waiting);
      } catch (error) {
        if (!closed && !stopped)
          failed(
            error instanceof Error && error.message
              ? error.message
              : "The sound couldn't start. Try again.",
          );
        return;
      } finally {
        waiting = null;
      }
      if (closed || stopped) {
        started.cancel();
        return;
      }
      measurement = started;
      try {
        const result = await started.done;
        if (measurement === started) measurement = null;
        if (!closed) finished(result);
      } catch {
        // Stopped: back to the start, nothing kept.
        if (measurement === started) measurement = null;
        if (!closed) intro();
      }
    }

    function finish() {
      if (closed) return;
      closed = true;
      measurement?.cancel();
      measurement = null;
      win.removeEventListener("keydown", onKey, true);
      if (dialog.open) {
        try {
          dialog.close();
        } catch {
          /* already closing */
        }
      }
      dialog.remove();
      resolve(last);
    }

    // While the clicks play, every key is a tap (but Enter and Space on Stop), and the tool's own
    // shortcuts (Space = Play) don't see it. Capturing on the window runs before any listener the tool added.
    function onKey(event: KeyboardEvent) {
      if (!measurement) return;
      if (event.key === "Tab" || event.key === "Escape") return;
      if (MODIFIERS.has(event.key)) return;
      event.stopImmediatePropagation();
      // On Stop, Enter and Space press it.
      if (
        [" ", "Enter"].includes(event.key) &&
        (event.target as Partial<Element> | null)?.closest?.(
          '[data-action="stop"]',
        )
      )
        return;
      event.preventDefault();
      if (!event.repeat) hit();
    }
    win.addEventListener("keydown", onKey, true);
    // Keys used inside the dialog (Enter on Start) never reach the tool's own listeners either.
    dialog.addEventListener("keydown", (event) => event.stopPropagation());

    body.addEventListener("click", (event) => {
      const action = (event.target as Element | null)
        ?.closest("[data-action]")
        ?.getAttribute("data-action");
      if (action === "start" || action === "again") {
        if (action === "again") intro();
        if (action === "start") void start();
        return;
      }
      if (action === "stop") {
        if (measurement) measurement.cancel();
        else {
          stopped = true;
          intro();
        }
      }
      if (action === "close") finish();
    });
    // The backdrop (the dialog itself, outside its body) and Escape close it.
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) finish();
    });
    dialog.addEventListener("close", finish);

    doc.body.append(dialog);
    try {
      dialog.showModal();
    } catch {
      dialog.setAttribute("open", "");
    }
    intro();
  }).finally(() => {
    opened = null;
  });
  return opened;
}
