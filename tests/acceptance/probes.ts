import {
  expect,
  type Frame,
  type FrameLocator,
  type Page,
} from "@playwright/test";
import { errorLines } from "../../scripts/bench/bench-score";
import { openCode, status, toolFrame } from "../e2e/helpers";
import { chordPitches, midiOf, pc } from "./music";

export { chordPitches, midiOf };

/**
 * Browser probes for the acceptance corpus (corpus.json, Investigation 03). A probe loads a tool's
 * file into the Workshop's sandbox, as a musician's own tool, and checks that it starts, does its
 * primary practice interaction and stops cleanly. Probes watch the tool through the SDK, not its
 * markup: lab.sound and lab.clock calls are recorded in the tool frame, MIDI is stubbed, saved data is
 * read back with lab.load(). So they work on any tool, AI-built or hand-written, not just templates.
 *
 * A check is `pass: true`, `false`, or `null` when the tool gives the probe nothing to judge it by
 * (coverage, reported as such; a musical reviewer covers it, see corpus.json `reviewer`).
 */

export interface Check {
  id: string;
  pass: boolean | null;
  note: string;
}

export interface ProbeResult {
  checks: Check[];
  /** Ids of the checks that failed. Empty means the tool passed every check the probe could make. */
  fails: string[];
  errors: string[];
}

export type Expect = Record<string, unknown>;

/** Recorded in the tool frame by SPY. */
interface Recorded {
  sounds: {
    m: string;
    t: number;
    pitch: unknown;
    /** Given a time of its own, not "now". */
    planned: boolean;
    wall: number;
  }[];
  beats: {
    bar: number;
    beat: number;
    time: number;
    countingIn: boolean;
    bpm: number;
    writtenBpm: number;
    pass: number;
    wall: number;
  }[];
  clock: { ev: "start" | "stop"; wall: number }[];
}

/** Wraps lab.sound's sounding methods and listens to the clock, in the tool frame. Idempotent. */
const SPY = `(() => {
  if (window.__acc) return true;
  if (!window.lab) return false;
  const acc = (window.__acc = { sounds: [], beats: [], clock: [] });
  const s = lab.sound;
  const at = { click: 0, note: 2, notes: 2, chord: 2, drum: 1 };
  for (const m of ["click", "note", "notes", "chord", "drum", "sequence", "drone", "hold"]) {
    const f = s[m];
    if (typeof f !== "function") continue;
    s[m] = function (...a) {
      let t = m in at ? a[at[m]] : m === "sequence" ? a[1] && a[1].time : undefined;
      // Planned: given a time of its own (lab.clock's callbacks and look-ahead code do), not just "now".
      const now = lab.clock.now();
      const planned = typeof t === "number" && Math.abs(t - now) > 0.0005;
      if (typeof t !== "number") t = now;
      let pitch = ["note", "notes", "chord", "hold", "drone"].includes(m) ? a[0] : null;
      try { pitch = JSON.parse(JSON.stringify(pitch)); } catch { pitch = null; }
      acc.sounds.push({ m, t, pitch, planned, wall: performance.now() });
      return f.apply(this, a);
    };
  }
  lab.clock.onBeat((e) => acc.beats.push({
    bar: e.bar, beat: e.beat, time: e.time, countingIn: !!e.countingIn, bpm: e.bpm,
    writtenBpm: e.writtenBpm ?? e.bpm, pass: e.pass ?? 0, wall: performance.now(),
  }), { duringCountIn: true });
  lab.clock.on("start", () => acc.clock.push({ ev: "start", wall: performance.now() }));
  lab.clock.on("stop", () => acc.clock.push({ ev: "stop", wall: performance.now() }));
  return true;
})()`;

/** A browser with Web MIDI and no device plugged in; notes come from `midiKey`. Before page load. */
export async function stubMidi(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => ({
        inputs: new Map(),
        outputs: new Map(),
        onstatechange: null,
        addEventListener() {},
        removeEventListener() {},
      }),
    });
  });
}

export class Probe {
  readonly checks: Check[] = [];
  readonly ui: FrameLocator;
  /** Start was pressed and turned into something else (Stop, say), though nothing ran or sounded. */
  startChanged = false;

  constructor(readonly page: Page) {
    this.ui = toolFrame(page);
  }

  /** The tool's frame (the sandbox's run page). */
  frame(): Frame {
    const frame = this.page.frames().find((f) => f.url().includes("/run"));
    if (!frame) throw new Error("No sandbox frame.");
    return frame;
  }

  check(id: string, pass: boolean | null, note: string) {
    this.checks.push({ id, pass, note });
  }

  async eval<T>(script: string): Promise<T> {
    return (await this.frame().evaluate(script)) as T;
  }

  async spy() {
    await expect
      .poll(() => this.eval<boolean>(SPY), { timeout: 10_000 })
      .toBe(true);
  }

  recorded() {
    return this.eval<Recorded>("window.__acc");
  }

  running() {
    return this.eval<boolean>("lab.clock.running");
  }

  /** Errors the Workshop's console shows for this run (the same lines automatic fixes send). */
  async errors() {
    // The level is in the line's class, not its text: a plain warning isn't an error (useToolRun.ts).
    const lines = await this.page
      .getByTestId("console")
      .locator("li")
      .evaluateAll((items) =>
        items.map((li) => ({
          level: /error/.test(li.className)
            ? "error"
            : /warn/.test(li.className)
              ? "warn"
              : "other",
          text: li.textContent ?? "",
        })),
      );
    return errorLines(lines);
  }

  /**
   * The audio clock moves: sound can be heard. Asking for a sound (what `start` sees) doesn't show that,
   * because the clock stands still until the browser starts the audio.
   */
  async audioRuns() {
    const before = await this.eval<number>("lab.clock.now()");
    return expect
      .poll(() => this.eval<number>("lab.clock.now()"), { timeout: 2_000 })
      .toBeGreaterThan(before)
      .then(
        () => true,
        () => false,
      );
  }

  /** The control that starts practice: the SDK's play button, else a Start/Play-like button. */
  async startControl() {
    for (const locator of [
      this.ui.locator("lab-play-button button"),
      // "Start" itself before a longer name: "Play it" can be a mode, not the start.
      this.ui.getByRole("button", { name: /^\W*(start|play|begin|go)\W*$/i }),
      this.ui.getByRole("button", { name: /^(start|play|begin|go)\b/i }),
      this.ui.getByRole("button", { name: /\b(start|play)\b/i }),
      this.ui.getByRole("button", { name: /^(listen|tune)\b/i }),
    ])
      if (await locator.count()) return locator.first();
    return null;
  }

  async stopControl() {
    for (const locator of [
      this.ui.locator("lab-play-button button"),
      this.ui.getByRole("button", { name: /^(stop|pause)\b/i }),
      this.ui.getByRole("button", { name: /\b(stop|pause)\b/i }),
    ])
      if (await locator.count()) return locator.first();
    return this.startControl();
  }

  /** Press a control the way a musician does (a key press: the frame may resize as it draws). */
  async press(
    control: NonNullable<Awaited<ReturnType<Probe["startControl"]>>>,
  ) {
    await control.focus();
    await control.press("Enter");
  }

  /**
   * Start practice and see the clock run or a sound play. Records the "start" check; returns whether
   * it started. A tool with no start control fails here.
   */
  async start(label = "start") {
    const control = await this.startControl();
    if (!control) {
      this.check(label, false, "No Start or Play control.");
      return false;
    }
    const before = (await this.recorded()).sounds.length;
    // Audio sometimes fails to start on the first press on a busy machine: press once more.
    for (let attempt = 0; attempt < 2; attempt++) {
      // A microphone tool's Start becomes Stop without a sound: there is nothing left to press.
      if (attempt && !(await control.count())) {
        this.startChanged = true;
        break;
      }
      await this.press(control);
      const ok = await expect
        .poll(
          async () =>
            (await this.running()) ||
            (await this.recorded()).sounds.length > before,
          { timeout: 4_000 },
        )
        .toBe(true)
        .then(
          () => true,
          () => false,
        );
      if (ok) {
        this.check(label, true, "The clock ran or a sound played after Start.");
        return true;
      }
    }
    this.check(
      label,
      false,
      "Nothing ran or sounded within 4 s of Start (twice).",
    );
    return false;
  }

  /** Stop, then check the clock stopped and no sound was asked for after it. */
  async stop(label = "stop") {
    if (!(await this.running())) {
      this.check(
        label,
        null,
        "The clock wasn't running, so there was nothing to stop.",
      );
      return;
    }
    const control = await this.stopControl();
    if (!control) {
      this.check(label, false, "No Stop control.");
      return;
    }
    await this.press(control);
    const stopped = await expect
      .poll(() => this.running(), { timeout: 2_000 })
      .toBe(false)
      .then(
        () => true,
        () => false,
      );
    if (!stopped) {
      this.check(label, false, "The clock still ran 2 s after Stop.");
      return;
    }
    const at = await this.eval<number>("performance.now()");
    await this.page.waitForTimeout(1_500);
    const late = (await this.recorded()).sounds.filter(
      (s) => s.wall > at + 300,
    );
    this.check(
      label,
      late.length === 0,
      late.length
        ? `${late.length} sound(s) were asked for after Stop.`
        : "The clock stopped and nothing sounded after Stop.",
    );
  }

  /** Errors since the tool loaded, as a check. */
  async noErrors(label = "errors") {
    const errors = await this.errors();
    this.check(
      label,
      errors.length === 0,
      errors.length
        ? `${errors.length} error line(s) in the console.`
        : "No errors.",
    );
    return errors;
  }

  async result(): Promise<ProbeResult> {
    const errors = await this.errors().catch(() => []);
    return {
      checks: this.checks,
      fails: [
        ...new Set(
          this.checks.filter((c) => c.pass === false).map((c) => c.id),
        ),
      ],
      errors,
    };
  }
}

/** The Workshop refused the file (bad manifest, too big): the tool can't start at all. */
export class LoadError extends Error {}

/** Paste a tool file into a fresh Workshop and run it (saved as one of your tools on this device). */
export async function loadTool(page: Page, source: string) {
  await page.goto("/new?code");
  await openCode(page);
  await page.getByTestId("source").fill(source);
  await page.getByTestId("run").click();
  // A file the app refuses (bad manifest, too big) shows an alert instead of running.
  const refused = page.getByRole("alert");
  await expect(status(page).or(refused).first()).toBeVisible({
    timeout: 20_000,
  });
  if (!(await status(page).count()))
    throw new LoadError((await refused.first().textContent()) ?? "Refused.");
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  // The paste is saved as a tool: wait until the address names it, so a reload opens it again.
  await expect(page).toHaveURL(/\/t\/[^/]+\/edit/, { timeout: 10_000 });
  const probe = new Probe(page);
  await probe.spy();
  return probe;
}

/** Reload the Workshop (the saved tool runs again) and spy again. */
export async function reload(probe: Probe) {
  await probe.page.reload();
  await expect(status(probe.page)).toHaveText("running", { timeout: 20_000 });
  await openCode(probe.page);
  await probe.spy();
}

// --- Music helpers (music.ts) ------------------------------------------------------------------

/** Every pitch a recorded sound asked for, as MIDI numbers (frequencies skipped). */
export function pitchesOf(sounds: Recorded["sounds"]): number[] {
  const out: number[] = [];
  const add = (p: unknown) => {
    if (Array.isArray(p)) return p.forEach(add);
    if (typeof p === "number" && p >= 0 && p < 128) out.push(p);
    if (typeof p === "string") {
      const midi = midiOf(p);
      if (midi !== null) out.push(midi);
    }
  };
  for (const s of sounds)
    if (s.m === "chord" && typeof s.pitch === "string")
      out.push(...(chordPitches(s.pitch) ?? []));
    else add(s.pitch);
  return out;
}

function keyCheck(
  probe: Probe,
  sounds: Recorded["sounds"],
  names: string[] | undefined,
) {
  if (!names) return;
  const allowed = new Set(names.map((n) => pc(midiOf(n)!)));
  const pitches = pitchesOf(sounds);
  if (!pitches.length) {
    probe.check("key", null, "No pitched notes were played to check the key.");
    return;
  }
  const outside = pitches.filter((p) => !allowed.has(pc(p)));
  probe.check(
    "key",
    outside.length === 0,
    outside.length
      ? `${outside.length} of ${pitches.length} notes are outside the requested key.`
      : `All ${pitches.length} notes are in the requested key.`,
  );
}

/** Bar → audible, from the recorded beats and sounds (bars after any count-in). */
function audibleBars(rec: Recorded) {
  const starts = new Map<number, number>();
  for (const b of rec.beats)
    if (!b.countingIn && b.beat === 0 && !starts.has(b.bar))
      starts.set(b.bar, b.time);
  const bars = [...starts.keys()].sort((a, b) => a - b);
  const audible = new Map<number, boolean>();
  bars.forEach((bar, i) => {
    const from = starts.get(bar)! - 0.01;
    const next = bars[i + 1];
    const to = next === undefined ? Infinity : starts.get(next)! - 0.01;
    audible.set(
      bar,
      rec.sounds.some((s) => s.t >= from && s.t < to),
    );
  });
  return { bars, audible };
}

async function waitForBar(probe: Probe, bar: number, seconds: number) {
  return expect
    .poll(
      async () =>
        (await probe.recorded()).beats.some(
          (b) => !b.countingIn && b.bar >= bar,
        ),
      { timeout: seconds * 1000, intervals: [250] },
    )
    .toBe(true)
    .then(
      () => true,
      () => false,
    );
}

function tempoCheck(probe: Probe, rec: Recorded, bpm: unknown) {
  if (typeof bpm !== "number") return;
  const beat = rec.beats.find((b) => !b.countingIn);
  if (!beat) {
    probe.check("tempo", null, "No beat was heard to read the tempo.");
    return;
  }
  probe.check(
    "tempo",
    Math.abs(beat.writtenBpm - bpm) <= 1,
    `Written tempo ${Math.round(beat.writtenBpm)} BPM; asked for ${bpm}.`,
  );
}

function countInCheck(probe: Probe, rec: Recorded, bars: unknown) {
  if (typeof bars !== "number") return;
  const counted = new Set(
    rec.beats.filter((b) => b.countingIn).map((b) => b.bar),
  ).size;
  probe.check(
    "count-in",
    counted === bars,
    `${counted} bar(s) of count-in; asked for ${bars}.`,
  );
}

/** Play the clock at double speed, so a probe hears more bars in less time. Written tempo is kept. */
const FAST = "lab.clock.speed = 2";

/**
 * On a phone-width page: the tool's page doesn't scroll sideways and its start control is on screen.
 * Recorded as `fits`; desktop runs skip it, so their results stay comparable with corpus v1's.
 */
export async function fitsCheck(probe: Probe) {
  const width = probe.page.viewportSize()?.width ?? 1280;
  if (width >= 600) return;
  const over = await probe.eval<number>(
    "Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth",
  );
  const control = await probe.startControl();
  const box = control ? await control.boundingBox() : null;
  const reachable =
    !control || (box !== null && box.x + box.width <= width + 1);
  probe.check(
    "fits",
    over <= 1 && reachable,
    over > 1
      ? `The tool's page is ${over}px wider than the ${width}px screen.`
      : reachable
        ? `Fits a ${width}px screen.`
        : "The start control is off the side of the screen.",
  );
}

/**
 * A microphone that hears a steady tone (`hz`), for the app page, where `lab.mic` listens. Silent:
 * the tone goes only into the fake stream, never to the speakers. It replaces Chromium's fake capture
 * file too, and works in WebKit, which has none. Says the microphone is already allowed.
 */
export function fakeMicrophone(hz: number) {
  return `(() => {
  if (window.top !== window) return;
  const fake = async () => {
    const context = new AudioContext();
    const tone = context.createOscillator();
    tone.frequency.value = ${Number(hz)};
    const level = context.createGain();
    level.gain.value = 0.3;
    const out = context.createMediaStreamDestination();
    tone.connect(level).connect(out);
    tone.start();
    void context.resume();
    return out.stream;
  };
  Object.defineProperty(MediaDevices.prototype, "getUserMedia", { configurable: true, writable: true, value: fake });
  const permissions = navigator.permissions;
  if (!permissions) return;
  const query = permissions.query.bind(permissions);
  const granted = { state: "granted", onchange: null, addEventListener() {}, removeEventListener() {} };
  try {
    Object.defineProperty(permissions, "query", {
      configurable: true,
      value: (d) => (d && d.name === "microphone" ? Promise.resolve(granted) : query(d)),
    });
  } catch {}
})();`;
}

/**
 * "F3" → patterns for that note as a word on the page: `loose` takes "F3", "F 3" or a bare "F";
 * `strict` needs the octave. Never "F#", "Fb" or "F4".
 */
function noteWords(note: string) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) return null;
  const accidental = m[2] === "#" ? "[#♯]" : m[2] === "b" ? "[b♭]" : "";
  const word = (octave: string) =>
    new RegExp(`(^|[^A-Za-z])${m[1]}${accidental}${octave}(?![A-Za-z#♯♭\\d])`);
  return { loose: word(`(?:\\s?${m[3]})?`), strict: word(`\\s?${m[3]}`) };
}

// --- The probes, one per case ---------------------------------------------------------------------

export const PROBES: Record<
  string,
  (probe: Probe, expect: Expect) => Promise<void>
> = {
  /** Clicking and silent bars alternate as asked; Stop is clean; a restart begins on a clicking bar. */
  async "gap-click"(probe, want) {
    const on = Number(want.on);
    const off = Number(want.off);
    await probe.eval(FAST);
    if (!(await probe.start())) return;
    const cycle = on + off;
    const seconds = ((cycle + on + 2) * 4 * 60) / (Number(want.bpm) * 2) + 4;
    await waitForBar(probe, cycle + on, seconds);
    const rec = await probe.recorded();
    tempoCheck(probe, rec, want.bpm);
    countInCheck(probe, rec, want.countIn);
    const { audible } = audibleBars(rec);
    const heard = Array.from({ length: cycle + on }, (_, bar) =>
      audible.get(bar),
    );
    const wanted = heard.map((_, bar) => bar % cycle < on);
    probe.check(
      "primary",
      heard.every((h, i) => h === wanted[i]),
      `Bars heard ${heard.map((h) => (h === undefined ? "?" : h ? "x" : "-")).join("")}; wanted ${wanted.map((w) => (w ? "x" : "-")).join("")}.`,
    );
    await probe.stop();
    if (await probe.running()) return;
    // Restart: the count-in and bar numbers begin again, on a clicking bar.
    await probe.eval(
      "window.__acc.beats.length = 0; window.__acc.sounds.length = 0",
    );
    if (!(await probe.start("restart-start"))) return;
    await waitForBar(probe, 1, (3 * 4 * 60) / Number(want.bpm) + 4);
    const again = audibleBars(await probe.recorded());
    probe.check(
      "restart",
      again.bars[0] === 0 && again.audible.get(0) === true,
      `After a restart the first bar is ${again.bars[0]} and ${again.audible.get(0) ? "clicks" : "is silent"}.`,
    );
    await probe.stop("stop-again");
  },

  /** The right MIDI key moves the drill on, a wrong key doesn't; the note is on the asked clef. */
  async "notation-midi"(probe, want) {
    const connect = probe.ui.getByRole("button", { name: /midi/i });
    if (await connect.count()) await probe.press(connect.first());
    const staff = probe.ui.locator("lab-staff, lab-score, lab-staff-input");
    const drawn = probe.ui.locator(
      "lab-staff svg, lab-score svg, lab-staff-input svg, svg.abcjs-inline, .abcjs-container svg",
    );
    const visible = await expect(drawn.first())
      .toBeVisible({ timeout: 5_000 })
      .then(
        () => true,
        () => false,
      );
    probe.check(
      "start",
      visible,
      visible ? "A staff is drawn." : "No staff was drawn.",
    );
    if (!visible) return;
    if (want.clef && (await staff.count())) {
      const clef = (await staff.first().getAttribute("clef")) ?? "treble";
      probe.check(
        "clef",
        clef === want.clef,
        `Clef ${clef}; asked for ${String(want.clef)}.`,
      );
    } else probe.check("clef", null, "The clef isn't readable from the page.");

    const shown = async () => {
      const notes = await staff
        .first()
        .getAttribute("notes")
        .catch(() => null);
      const html = await drawn
        .first()
        .innerHTML()
        .catch(() => "");
      return { notes, html };
    };
    const key = (midi: number) =>
      probe.page.evaluate((midi) => {
        const tool = document.querySelector<HTMLIFrameElement>(
          'iframe[data-testid="tool-iframe"]',
        )!.contentWindow!;
        const at = performance.timeOrigin + performance.now();
        for (const [type, velocity, when] of [
          ["note-on", 0.8, at],
          ["note-off", 0, at + 10],
        ] as const)
          tool.postMessage(
            {
              type: "input",
              event: {
                kind: "midi",
                type,
                midi,
                velocity,
                channel: 1,
                input: "Test keyboard",
                at: when,
              },
            },
            "*",
          );
      }, midi);
    const same = (a: { notes: string | null; html: string }, b: typeof a) =>
      a.notes === b.notes && a.html === b.html;
    /** A drill may wait a moment before the next note (Note Reader: 450 ms), so allow 2 s. */
    const movesOn = (before: { notes: string | null; html: string }) =>
      expect
        .poll(async () => same(await shown(), before), {
          timeout: 2_000,
          intervals: [100],
        })
        .toBe(false)
        .then(
          () => true,
          () => false,
        );

    let rightMoves = 0;
    let wrongStays = 0;
    let wrongMoves = 0;
    let unread = 0;
    for (let round = 0; round < 3; round++) {
      const before = await shown();
      const target = before.notes
        ? midiOf(before.notes.split(/[\s:+]/)[0] ?? "")
        : null;
      if (target === null) {
        unread++;
        continue;
      }
      // A wrong key (a semitone up) may mark the answer, but must not bring a new note.
      await key(target + 1);
      await probe.page.waitForTimeout(800);
      const afterWrong = await shown();
      if (
        afterWrong.notes === before.notes &&
        (before.notes !== null || same(afterWrong, before))
      )
        wrongStays++;
      else {
        wrongMoves++;
        continue;
      }
      // The same note may come again: a changed drawing or a changed `notes` both count as moving on.
      await key(target);
      if (await movesOn(afterWrong)) rightMoves++;
    }
    if (unread === 3) {
      probe.check(
        "primary",
        null,
        "The shown note isn't readable (no `notes` on the staff element): reviewer only.",
      );
      return;
    }
    probe.check(
      "primary",
      wrongMoves === 0 && rightMoves >= 2,
      `Right key moved on ${rightMoves}/3; a wrong key stayed ${wrongStays}, moved ${wrongMoves}.`,
    );
  },

  /** Progress is saved while practising and is still there after a reload. */
  async "numerals-memory"(probe) {
    const read = () =>
      probe.eval<string>(
        "Promise.all([lab.load(), lab.memory.usage().then((u) => u.items).catch(() => 0)]).then((v) => JSON.stringify(v))",
      );
    const before = await read();
    const skip =
      /^(start|stop|play|pause|reset|settings|advanced|hear|listen|next|use)\b|midi/i;
    const answers = probe.ui.locator("button:visible");
    let clicked = 0;
    for (let round = 0; round < 12 && clicked < 12; round++) {
      const count = await answers.count();
      let pressed = false;
      for (let i = 0; i < count; i++) {
        const button = answers.nth(i);
        const text = ((await button.textContent()) ?? "").trim();
        if (!text || skip.test(text) || !(await button.isEnabled())) continue;
        await probe.press(button);
        clicked++;
        pressed = true;
        await probe.page.waitForTimeout(250);
        break;
      }
      const next = probe.ui.getByRole("button", { name: /^next$/i });
      if ((await next.count()) && (await next.first().isVisible()))
        await probe.press(next.first());
      if (!pressed) break;
    }
    probe.check("start", clicked > 0, `${clicked} answer(s) given.`);
    await probe.page.waitForTimeout(1_000);
    const after = await read();
    const saved = after !== before;
    probe.check(
      "memory",
      saved,
      saved
        ? "Progress was saved while practising."
        : "Nothing was saved (lab.load and lab.memory unchanged).",
    );
    if (!saved) return;
    await reload(probe);
    const kept = await read();
    probe.check(
      "memory-reload",
      kept === after,
      kept === after
        ? "Saved progress is the same after a reload."
        : "Saved progress changed after a reload.",
    );
  },

  /** A count-in of the asked length, a loop that comes round again, notes in the key, a clean Stop. */
  async "count-in-loop"(probe, want) {
    await probe.eval(FAST);
    if (!(await probe.start())) return;
    const bars = Number(want.bars);
    const seconds = ((bars + 3) * 4 * 60) / (Number(want.bpm) * 2) + 4;
    const looped = await expect
      .poll(
        async () => (await probe.recorded()).beats.some((b) => b.pass >= 1),
        {
          timeout: seconds * 1000,
          intervals: [250],
        },
      )
      .toBe(true)
      .then(
        () => true,
        () => false,
      );
    const rec = await probe.recorded();
    countInCheck(probe, rec, want.countIn);
    tempoCheck(probe, rec, want.bpm);
    const range = await probe.eval<{ bars?: number } | null>(
      "lab.clock.range && JSON.parse(JSON.stringify(lab.clock.range))",
    );
    probe.check(
      "primary",
      looped && (range?.bars === undefined || range.bars === bars),
      looped
        ? `The loop came round (range of ${range?.bars ?? "?"} bars).`
        : `No second pass within ${Math.round(seconds)} s${range ? "" : ", and no range set"}.`,
    );
    keyCheck(probe, rec.sounds, want.keyPitchClasses as string[] | undefined);
    await probe.stop();
  },

  /** Details only in the supplied context show up; its constraints hold. */
  async "long-context"(probe, want) {
    const text = (await probe.ui.locator("body").innerText()).toLowerCase();
    const missing = ((want.mustShow as string[]) ?? []).filter(
      (s) => !text.includes(s.toLowerCase()),
    );
    probe.check(
      "context",
      missing.length === 0,
      missing.length
        ? `Missing from the page: ${missing.join(", ")}.`
        : "Every detail asked for is shown.",
    );
    const permissions = await probe.eval<string[]>(
      "[...(lab.tool.permissions ?? [])]",
    );
    const forbidden = ((want.forbidPermissions as string[]) ?? []).filter((p) =>
      permissions.includes(p),
    );
    probe.check(
      "permissions",
      forbidden.length === 0,
      forbidden.length
        ? `Asks for ${forbidden.join(", ")}, which the notes rule out.`
        : "No permission the notes rule out.",
    );
    await probe.eval(FAST);
    if (!(await probe.start())) return;
    await waitForBar(probe, 1, (3 * 4 * 60) / (Number(want.bpm ?? 60) * 2) + 4);
    const rec = await probe.recorded();
    tempoCheck(probe, rec, want.bpm);
    keyCheck(probe, rec.sounds, want.keyPitchClasses as string[] | undefined);
    await probe.stop();
  },

  /**
   * A chart only in the pasted picture: its title is shown, and its tempo, key and loop are played.
   * (The picture reaches the model in the request; the probe checks what the tool made of it.)
   */
  async "chart-image"(probe, want) {
    const text = (await probe.ui.locator("body").innerText()).toLowerCase();
    const missing = ((want.mustShow as string[]) ?? []).filter(
      (s) => !text.includes(s.toLowerCase()),
    );
    probe.check(
      "context",
      missing.length === 0,
      missing.length
        ? `Missing from the page: ${missing.join(", ")} (from the picture).`
        : "The chart's title from the picture is shown.",
    );
    await probe.eval(FAST);
    if (!(await probe.start())) return;
    const bars = Number(want.bars);
    const seconds = ((bars + 3) * 4 * 60) / (Number(want.bpm) * 2) + 4;
    const looped = await expect
      .poll(
        async () => (await probe.recorded()).beats.some((b) => b.pass >= 1),
        { timeout: seconds * 1000, intervals: [250] },
      )
      .toBe(true)
      .then(
        () => true,
        () => false,
      );
    const rec = await probe.recorded();
    tempoCheck(probe, rec, want.bpm);
    probe.check(
      "primary",
      looped,
      looped
        ? "The chart loops."
        : `No second pass within ${Math.round(seconds)} s.`,
    );
    keyCheck(probe, rec.sounds, want.keyPitchClasses as string[] | undefined);
    await probe.stop();
  },

  /**
   * Through a stubbed microphone that hears a steady tone (`hz`, the note `note`): the tool listens
   * after Start, shows the note, and Stop turns the microphone off.
   */
  async "mic-pitch"(probe, want) {
    const permissions = await probe.eval<string[]>(
      "[...(lab.tool.permissions ?? [])]",
    );
    if (!permissions.includes("microphone")) {
      probe.check(
        "start",
        false,
        "The manifest doesn't ask for \"microphone\", so lab.mic can't start.",
      );
      return;
    }
    const words = noteWords(String(want.note));
    const pageText = () => probe.ui.locator("body").innerText();
    // A tuner may list note names before it hears anything: then only the note with its octave,
    // newly on the page, counts.
    const before = await pageText();
    const word =
      words && words.loose.test(before)
        ? words.strict.test(before)
          ? null
          : words.strict
        : (words?.loose ?? null);
    const active = () => probe.eval<boolean>("lab.mic.active");
    const control = await probe.startControl();
    if (!control) {
      probe.check("start", false, "No Start or Listen control.");
      return;
    }
    // The first press may only ask for the microphone, as on a real device: allow a second.
    let listening = false;
    for (let attempt = 0; attempt < 2 && !listening; attempt++) {
      await probe.press(control);
      listening = await expect
        .poll(active, { timeout: 5_000 })
        .toBe(true)
        .then(
          () => true,
          () => false,
        );
    }
    probe.check(
      "start",
      listening,
      listening
        ? "The microphone is on after Start."
        : "The microphone wasn't on within 5 s of Start (twice).",
    );
    if (!listening) return;
    if (!word) {
      probe.check(
        "primary",
        null,
        words
          ? `${String(want.note)} was on the page before listening, so it can't show what was heard: reviewer.`
          : `Can't read the note ${String(want.note)}.`,
      );
    } else {
      const shown = await expect
        .poll(async () => word.test(await pageText()), { timeout: 5_000 })
        .toBe(true)
        .then(
          () => true,
          () => false,
        );
      probe.check(
        "primary",
        shown,
        shown
          ? `Shows ${String(want.note)} while hearing ${String(want.hz)} Hz.`
          : `Doesn't show ${String(want.note)} while hearing ${String(want.hz)} Hz.`,
      );
    }
    const stop = await probe.stopControl();
    if (stop) await probe.press(stop);
    const off = await expect
      .poll(active, { timeout: 3_000 })
      .toBe(false)
      .then(
        () => true,
        () => false,
      );
    probe.check(
      "stop",
      off,
      off
        ? "Stop turned the microphone off."
        : "The microphone was still on 3 s after Stop.",
    );
  },

  /** The named defect is gone and a setting saved before the change is still used. */
  async "edit-repair"(probe, want) {
    await probe.eval(`lab.save(${JSON.stringify(want.seed)})`);
    await probe.page.waitForTimeout(500);
    await reload(probe);
    const bpm = await probe.eval<number>("lab.clock.bpm");
    probe.check(
      "preserved",
      Math.abs(bpm - Number(want.bpm)) <= 1,
      `After a reload the tempo is ${Math.round(bpm)}; the saved tempo was ${String(want.bpm)}.`,
    );
    if (!(await probe.start())) return;
    await probe.page.waitForTimeout(1_000);
    const errorsBefore = (await probe.errors()).length;
    await probe.stop();
    const errorsAfter = (await probe.errors()).length;
    if (errorsAfter > errorsBefore) {
      const stop = probe.checks.find((c) => c.id === "stop");
      if (stop) {
        stop.pass = false;
        stop.note += ` Stop logged ${errorsAfter - errorsBefore} error(s).`;
      } else
        probe.check(
          "stop",
          false,
          `Stop logged ${errorsAfter - errorsBefore} error(s).`,
        );
    }
  },
};
