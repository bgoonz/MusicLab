import { expect, test, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { status, toolFrame } from "../../helpers";

// Bryan, 10 December: "In Improv Jam in 12 keys... there is some weird clicking going on."
// Record what the tool sends to the speakers, sample by sample, and look for clicks and clipping.

/** Before any page script: every node connected to a context's speakers is also fed to a recorder. */
const TAP = () => {
  if (!location.pathname.includes("/run")) return;
  const w = window as unknown as {
    __tap: {
      rate: number;
      left: Float32Array[];
      right: Float32Array[];
      t0: number;
    };
  };
  w.__tap = { rate: 0, left: [], right: [], t0: -1 };
  const code = `registerProcessor("tap", class extends AudioWorkletProcessor {
    constructor() { super(); this.l = new Float32Array(8192); this.r = new Float32Array(8192); this.n = 0; }
    process(inputs) {
      const input = inputs[0];
      if (input && input.length) {
        const l = input[0], r = input[1] || input[0];
        if (this.n === 0) this.t = currentTime;
        this.l.set(l, this.n); this.r.set(r, this.n); this.n += l.length;
        if (this.n >= 8192) { this.port.postMessage([this.l.slice(0, this.n), this.r.slice(0, this.n), this.t]); this.n = 0; }
      }
      return true;
    }
  });`;
  const url = URL.createObjectURL(
    new Blob([code], { type: "application/javascript" }),
  );
  const tapped = new WeakSet<BaseAudioContext>();
  const connect = AudioNode.prototype.connect as (
    this: AudioNode,
    ...args: unknown[]
  ) => unknown;
  AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
    const result = connect.apply(this, args);
    const target = args[0];
    const context = this.context as AudioContext;
    if (
      target instanceof AudioDestinationNode &&
      !(context instanceof OfflineAudioContext) &&
      !tapped.has(context)
    ) {
      tapped.add(context);
      const source = this;
      void context.audioWorklet.addModule(url).then(() => {
        const tap = new AudioWorkletNode(context, "tap", {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          channelCount: 2,
          channelCountMode: "explicit",
        });
        const mute = context.createGain();
        mute.gain.value = 0;
        connect.call(source, tap);
        connect.call(tap, mute);
        connect.call(mute, context.destination);
        w.__tap = { rate: context.sampleRate, left: [], right: [], t0: -1 };
        tap.port.onmessage = (event) => {
          const [l, r, t] = event.data as [Float32Array, Float32Array, number];
          if (w.__tap.t0 < 0) w.__tap.t0 = t;
          w.__tap.left.push(l);
          w.__tap.right.push(r);
        };
      });
    }
    return result;
  } as typeof AudioNode.prototype.connect;
};

const realm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function record(page: Page, seconds: number) {
  await page.addInitScript(TAP);
  await page.goto("/templates/chord-play-along/edit");
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const frame = toolFrame(page);
  // What the tool asks to play, to find where the band starts after the count-in.
  await realm(page).evaluate(() => {
    const events: unknown[] = [];
    (window as unknown as { __events: unknown[] }).__events = events;
    const sound = (
      window as unknown as {
        lab: { sound: Record<string, (...a: unknown[]) => unknown> };
      }
    ).lab.sound;
    for (const name of ["drum", "note", "chord", "click"]) {
      const original = sound[name]!.bind(sound);
      sound[name] = (...args: unknown[]) => {
        events.push([
          name,
          ...args.map((a) => (typeof a === "object" ? JSON.stringify(a) : a)),
        ]);
        return original(...args);
      };
    }
  });
  await frame.locator("lab-play-button button").click();
  await page.waitForTimeout(seconds * 1000);
  return realm(page).evaluate(() => {
    const { rate, left, right, t0 } = (
      window as unknown as {
        __tap: {
          rate: number;
          left: Float32Array[];
          right: Float32Array[];
          t0: number;
        };
      }
    ).__tap;
    const events =
      (window as unknown as { __events?: unknown[] }).__events ?? [];
    const join = (parts: Float32Array[]) => {
      const out: number[] = [];
      for (const part of parts) for (const v of part) out.push(v);
      return out;
    };
    return { rate, t0, events, left: join(left), right: join(right) };
  });
}

/**
 * The loudest sample, and clicks: a sample-to-sample jump far bigger than the 5 ms before it (a sound
 * cut off or started off zero). From `from` (seconds), after the count-in: a metronome click is meant
 * to click.
 */
function scan(rate: number, x: number[], from: number) {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const window = Math.round(rate * 0.005);
  const clicks: { at: number; jump: number; before: number }[] = [];
  let sum = 0;
  let filled = 0;
  const step = (i: number) => (i > 0 ? Math.abs(x[i]! - x[i - 1]!) : 0);
  for (let i = Math.max(1, Math.round(from * rate)); i < x.length; i++) {
    const jump = step(i);
    // The mean step over the 5 ms before: a jump out of near-silence is a click.
    const before = filled >= window ? sum / window : Infinity;
    if (jump > 0.1 && jump > 20 * before)
      clicks.push({ at: i / rate, jump, before });
    sum += jump;
    if (++filled > window) sum -= step(i - window);
  }
  return { peak, clicks };
}

test("Chord Play-Along (once Improv Jam): the band never reaches full scale, and nothing clicks", async ({
  page,
}) => {
  test.setTimeout(90_000);
  // A bar of count-in and about four bars of the band at the default tempo.
  const { rate, left, right, t0, events } = await record(page, 12);
  if (process.env.JAM_DUMP)
    writeFileSync(
      process.env.JAM_DUMP,
      JSON.stringify({ rate, t0, events, left, right }),
    );
  expect(rate).toBeGreaterThan(0);
  expect(left.length).toBeGreaterThan(rate * 8);
  // The band's first note, in seconds into the recording (t0 is the recording's start on the same clock).
  const band = (events as [string, ...unknown[]][])
    .filter((e) => e[0] !== "click")
    .map((e) => Number(e[0] === "note" ? e[3] : e[2]))
    .sort((a, b) => a - b)[0]!;
  const from = band - t0 - 0.05;
  expect(from).toBeGreaterThan(1);
  for (const channel of [left, right]) {
    const { peak, clicks } = scan(rate, channel, from);
    // Before the fix the band summed to 1.37 and the speakers clipped it (536 samples ≥ 1 in 18 s).
    expect(peak).toBeLessThan(0.999);
    expect(peak).toBeGreaterThan(0.2); // it did play
    expect(clicks).toEqual([]);
  }
});
