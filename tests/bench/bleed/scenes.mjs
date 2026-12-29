/**
 * One overdub on a simulated phone, from real recordings: a loop, a musician whose clean part is known,
 * a phone speaker (small, compressing, distorting), a measured phone-sized room path, a delay, noise.
 *
 * The speaker is deliberately NOT any prototype's own model: its distortion depends on how far the cone
 * has moved (a low-passed signal), and the amplifier turns itself down as a phone's protection does.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { biquad, convolve, power, random } from "./dsp.mjs";
import { GUITARSET, HOME, mat, resample, SONGS, wav } from "./files.mjs";
import { softClip, speakerFeed } from "../../../apps/web/src/sandbox/looper-dsp.ts";

export const RATE = 48_000;
const cache = new Map();
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const guitar = (id) => once(id, () => wav(join(GUITARSET, `${id}_mic.wav`)));
const voice = (id) => once(id, () => wav(join(HOME, "voice", `${id}.wav`)));
const song = (id, part) => once(`${id}/${part}`, () => wav(join(SONGS, id, `${part}.wav`)));

/** `seconds` of x from `at`, its end faded into what came before the start, so it loops without a click. */
function cut(x, at, seconds) {
  const n = Math.round(seconds * RATE);
  const start = Math.round(at * RATE);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = x[(start + i) % x.length];
  const fade = 480;
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    out[n - fade + i] = out[n - fade + i] * (1 - g) + x[(start - fade + i + x.length) % x.length] * g;
  }
  return out;
}
const peakTo = (x, peak) => {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return x.map((v) => (v * peak) / (p || 1));
};

/** What the cone does with what the app sends: `drive` 1 is an ordinary loud phone, 2 pushed hard, 0 a perfect one. */
export function speaker(sent, drive) {
  let v = biquad(sent, RATE, "hp", 380, 0.9);
  v = biquad(v, RATE, "hp", 250, 0.7);
  v = biquad(v, RATE, "peak", 900, 1.1, 5);
  v = biquad(v, RATE, "peak", 3200, 1.6, 4);
  v = biquad(v, RATE, "lp", 13_000, 0.7);
  if (!drive) return v;
  // The amplifier's protection: turned down as the cone's movement grows (5 ms down, 120 ms back).
  const move = biquad(v, RATE, "lp", 900, 0.8);
  let env = 0;
  const up = 1 - Math.exp(-1 / (0.005 * RATE));
  const back = 1 - Math.exp(-1 / (0.12 * RATE));
  const out = new Float64Array(v.length);
  const a = 0.35 * drive;
  const b = 0.12 * drive;
  for (let i = 0; i < v.length; i++) {
    const size = Math.abs(move[i]);
    env += (size > env ? up : back) * (size - env);
    const gain = 1 / (1 + 0.6 * drive * Math.max(0, env - 0.12));
    const x = move[i] * gain;
    // The pull weakens as the cone moves out (odd), a little more one way than the other (even).
    out[i] = v[i] * gain * (1 - a * x * x - b * x) - 0.05 * drive * x * x * x;
  }
  return out;
}

/** A measured path from the AIR database (mouth-to-phone distances), its direct sound at `delay` seconds. */
function room(name, delay, moved = 0) {
  const read = (channel) =>
    once(`${name}_${channel}`, () => mat(join(HOME, "air/files", `air_phone_${name}_${channel}.mat`), "h_air"));
  const h = read(0);
  let at = 0;
  for (let i = 0; i < h.length; i++) if (Math.abs(h[i]) > Math.abs(h[at])) at = i;
  const scale = 1 / Math.sqrt(power(h));
  const lead = Math.round(delay * RATE) - at;
  const length = Math.min(h.length, Math.round(1.2 * RATE));
  const out = new Float64Array(lead + length);
  // `moved`: how much of everything after the first 0.8 ms changed since, as when the player shifts.
  const other = moved ? read(1) : null;
  const keep = Math.sqrt(1 - moved * moved);
  const late = at + 38;
  let ratio = 0;
  if (other) ratio = Math.sqrt(power(h, late) / power(other, late));
  for (let i = 0; i < length; i++) {
    let v = h[i];
    if (other && i > late) v = keep * v + moved * ratio * other[i];
    if (lead + i >= 0) out[lead + i] = v * scale;
  }
  return out;
}

const noise = (n, level, seed) => {
  const r = random(seed);
  const white = Float64Array.from({ length: n }, () => r());
  const pink = biquad(white, RATE, "lp", 700, 0.5);
  const out = white.map((v, i) => 0.25 * v + pink[i]);
  const g = level / Math.sqrt(power(out) / n);
  return out.map((v) => v * g);
};

/** The scenes. Set A is for choosing settings, set B (other players, songs, rooms) for the results. */
const COMP = { A: ["04_SS1-100-C#_comp", "03_Funk1-114-Ab_comp"], B: ["05_SS2-107-Ab_comp", "02_Rock2-85-F_comp"] };
const SOLO = { A: ["04_Rock1-90-C#_solo", "01_SS2-88-F_solo"], B: ["05_Funk1-97-C_solo", "02_SS3-84-Bb_solo"] };
const SING = { A: "f1_caro_straight", B: "f7_caro_vibrato" };
const BAND = { A: "soul-fsm-88", B: "pop-c-92" };
const ROOM = { A: "kitchen_hhp", B: "office_hhp" };
const LIVE = { A: "stairway1_hfrp", B: "bathroom_hfrp" };

export const SCENES = {
  "solo over strumming": { over: 0 },
  "loud loop": { over: -10 },
  "quiet loop": { over: 10 },
  "singing over guitar": { over: 0, play: "voice" },
  "solo over a full band": { over: 0, loop: "band" },
  "very quiet playing": { over: -18, play: "voice" },
  "same chords as the loop": { over: 0, play: "double" },
  "long loop (28 s)": { over: 0, seconds: 28 },
  "short loop (2.5 s)": { over: 0, seconds: 2.5 },
  "loop heard 330 ms late": { over: 0, delay: 0.33 },
  "speaker pushed hard": { over: 0, speaker: 2.2, drive: 4 },
  "echoing room": { over: 0, live: true },
  "clocks 40 ppm apart": { over: 0, ppm: 40 },
  "player moving about": { over: 0, sway: 0.25 },
  "stopped 1.6 passes in, summed": { over: 0, passes: 1.6, folded: true },
  "stopped 1.6 passes in, kept apart": { over: 0, passes: 1.6 },
  "sound slips 6 ms": { over: 0, slip: 0.006 },
  "not playing": { over: null },
  "headphones (no bleed)": { over: 0, bleed: 0 },
};

/**
 * Build a scene. `earlier`: also give one pass of the loop heard alone just before the take
 * (`before`), with the loop running on into the take; otherwise the loop is silent until the take
 * starts, as after the Looper's count-in today. `moved`: how much the room changed between the two.
 */
export function scene(name, set = "A", { earlier = false, moved = 0.1, noodle = 0,  feed = (x) => x, over: levelled } = {}) {
  const s = { seconds: 8, delay: 0.045, speaker: 1, drive: 2, ppm: 0, bleed: 1, play: "solo", loop: "guitar", live: false, ...SCENES[name] };
  const n = Math.round(s.seconds * RATE);
  const mix = Float32Array.from(
    s.loop === "band" ? peakTo(cut(song(BAND[set], "mix"), 11, s.seconds), 0.8) : peakTo(cut(guitar(COMP[set][0]), 2, s.seconds), 0.6),
  );
  const reference = speakerFeed(mix, s.drive);
  // What the app sends the speaker (scaled back to the mix's size, as the reference is).
  const sent = feed(Float64Array.from(mix, (v) => softClip(v * s.drive) / s.drive)).map((v) => v * s.drive);
  const heard = new Float64Array(2 * n); // [silence or a pass of the loop][the take]
  if (earlier) heard.set(sent, 0);
  heard.set(sent, n);
  const cone = speaker(earlier ? Float64Array.from([...sent, ...heard]) : heard, s.speaker);
  let wet = convolve(cone, room((s.live ? LIVE : ROOM)[set], s.delay));
  if (s.sway) {
    // The path drifts between two all through the take, once every 3 s or so.
    const other = convolve(cone, room((s.live ? LIVE : ROOM)[set], s.delay, 2 * s.sway));
    wet = wet.map((v, i) => {
      const g = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (3.1 * RATE));
      return v * (1 - g) + other[i] * g;
    });
  }
  let past = earlier ? convolve(cone, room((s.live ? LIVE : ROOM)[set], s.delay, moved)).slice(n, 2 * n) : null;
  wet = wet.slice(wet.length - n);
  if (s.slip) {
    const by = Math.round(s.slip * RATE);
    wet = wet.map((v, i) => (i < n * 0.55 ? v : wet[i - by]));
  }
  if (s.ppm) wet = resample(wet, 1 + s.ppm * 1e-6, n);
  const level = s.bleed * 0.35;
  const echo = wet.map((v) => v * level);
  const source =
    s.play === "voice" ? cut(voice(SING[set]), 1, s.seconds) : s.play === "double" ? cut(guitar(COMP[set][0]), 2 + s.seconds, s.seconds) : cut(guitar(SOLO[set][0]), 3, s.seconds);
  const over = levelled ?? s.over;
  // The playing's level is set against what the bleed would be, so headphones have ordinary playing.
  const bleedPower = power(wet) * 0.35 * 0.35;
  const g = over === null ? 0 : Math.sqrt((bleedPower / power(source)) * 10 ** (over / 10));
  const hiss = Math.sqrt(bleedPower / n) * 10 ** (-45 / 20);
  const hum = noise(n, hiss, 3);
  const play = source.map((v, i) => v * g + hum[i]);
  const take = Float32Array.from(echo, (v, i) => v + play[i]);
  const before = past ? Float32Array.from(past, (v, i) => v * level + noiseAt(i) + noodle * g * source[(i + (n >> 1)) % n] * (i < n / 2 ? 1 : 0)) : null;
  function noiseAt(i) {
    return hum[(i + 12345) % n];
  }
  if (s.passes) return severalPasses();
  /** An overdub of more than one pass: the loop heard from silence and round again, the player going on. */
  function severalPasses() {
    const long = Math.round(n * s.passes);
    const again = Float64Array.from({ length: long }, (_, i) => sent[i % n]);
    const lead = Float64Array.from({ length: n + long }, (_, i) => (i < n ? 0 : again[i - n]));
    const e = convolve(speaker(lead, s.speaker), room((s.live ? LIVE : ROOM)[set], s.delay)).slice(n).map((v) => v * level);
    const part = cut(guitar(SOLO[set][0]), 3, s.seconds * s.passes);
    const h = noise(long, hiss, 3);
    const loud = Math.sqrt(power(e) / power(part));
    const p = part.map((v, i) => v * loud + h[i]);
    const fold = (x) => {
      const out = new Float64Array(n);
      x.forEach((v, i) => (out[i % n] += v));
      return out;
    };
    const [E, P] = s.folded ? [fold(e), fold(p)] : [e, p];
    const ref = s.folded ? reference : Float32Array.from(again, (_, i) => reference[i % n]);
    return { name, set, rate: RATE, take: Float32Array.from(E, (v, i) => v + P[i]), reference: ref, echo: E, play: P, silent: false, before: null,
      passes: s.folded ? Uint8Array.from({ length: n }, (_, i) => Math.ceil((long - i) / n)) : null };
  }
  return { name, set, rate: RATE, take, reference, echo, play, silent: over === null, before, loud: Math.sqrt(bleedPower / n) };
}

export const roomNames = () => readdirSync(join(HOME, "air/files"));
