/**
 * Scores a clock bench run: the clicks a tool asked for (lab.sound.click, on the audio clock) against
 * the attacks that really came out of it (tap.ts). Pure, so it is unit-tested without a browser.
 *
 * - Each output attack is timed to the sample: the first sample that rises clear of what was
 *   sounding just before it (a beep's 1 ms attack, a woodblock's edge). From silence that is within
 *   0.1 ms of the true start at any oscillator phase; on the ringing tail of another sound, 0.5 ms.
 * - Each requested click is a slot (requests within 1 ms of each other share one). An attack belongs
 *   to the nearest slot within half the gap to the next one. A slot with no attack is missing, one
 *   with two or more is doubled, one whose attack is far louder than its kind is stacked (two sounds
 *   at the same moment), and an attack no slot claims is extra.
 * - Late: the attack after the time asked for. Gaps: the time between two attacks against the time
 *   between the two clicks asked for, which is the ideal grid (the clock's beats and their
 *   subdivisions; `offGrid` counts requests that weren't on it).
 */

export interface TapOnset {
  context: number;
  frame: number;
  rate: number;
  peak: number;
  snippet: number[];
}

export interface Requested {
  /** Audio-clock time the tool asked for. */
  t: number;
  /** The scheduler's time when it asked (Tone's look-ahead in front of the audio clock). */
  now: number;
  /** The audio clock when it asked. */
  audio: number;
  accent: boolean;
  /** The volume asked for (1 when the tool gave none): a count-in and a band click differ. */
  volume?: number;
}

export interface Beat {
  t: number;
  bar: number;
  beat: number;
  bpm: number;
  countingIn: boolean;
}

/** The attack's time in seconds on the audio clock. */
export function onsetTime(onset: TapOnset) {
  const { snippet, rate } = onset;
  const pre = Math.round(rate * 0.0025);
  const lead = Math.round(pre * 0.6);
  let before = 0;
  for (let i = 0; i < lead; i++)
    before = Math.max(before, Math.abs(snippet[i]!));
  let top = 0;
  for (const v of snippet) top = Math.max(top, Math.abs(v));
  const threshold = before + Math.max(0.02 * top, 0.25 * before);
  for (let i = lead; i < snippet.length; i++)
    if (Math.abs(snippet[i]!) > threshold) return (onset.frame + i) / rate;
  return (onset.frame + pre) / rate;
}

const quantile = (values: number[], q: number) => {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
};
const median = (values: number[]) => quantile(values, 0.5);

export interface ClockScore {
  /** Clicks asked for in the scored span (requests at the same moment count once). */
  requested: number;
  /** Slots asked for twice or more by the tool itself. */
  askedTwice: number;
  /** Slots asked for after their time had already passed on the audio clock. */
  askedLate: number;
  /** Requests more than 0.2 ms off the clock's grid (beats in twelfths). */
  offGrid: number;
  attacks: number;
  missing: number;
  doubled: number;
  stacked: number;
  extra: number;
  /** Attacks earlier than asked by more than 1 ms. */
  early1: number;
  /** Attacks later than asked by more than 2, 10 and 50 ms. */
  late2: number;
  late10: number;
  late50: number;
  /** Attack minus the time asked, ms. */
  offsetMedian: number;
  offsetP95: number;
  offsetWorst: number;
  gaps: number;
  /** Share of gaps within 2 ms of the gap asked for. */
  gapsWithin2: number;
  gapP95: number;
  gapWorst: number;
  /** The clock's own beats: the largest gap error against its median gap at one tempo, ms. */
  beatGridWorst: number;
  /** The plan's bar: no missing, doubled or stacked click, 95% of gaps within 2 ms. */
  pass: boolean;
  /** Times (s, audio clock) of the worst problems, for reading a run's log. */
  problems: { t: number; what: string }[];
}

interface Slot {
  t: number;
  asked: number;
  askedLate: boolean;
  accent: boolean;
  volume: number;
  attacks: { t: number; peak: number }[];
}

export function scoreClock(input: {
  requested: Requested[];
  onsets: TapOnset[];
  beats: Beat[];
  /** The scored span on the audio clock. */
  from: number;
  to: number;
}): ClockScore {
  const { from, to } = input;
  // Every asked-for click is a slot, so an attack near the span's edges goes to its own click, inside
  // the span or not; only the slots and attacks inside the span are counted.
  const all: Slot[] = [];
  for (const r of [...input.requested].sort((a, b) => a.t - b.t)) {
    const last = all[all.length - 1];
    if (last && r.t - last.t < 0.001) {
      last.asked++;
      last.askedLate ||= r.t < r.audio;
      last.accent ||= r.accent;
    } else
      all.push({
        t: r.t,
        asked: 1,
        askedLate: r.t < r.audio,
        accent: r.accent,
        volume: r.volume ?? 1,
        attacks: [],
      });
  }

  const attacks = input.onsets
    .map((o) => ({ t: onsetTime(o), peak: o.peak }))
    .sort((a, b) => a.t - b.t);
  const extra: number[] = [];
  let s = 0;
  for (const attack of attacks) {
    while (s + 1 < all.length && all[s + 1]!.t <= attack.t) s++;
    // The nearest slot of the two around the attack, if the attack is within half the gap to its neighbour.
    const candidates = [s, s + 1].filter((i) => i < all.length);
    let best: Slot | null = null;
    for (const i of candidates) {
      const slot = all[i]!;
      const prev = all[i - 1];
      const next = all[i + 1];
      const reach = Math.min(
        prev ? (slot.t - prev.t) / 2 : 0.25,
        next ? (next.t - slot.t) / 2 : 0.25,
        0.25,
      );
      if (
        Math.abs(attack.t - slot.t) < reach &&
        (!best || Math.abs(attack.t - slot.t) < Math.abs(attack.t - best.t))
      )
        best = slot;
    }
    if (best) best.attacks.push(attack);
    else if (attack.t >= from && attack.t <= to) extra.push(attack.t);
  }
  const slots = all.filter((slot) => slot.t >= from && slot.t <= to);

  const problems: { t: number; what: string }[] = [];
  const singles = slots.filter((slot) => slot.attacks.length === 1);
  // A click is stacked when it is far louder than the usual click of its kind (accent and volume).
  const kind = (slot: Slot) => `${slot.accent}/${slot.volume}`;
  const typical = new Map<string, number>();
  for (const k of new Set(singles.map(kind)))
    typical.set(
      k,
      median(
        singles.filter((x) => kind(x) === k).map((x) => x.attacks[0]!.peak),
      ),
    );
  let stacked = 0;
  const offsets: number[] = [];
  for (const slot of slots) {
    if (!slot.attacks.length) problems.push({ t: slot.t, what: "missing" });
    else if (slot.attacks.length > 1)
      problems.push({
        t: slot.t,
        what: `doubled (${slot.attacks.map((a) => ((a.t - slot.t) * 1000).toFixed(1)).join(", ")} ms)`,
      });
    else {
      const offset = (slot.attacks[0]!.t - slot.t) * 1000;
      offsets.push(offset);
      if (offset > 2)
        problems.push({ t: slot.t, what: `late ${offset.toFixed(1)} ms` });
      else if (offset < -1)
        problems.push({ t: slot.t, what: `early ${(-offset).toFixed(1)} ms` });
      const usual = typical.get(kind(slot)) ?? Number.NaN;
      if (Number.isFinite(usual) && slot.attacks[0]!.peak > usual * 1.6) {
        stacked++;
        problems.push({
          t: slot.t,
          what: `stacked (${(slot.attacks[0]!.peak / usual).toFixed(1)}× as loud)`,
        });
      }
    }
  }
  for (const t of extra) problems.push({ t, what: "extra" });

  const gaps: number[] = [];
  for (let i = 1; i < slots.length; i++) {
    const a = slots[i - 1]!;
    const b = slots[i]!;
    if (a.attacks.length !== 1 || b.attacks.length !== 1) continue;
    gaps.push((b.attacks[0]!.t - a.attacks[0]!.t - (b.t - a.t)) * 1000);
  }
  const absGaps = gaps.map(Math.abs);

  // The ideal grid: the clock's beats, each divided in twelfths (eighths, triplets, sixteenths).
  const beats = [...input.beats].sort((a, b) => a.t - b.t);
  let offGrid = 0;
  let b = 0;
  for (const slot of slots) {
    while (b + 1 < beats.length && beats[b + 1]!.t <= slot.t + 1e-4) b++;
    const beat = beats[b];
    const next = beats[b + 1];
    if (!beat || !next || slot.t < beat.t - 1e-4) continue;
    const length = next.t - beat.t;
    const twelfths = ((slot.t - beat.t) / length) * 12;
    if (Math.abs(twelfths - Math.round(twelfths)) * (length / 12) > 0.0002)
      offGrid++;
  }
  let beatGridWorst = 0;
  for (let i = 0; i < beats.length; ) {
    let j = i;
    while (j + 1 < beats.length && beats[j + 1]!.bpm === beats[i]!.bpm) j++;
    const run = beats.slice(i, j + 1).map((x) => x.t);
    const steps = run.slice(1).map((t, k) => t - run[k]!);
    const typicalStep = median(steps);
    for (const step of steps)
      beatGridWorst = Math.max(
        beatGridWorst,
        Math.abs(step - typicalStep) * 1000,
      );
    i = j + 1;
  }

  const missing = slots.filter((x) => !x.attacks.length).length;
  const doubled = slots.filter((x) => x.attacks.length > 1).length;
  const gapsWithin2 = absGaps.length
    ? (100 * absGaps.filter((g) => g <= 2).length) / absGaps.length
    : Number.NaN;
  return {
    requested: slots.length,
    askedTwice: slots.filter((x) => x.asked > 1).length,
    askedLate: slots.filter((x) => x.askedLate).length,
    offGrid,
    attacks:
      slots.reduce((n, slot) => n + slot.attacks.length, 0) + extra.length,
    missing,
    doubled,
    stacked,
    extra: extra.length,
    early1: offsets.filter((o) => o < -1).length,
    late2: offsets.filter((o) => o > 2).length,
    late10: offsets.filter((o) => o > 10).length,
    late50: offsets.filter((o) => o > 50).length,
    offsetMedian: median(offsets),
    offsetP95: quantile(offsets.map(Math.abs), 0.95),
    offsetWorst: offsets.length
      ? offsets.reduce((m, o) => (Math.abs(o) > Math.abs(m) ? o : m), 0)
      : Number.NaN,
    gaps: gaps.length,
    gapsWithin2,
    gapP95: quantile(absGaps, 0.95),
    gapWorst: absGaps.length
      ? absGaps.reduce((m, g) => Math.max(m, g), 0)
      : Number.NaN,
    beatGridWorst,
    pass:
      slots.length > 0 &&
      missing === 0 &&
      doubled === 0 &&
      stacked === 0 &&
      gapsWithin2 >= 95,
    problems: problems.sort((x, y) => x.t - y.t),
  };
}
