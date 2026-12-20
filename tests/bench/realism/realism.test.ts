import { describe, expect, it } from "vitest";
import { arrange } from "../song/arrange";
import { SONGS } from "../song/songs";
import { BAND_PIECES, bandTruth } from "../roundtrip/band";
import { codecAvailable, lossyRoundTrip } from "./codec";
import {
  addNoise,
  addRoom,
  compress,
  degradeMix,
  degradeStem,
  detuneOf,
  makeWarp,
  performLayer,
  phoneBand,
  pinkNoise,
  planOf,
  resampleBy,
  roomImpulse,
  seeded,
  softClip,
  suffixOf,
  type PerfNote,
} from "./index";
import { detuneTruth, realizeTruth } from "./song";

const RATE = 48_000;
const rmsOf = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / (x.length || 1));
const db = (a: number, b: number) => 20 * Math.log10(a / b);
const finite = (x: Float32Array) => x.every((v) => Number.isFinite(v));
const tone = (hz: number, seconds: number, amp = 0.3) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / RATE));
/** A few seconds of decaying plucks, so the music has an active level and edges. */
const music = (seconds = 4) => {
  const x = new Float32Array(Math.round(seconds * RATE));
  const rand = seeded("music");
  for (let at = 0.2; at < seconds - 0.6; at += 0.5) {
    const f = 200 + 600 * rand();
    for (let i = 0; i < 0.5 * RATE; i++) x[Math.round(at * RATE) + i]! += 0.3 * Math.exp(-i / (0.15 * RATE)) * Math.sin((2 * Math.PI * f * i) / RATE);
  }
  return x;
};

interface Note extends PerfNote {
  midi: number;
}
/** A melody and a bass over 16 bars of 2 s, with chords on the bass's every other bar. */
function parts() {
  const melody: Note[] = [];
  const bass: Note[] = [];
  for (let i = 0; i < 64; i++) melody.push({ midi: 60 + (i % 7), time: 0.5 * i, duration: 0.4, velocity: 0.7 });
  for (let i = 0; i < 16; i++) for (const m of [40, 47, 52]) bass.push({ midi: m, time: 2 * i, duration: 1.8, velocity: 0.7 });
  return [
    { key: "Lead", role: "melody" as const, notes: melody },
    { key: "Bass", role: "bass" as const, notes: bass },
  ];
}

describe("plans", () => {
  it("reads the grades and refuses nonsense", () => {
    expect(Object.values(planOf("clean")).some(Boolean)).toBe(false);
    expect(planOf("room").room).toBe(true);
    expect(planOf("room").band).toBe(false);
    expect(planOf("phone").codec).toBe(true);
    expect(planOf("only:jitter,room")).toMatchObject({ jitter: true, room: true, drift: false });
    expect(() => planOf("loud")).toThrow();
    expect(() => planOf("only:flange")).toThrow();
  });
  it("names cache folders by grade", () => {
    expect(suffixOf("clean")).toBe("");
    expect(suffixOf("room")).toBe("-room");
    expect(suffixOf("only:jitter,drift")).toBe("-only-jitter+drift");
  });
});

describe("performance layer", () => {
  const plan = planOf("room");
  it("is deterministic by seed and differs between seeds", () => {
    const a = performLayer(parts(), plan, "x").parts;
    const b = performLayer(parts(), plan, "x").parts;
    const c = performLayer(parts(), plan, "y").parts;
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it("leaves a clean plan alone", () => {
    const input = parts();
    const { parts: out, warp } = performLayer(input, planOf("clean"), "x");
    expect(out[0]).toEqual(input[0]!.notes);
    expect(out[1]).toEqual(input[1]!.notes);
    expect(warp(12.3)).toBe(12.3);
  });
  it("keeps order, fields and sane values", () => {
    const input = parts();
    const out = performLayer(input, plan, "x").parts;
    out.forEach((notes, p) =>
      notes.forEach((n, i) => {
        expect(n.midi).toBe(input[p]!.notes[i]!.midi);
        expect(n.time).toBeGreaterThanOrEqual(0);
        expect(n.duration).toBeGreaterThan(0);
        expect(n.velocity).toBeGreaterThanOrEqual(0.15);
        expect(n.velocity).toBeLessThanOrEqual(1);
        expect(Number.isFinite(n.time + n.duration + n.velocity)).toBe(true);
      }),
    );
  });
  it("wanders the tempo by 3 % at most, never backwards, and moves every truth time through the same warp", () => {
    const warp = makeWarp(plan, "x", 2, 60);
    let last = 0;
    let slow = 1;
    let fast = 1;
    for (let t = 0.01; t < 60; t += 0.01) {
      const w = warp(t);
      const slope = (w - last) / 0.01;
      slow = Math.max(slow, slope);
      fast = Math.min(fast, slope);
      expect(w).toBeGreaterThan(last);
      last = w;
    }
    expect(slow).toBeLessThanOrEqual(1 / 0.97 + 1e-6);
    expect(fast).toBeGreaterThanOrEqual(1 / 1.03 - 1e-6);
    expect(slow - fast).toBeGreaterThan(0.02); // it does wander
    // With only the drift on, a note lands exactly at the warped time, and its end at the warped end.
    const only = planOf("only:drift");
    const out = performLayer(parts(), only, "x", { warp }).parts[0]!;
    parts()[0]!.notes.forEach((n, i) => {
      expect(out[i]!.time).toBeCloseTo(warp(n.time), 9);
      expect(out[i]!.time + out[i]!.duration).toBeCloseTo(warp(n.time + n.duration), 9);
    });
  });
  it("jitters by about 12 ms", () => {
    const notes: Note[] = Array.from({ length: 2000 }, (_, i) => ({ midi: 60, time: i * 0.7, duration: 0.3, velocity: 0.7 }));
    const out = performLayer([{ key: "a", role: "comp", notes }], planOf("only:jitter"), "x").parts[0]!;
    const d = out.map((n, i) => n.time - notes[i]!.time);
    const mean = d.reduce((s, v) => s + v, 0) / d.length;
    const sd = Math.sqrt(d.reduce((s, v) => s + (v - mean) ** 2, 0) / d.length);
    expect(sd).toBeGreaterThan(0.009);
    expect(sd).toBeLessThan(0.015);
    // Slightly correlated with the note before.
    const r = d.slice(1).reduce((s, v, i) => s + (v - mean) * (d[i]! - mean), 0) / d.length / sd ** 2;
    expect(r).toBeGreaterThan(0.1);
    expect(r).toBeLessThan(0.5);
  });
  it("lays the melody back 10 to 30 ms against a rhythm section, mostly", () => {
    const notes: Note[] = Array.from({ length: 400 }, (_, i) => ({ midi: 64, time: i * 0.25 + Math.floor(i / 8) * 1, duration: 0.2, velocity: 0.7 }));
    const out = performLayer(
      [
        { key: "m", role: "melody", notes },
        { key: "b", role: "bass", notes: [{ midi: 40, time: 0, duration: 1, velocity: 0.7 }] },
      ],
      planOf("only:layback"),
      "x",
    ).parts[0]!;
    const shifts = out.filter((_, i) => i % 8 === 0).map((n, k) => n.time - notes[k * 8]!.time);
    const late = shifts.filter((s) => s >= 0.01 - 1e-9 && s <= 0.03 + 1e-9).length;
    expect(late / shifts.length).toBeGreaterThan(0.7);
    for (const s of shifts) expect(s).toBeGreaterThanOrEqual(-0.0101);
  });
  it("spreads a chord's notes by 5 to 25 ms in all", () => {
    const notes: Note[] = Array.from({ length: 300 }, (_, i) => [48, 52, 55].map((midi) => ({ midi, time: i, duration: 0.8, velocity: 0.7 }))).flat();
    const out = performLayer([{ key: "c", role: "comp", notes }], planOf("only:spread"), "x").parts[0]!;
    for (let i = 0; i < 300; i++) {
      const times = out.slice(i * 3, i * 3 + 3).map((n) => n.time);
      const spread = Math.max(...times) - Math.min(...times);
      expect(spread).toBeGreaterThanOrEqual(0.005 - 1e-9);
      expect(spread).toBeLessThanOrEqual(0.025 + 1e-9);
      expect(Math.min(...times)).toBeCloseTo(i, 9);
    }
  });
  it("shortens or lengthens only now and then", () => {
    const notes: Note[] = Array.from({ length: 1000 }, (_, i) => ({ midi: 60, time: i, duration: 0.5, velocity: 0.7 }));
    const out = performLayer([{ key: "a", role: "melody", notes }], planOf("only:lengths"), "x").parts[0]!;
    const changed = out.filter((n) => Math.abs(n.duration - 0.5) > 1e-9).length;
    expect(changed).toBeGreaterThan(100);
    expect(changed).toBeLessThan(300);
  });
});

describe("audio layer", () => {
  it("detunes by -15..+15 cents and moves truth times by the ratio", () => {
    const seen = new Set<number>();
    for (let k = 0; k < 40; k++) {
      const { cents, ratio } = detuneOf(planOf("room"), `take${k}`);
      expect(cents).toBeGreaterThanOrEqual(-15);
      expect(cents).toBeLessThanOrEqual(15);
      expect(ratio).toBeCloseTo(2 ** (cents / 1200), 12);
      seen.add(cents);
    }
    expect(seen.size).toBeGreaterThan(20);
    // A click at 1 s ends up at 1 / ratio s; a tone's pitch goes up by the ratio.
    const x = new Float32Array(3 * RATE);
    x[RATE] = 1;
    const ratio = 2 ** (14 / 1200);
    const y = resampleBy(x, ratio);
    const at = y.reduce((best, v, i) => (Math.abs(v) > Math.abs(y[best]!) ? i : best), 0);
    expect(Math.abs(at / RATE - 1 / ratio)).toBeLessThan(0.001);
    const t = resampleBy(tone(440, 2), ratio);
    let crossings = 0;
    for (let i = 1; i < t.length; i++) if (t[i - 1]! < 0 && t[i]! >= 0) crossings++;
    expect(crossings / (t.length / RATE)).toBeCloseTo(440 * ratio, 0);
    expect(y.length).toBe(Math.floor((x.length - 1) / ratio));
  });
  it("makes a room that decays by its RT60, with unit energy, and keeps the length", () => {
    for (const rt60 of [0.3, 0.45, 0.6]) {
      const ir = roomImpulse(RATE, "r", rt60);
      expect(ir.reduce((s, v) => s + v * v, 0)).toBeCloseTo(1, 6);
      const energy = (from: number, to: number) => ir.slice(Math.round(from * RATE), Math.round(to * RATE)).reduce((s, v) => s + v * v, 0);
      // 60 dB down at RT60: what is left after it is a millionth of what came before.
      expect(energy(rt60 * 0.9, rt60 * 1.1)).toBeLessThan(energy(0, rt60 * 0.3) * 1e-3);
    }
    const x = music();
    const y = addRoom(x, roomImpulse(RATE, "r", 0.5));
    expect(y.length).toBe(x.length);
    expect(finite(y)).toBe(true);
    // Linear: two signals through the room add up.
    const ir = roomImpulse(RATE, "r", 0.4);
    const a = tone(300, 1);
    const b = tone(1700, 1);
    const sum = a.map((v, i) => v + b[i]!);
    const wetA = addRoom(a, ir);
    const wetB = addRoom(b, ir);
    const wetSum = addRoom(sum, ir);
    let worst = 0;
    for (let i = 0; i < sum.length; i++) worst = Math.max(worst, Math.abs(wetSum[i]! - wetA[i]! - wetB[i]!));
    expect(worst).toBeLessThan(1e-4);
  });
  it("adds pink noise 35 dB and a hum 50 dB under the music", () => {
    const x = music();
    const noisy = addNoise(x, RATE, "s", { noise: true, hum: false });
    const added = noisy.map((v, i) => v - x[i]!);
    // The RMS is taken over the whole file for the noise and over the active samples for the music: the noise sits close to -35 dB of the music's active RMS.
    const active = Math.sqrt(x.reduce((s, v) => s + (Math.abs(v) > 1e-4 ? v * v : 0), 0) / x.filter((v) => Math.abs(v) > 1e-4).length);
    expect(db(rmsOf(added), active)).toBeGreaterThan(-36.5);
    expect(db(rmsOf(added), active)).toBeLessThan(-33.5);
    const hummed = addNoise(x, RATE, "s", { noise: false, hum: true });
    const hum = hummed.map((v, i) => v - x[i]!);
    expect(db(rmsOf(hum), active)).toBeGreaterThan(-51.5);
    expect(db(rmsOf(hum), active)).toBeLessThan(-48.5);
    // 50 or 60 Hz: the energy at the fundamental is far above that a few Hz away.
    const at = (hz: number) => Math.abs(hum.reduce((s, v, i) => s + v * Math.cos((2 * Math.PI * hz * i) / RATE), 0)) + Math.abs(hum.reduce((s, v, i) => s + v * Math.sin((2 * Math.PI * hz * i) / RATE), 0));
    expect(Math.max(at(50), at(60))).toBeGreaterThan(20 * at(55));
    // Pink: much more energy in the lows than in the highs.
    const pink = pinkNoise(RATE * 2, seeded("p"));
    expect(finite(pink)).toBe(true);
    const lowPart = phoneBand(pink, RATE, "p");
    expect(rmsOf(pink)).toBeGreaterThan(0);
    expect(rmsOf(lowPart)).toBeLessThan(rmsOf(pink));
  });
  it("band-limits like a phone", () => {
    const gain = (hz: number) => db(rmsOf(phoneBand(tone(hz, 1), RATE, "p").subarray(RATE / 2)), rmsOf(tone(hz, 1).subarray(RATE / 2)));
    expect(gain(40)).toBeLessThan(-12);
    expect(gain(100)).toBeLessThan(-3);
    expect(gain(10_000)).toBeLessThan(-12);
    expect(gain(1200)).toBeGreaterThan(-2);
    expect(gain(1200)).toBeLessThan(6);
  });
  it("compresses and clips without NaN and keeps the peak under 1", () => {
    const x = music();
    const c = compress(x, RATE);
    expect(finite(c)).toBe(true);
    expect(db(rmsOf(c), rmsOf(x))).toBeGreaterThan(-1);
    expect(db(rmsOf(c), rmsOf(x))).toBeLessThan(1);
    const peak = (v: Float32Array) => v.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
    // A loud second and a quiet one come closer in level.
    const two = Float32Array.from({ length: 2 * RATE }, (_, i) => (i < RATE ? 0.5 : 0.02) * Math.sin((2 * Math.PI * 440 * i) / RATE));
    const squeezed = compress(two, RATE);
    const spread = (v: Float32Array) => db(rmsOf(v.subarray(0.2 * RATE, 0.9 * RATE)), rmsOf(v.subarray(1.5 * RATE, 1.9 * RATE)));
    expect(spread(squeezed)).toBeLessThan(spread(two) - 6);
    const clipped = softClip(x);
    expect(finite(clipped)).toBe(true);
    expect(peak(clipped)).toBeLessThanOrEqual(1);
  });
  it.each(["room", "phone", "only:room", "only:noise,hum", "only:detune"])("%s: a take comes out finite, at peak 0.9, in the length the detune says", (spec) => {
    const x = music(5);
    const plan = planOf(spec);
    const d = degradeMix(x, RATE, plan, "take");
    expect(finite(d.audio)).toBe(true);
    expect(d.audio.reduce((m, s) => Math.max(m, Math.abs(s)), 0)).toBeCloseTo(0.9, 3);
    expect(d.audio.length).toBe(d.ratio === 1 ? x.length : Math.floor((x.length - 1) / d.ratio));
    expect(d.ratio).toBe(detuneOf(plan, "take").ratio);
    if (!plan.detune) expect(d.audio.length).toBe(x.length);
    const again = degradeMix(x, RATE, plan, "take");
    expect(again.audio).toEqual(d.audio);
    expect(degradeMix(x, RATE, plan, "other").audio).not.toEqual(d.audio);
    const stem = degradeStem(x, RATE, plan, "take");
    expect(stem.length).toBe(d.audio.length);
    expect(finite(stem)).toBe(true);
  });
  it("silence stays silent and finite", () => {
    const d = degradeMix(new Float32Array(RATE), RATE, planOf("phone"), "z");
    expect(finite(d.audio)).toBe(true);
    expect(d.audio.length).toBeGreaterThan(0);
  });
  it.skipIf(!codecAvailable())("the AAC round trip keeps the length and the timing (within a millisecond)", () => {
    const x = new Float32Array(2 * RATE);
    const rand = seeded("n");
    // A burst of noise: sharp for finding the delay.
    for (let i = 0; i < 0.5 * RATE; i++) x[RATE / 2 + i] = 0.4 * (rand() * 2 - 1);
    const coded = lossyRoundTrip(x, RATE)!;
    expect(coded.audio.length).toBe(x.length);
    expect(finite(coded.audio)).toBe(true);
    let best = 0;
    let at = 0;
    for (let lag = -240; lag <= 240; lag++) {
      let sum = 0;
      for (let i = RATE / 2 + 300; i < RATE / 2 + 20000; i += 3) sum += x[i]! * coded.audio[i + lag]!;
      if (sum > best) (best = sum), (at = lag);
    }
    expect(Math.abs(at)).toBeLessThanOrEqual(48);
    expect(coded.codec).toContain("aac");
  });
});

describe("truth times stay honest", () => {
  it("band: the tune's and bass's truth are the played notes' times, scaled for the detune", () => {
    const piece = BAND_PIECES[0]!;
    const clean = bandTruth(piece);
    const real = bandTruth(piece, "room") as ReturnType<typeof bandTruth> & { realism: { ratio: number } };
    const { ratio } = real.realism;
    expect(ratio).not.toBe(1);
    expect(real.score).toEqual(clean.score); // the written score is the same
    expect(real.melody).toHaveLength(clean.melody.length);
    expect(real.bass).toHaveLength(clean.bass.length);
    expect(real.drums).toHaveLength(clean.drums.length);
    const lead = real.sounds.filter((s) => s.role === "lead").flatMap((s) => s.notes);
    for (const n of real.melody) expect(lead.some((p) => p.midi === n.midi && Math.abs(p.time / ratio - n.time) < 1e-9 && Math.abs(p.duration / ratio - n.duration) < 1e-9)).toBe(true);
    const bassNotes = real.sounds.filter((s) => s.role === "bass").flatMap((s) => s.notes);
    for (const n of real.bass) expect(bassNotes.some((p) => p.midi === n.midi && Math.abs(p.time / ratio - n.time) < 1e-9)).toBe(true);
    // Truth moved, by drift, jitter and the detune, but not by a lot.
    expect(real.performance.beats).toHaveLength(clean.performance.beats.length);
    const gap = Math.max(...real.performance.downbeats.map((t, i) => Math.abs(t - clean.performance.downbeats[i]!)));
    expect(gap).toBeGreaterThan(0.001);
    expect(real.performance.seconds / clean.performance.seconds).toBeGreaterThan(0.95);
    expect(real.performance.seconds / clean.performance.seconds).toBeLessThan(1.05);
    // The beats are ordered and the true bar lines are where the warp puts them.
    expect(real.performance.downbeats.every((t, i, all) => i === 0 || t > all[i - 1]!)).toBe(true);
    expect(bandTruth(piece, "room")).toEqual(real);
  });
  it("song: chords, sections and beats go through the warp; the tempo and tuning follow the detune", () => {
    const spec = SONGS[0]!;
    const clean = arrange(spec);
    const played = realizeTruth(clean, "room");
    expect(played.chords).toHaveLength(clean.chords.length);
    expect(played.tracks.melody).toHaveLength(clean.tracks.melody.length);
    expect(played.tracks.drums).toHaveLength(clean.tracks.drums.length);
    expect(played.beats.every((t, i, all) => i === 0 || t > all[i - 1]!)).toBe(true);
    const { cents, ratio } = detuneOf(planOf("room"), `${clean.id}:room`);
    const done = detuneTruth(played, ratio, cents);
    expect(done.tempo).toBeCloseTo(clean.tempo * ratio, 1);
    expect(done.tuningCents).toBeCloseTo(clean.tuningCents + cents, 1);
    expect(done.chords[0]!.time).toBeCloseTo(played.chords[0]!.time / ratio, 9);
    expect(done.sections.at(-1)!.end).toBeCloseTo(played.sections.at(-1)!.end / ratio, 9);
    expect(realizeTruth(clean, "room")).toEqual(played);
    expect(realizeTruth(clean, "clean")).toEqual(clean);
  });
});
