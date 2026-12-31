/**
 * Performance matching: compare what a player was meant to play with what they played.
 * Pure functions (no browser APIs), so they are unit-tested and safe to call on every new input.
 *
 * Times are seconds on the audio clock (the `time` of clock callbacks, mic and MIDI events and
 * `lab.clock.inputTime()`). Offsets are reported in milliseconds: negative = early, positive = late.
 */

/** A pitch as a MIDI number or a note name like "C4" or "F#3". */
export type PitchLike = number | string;

/** One note the player should play. Give `time` (seconds) or `beat` (beats from `start`). */
export interface ExpectedNote {
  time?: number;
  /** Beats after `options.start` (0 = the first beat), for beat-relative exercises. */
  beat?: number;
  /** Bar number for the per-bar summary. Worked out from `beat` and `beatsPerBar` when missing. */
  bar?: number;
  /** Expected pitch, when the pitch matters too. */
  pitch?: PitchLike;
  /** Pass through a looped range (the clock callback's `pass`), for per-pass results. */
  pass?: number;
  /** Anything the tool wants back on the result, e.g. an index into its score. */
  id?: unknown;
}

/** What the player did: a time, or an event with a time and optionally a pitch. */
export type PlayedInput =
  | number
  | {
      time: number;
      pitch?: PitchLike;
      midi?: number;
      note?: string;
      type?: string;
    };

export interface MatchOptions {
  /** Timing windows in ms. Within `goodMs` is "good", within `okMs` "ok", within `missMs` "off"; beyond is not matched. */
  goodMs?: number;
  okMs?: number;
  missMs?: number;
  /** Extra latency (ms) subtracted from every played time. Mic times already include the device calibration. */
  latencyMs?: number;
  /** "exact" (default when notes have pitches): same MIDI note. "pitch-class": any octave. "ignore": timing only. */
  pitch?: "exact" | "pitch-class" | "ignore";
  /** For `beat` notes: tempo and the audio time of beat 0. */
  bpm?: number;
  start?: number;
  /** For working out bars from beats (default 4). */
  beatsPerBar?: number;
  /**
   * Audio time "now", for scoring while the player is still going: notes whose window hasn't
   * closed yet and aren't played are "pending" instead of "missed", and don't count yet.
   */
  now?: number;
}

export type NoteRating = "good" | "ok" | "off" | "missed" | "pending";

export interface NoteResult {
  /** Index into the expected list. */
  index: number;
  time: number;
  bar: number;
  pass: number;
  pitch: number | null;
  id?: unknown;
  rating: NoteRating;
  /** The played event matched to this note, or null. */
  played: { time: number; pitch: number | null; index: number } | null;
  /** Played minus expected, in ms (after latency). Negative = early, positive = late. Null when not played. */
  offsetMs: number | null;
  /** True for a matched note whose pitch was wrong (null when pitch isn't checked). */
  pitchOk: boolean | null;
}

export interface ExtraNote {
  /** Index into the played list. */
  index: number;
  time: number;
  pitch: number | null;
  /** Bar and pass of the nearest expected note. */
  bar: number;
  pass: number;
}

export interface MatchTally {
  notes: number;
  matched: number;
  good: number;
  ok: number;
  off: number;
  missed: number;
  extra: number;
  wrongPitch: number;
  /** Average signed offset in ms (negative = rushing, positive = dragging), or null. */
  meanOffsetMs: number | null;
  /** Average distance from the beat in ms, or null. */
  meanAbsOffsetMs: number | null;
  /** 0–100. */
  score: number;
}

export interface BarSummary extends MatchTally {
  bar: number;
}

export interface PassSummary extends MatchTally {
  pass: number;
  /** Per-bar tallies within this pass. */
  bars: BarSummary[];
}

export interface MatchResult extends MatchTally {
  /** One result per expected note, in time order of the input list. */
  notes: number;
  results: NoteResult[];
  extras: ExtraNote[];
  /** Per bar, over every pass. */
  bars: BarSummary[];
  /** Per pass through a looped range, when notes have a `pass`; one entry (pass 0) otherwise. */
  passes: PassSummary[];
  /** "early", "late" or "centered", from the average offset. */
  tendency: "early" | "late" | "centered" | null;
  pending: number;
}

export const DEFAULT_WINDOWS = { goodMs: 35, okMs: 75, missMs: 150 } as const;

/**
 * What to tell the player about one note's timing (Bryan's rule, 20 December 2026): within the tool's
 * "good" window it is "You got it", with no figure to worry about; only further off does it say
 * "42 ms late" or "42 ms early". Give the same `goodMs` as to match.
 */
export function timingWords(
  offsetMs: number,
  goodMs: number = DEFAULT_WINDOWS.goodMs,
): string {
  if (Math.abs(offsetMs) <= goodMs) return "You got it";
  return `${Math.round(Math.abs(offsetMs))} ms ${offsetMs > 0 ? "late" : "early"}`;
}

const NOTE_STEPS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** MIDI number for a MIDI number or a note name ("C4", "Bb3", "F#"; octave 4 when missing). */
export function toMidi(pitch: PitchLike | undefined | null): number | null {
  if (pitch === undefined || pitch === null) return null;
  if (typeof pitch === "number")
    return Number.isFinite(pitch) ? Math.round(pitch) : null;
  const match = /^\s*([A-Ga-g])([#b♯♭x]*)(-?\d+)?\s*$/.exec(pitch);
  if (!match) return null;
  let midi = NOTE_STEPS[match[1]!.toUpperCase()]!;
  for (const accidental of match[2]!)
    midi +=
      accidental === "b" || accidental === "♭"
        ? -1
        : accidental === "x"
          ? 2
          : 1;
  return midi + (Number(match[3] ?? 4) + 1) * 12;
}

function playedPitch(input: Exclude<PlayedInput, number>): number | null {
  return toMidi(input.pitch ?? input.midi ?? input.note ?? null);
}

const SCORE_CREDIT: Record<"good" | "ok" | "off", number> = {
  good: 1,
  ok: 0.75,
  off: 0.4,
};

function tally(results: NoteResult[], extras: number): MatchTally {
  const counted = results.filter((r) => r.rating !== "pending");
  const matched = counted.filter((r) => r.offsetMs !== null);
  const count = (rating: NoteRating) =>
    counted.filter((r) => r.rating === rating).length;
  const wrongPitch = matched.filter((r) => r.pitchOk === false).length;
  const offsets = matched.map((r) => r.offsetMs!);
  let credit = 0;
  for (const r of matched)
    credit +=
      SCORE_CREDIT[r.rating as "good" | "ok" | "off"] *
      (r.pitchOk === false ? 0.5 : 1);
  const score = counted.length
    ? Math.round((100 * Math.max(0, credit - 0.5 * extras)) / counted.length)
    : extras
      ? 0
      : 100;
  return {
    notes: counted.length,
    matched: matched.length,
    good: count("good"),
    ok: count("ok"),
    off: count("off"),
    missed: count("missed"),
    extra: extras,
    wrongPitch,
    meanOffsetMs: offsets.length
      ? Math.round(offsets.reduce((a, b) => a + b, 0) / offsets.length)
      : null,
    meanAbsOffsetMs: offsets.length
      ? Math.round(
          offsets.reduce((a, b) => a + Math.abs(b), 0) / offsets.length,
        )
      : null,
    score,
  };
}

/**
 * Match played input to expected notes. Each expected note gets at most one played event and vice
 * versa, in order (no crossings), choosing the pairing that matches the most notes with the
 * smallest timing errors, and preferring right pitches over wrong ones. Notes expected at the same
 * time (a chord) can be played in any order: they pair by pitch.
 */
export function matchPerformance(
  expected: readonly ExpectedNote[],
  played: readonly PlayedInput[],
  options: MatchOptions = {},
): MatchResult {
  const goodMs = options.goodMs ?? DEFAULT_WINDOWS.goodMs;
  const okMs = Math.max(goodMs, options.okMs ?? DEFAULT_WINDOWS.okMs);
  const missMs = Math.max(okMs, options.missMs ?? DEFAULT_WINDOWS.missMs);
  const latency = (options.latencyMs ?? 0) / 1000;
  const beatsPerBar = options.beatsPerBar ?? 4;
  const secondsPerBeat = 60 / (options.bpm ?? 120);
  const start = options.start ?? 0;

  // Expected notes with absolute times, sorted (remembering their input index).
  const notes = expected
    .map((note, index) => {
      const time =
        note.time ??
        (note.beat !== undefined ? start + note.beat * secondsPerBeat : NaN);
      if (!Number.isFinite(time))
        throw new TypeError(
          `lab.score.match: expected note ${index} needs a "time" or a "beat"`,
        );
      const bar =
        note.bar ??
        (note.beat !== undefined ? Math.floor(note.beat / beatsPerBar) : 0);
      return {
        index,
        time,
        bar,
        pass: note.pass ?? 0,
        pitch: toMidi(note.pitch),
        id: note.id,
      };
    })
    .sort((a, b) => a.time - b.time || a.index - b.index);

  // Played events (note-offs are not attacks), sorted.
  const inputs = played
    .flatMap((input, index) => {
      if (typeof input === "number")
        return Number.isFinite(input)
          ? [{ index, time: input - latency, pitch: null as number | null }]
          : [];
      if (!input || !Number.isFinite(input.time) || input.type === "note-off")
        return [];
      return [{ index, time: input.time - latency, pitch: playedPitch(input) }];
    })
    .sort((a, b) => a.time - b.time || a.index - b.index);

  const pitchMode = options.pitch ?? "exact";
  const pitchOk = (want: number | null, got: number | null): boolean | null => {
    if (pitchMode === "ignore" || want === null || got === null) return null;
    return pitchMode === "pitch-class"
      ? (((want - got) % 12) + 12) % 12 === 0
      : want === got;
  };

  // Order-preserving alignment (like edit distance). A miss or an extra costs 1; a match costs
  // less than 1 (more for bigger errors, more for a wrong pitch), so matching always wins when
  // it's possible, and among matchings the closest one wins.
  const n = notes.length;
  const m = inputs.length;
  const window = missMs / 1000;
  // A note can only be matched inside its own window, so each row holds just those columns: `from[i]`
  // inputs come before note i's window, `to[i]` before its end. The rest follows without a table: left of
  // the row the note is missed, right of it the inputs are extras. That keeps long takes quick.
  const from = new Uint32Array(n + 1);
  const to = new Uint32Array(n + 1);
  const row = new Uint32Array(n + 2); // where each row starts in `cost` and `move`
  row[1] = 1;
  for (let i = 1; i <= n; i++) {
    const time = notes[i - 1]!.time;
    let first = from[i - 1]!;
    let last = to[i - 1]!;
    while (first < m && time - inputs[first]!.time > window) first++;
    while (last < m && inputs[last]!.time - time <= window) last++;
    from[i] = first;
    to[i] = last;
    row[i + 1] = row[i]! + last - first + 1;
  }
  const cost = new Float64Array(row[n + 1]!);
  const move = new Uint8Array(row[n + 1]!); // 1 = miss, 2 = extra, 3 = match
  /** The cost at a row's column, from its first on. */
  const costAt = (i: number, j: number) =>
    cost[row[i]! + Math.min(j, to[i]!) - from[i]!]! + Math.max(0, j - to[i]!);
  for (let i = 1; i <= n; i++) {
    for (let j = from[i]!; j <= to[i]!; j++) {
      const cell = row[i]! + j - from[i]!;
      let best = costAt(i - 1, j) + 1;
      let how = 1;
      if (j > from[i]!) {
        if (cost[cell - 1]! + 1 < best) {
          best = cost[cell - 1]! + 1;
          how = 2;
        }
        const error = Math.abs(inputs[j - 1]!.time - notes[i - 1]!.time);
        const wrong =
          pitchOk(notes[i - 1]!.pitch, inputs[j - 1]!.pitch) === false;
        const c =
          costAt(i - 1, j - 1) + 0.5 * (error / window) + (wrong ? 0.45 : 0);
        if (c < best) {
          best = c;
          how = 3;
        }
      }
      cost[cell] = best;
      move[cell] = how;
    }
  }

  const pairs = new Map<number, number>(); // note position → input position
  for (let i = n, j = m; i > 0; ) {
    if (j > to[i]!) j = to[i]!;
    const how = j < from[i]! ? 1 : move[row[i]! + j - from[i]!];
    if (how === 3) {
      pairs.set(i - 1, j - 1);
      i--;
      j--;
    } else if (how === 2) j--;
    else i--;
  }

  // A chord's notes have no order of their own, but the alignment above gave them one. Pair each
  // chord again by pitch, from what was played between the notes around it.
  for (let from = 0, to = 0, before = -1; from < n; from = to) {
    while (to < n && notes[to]!.time - notes[from]!.time < 0.001) to++;
    const chord = Array.from({ length: to - from }, (_, k) => from + k);
    if (chord.length > 1) {
      let next = to;
      while (next < n && !pairs.has(next)) next++;
      const after = pairs.get(next) ?? m;
      const judge = (i: number, j: number) =>
        pitchOk(notes[i]!.pitch, inputs[j]!.pitch);
      const off = (i: number, j: number) =>
        Math.abs(inputs[j]!.time - notes[i]!.time);
      // Notes with their right pitch (or none to judge) keep it; the rest choose again.
      const open = chord.filter(
        (i) => !pairs.has(i) || judge(i, pairs.get(i)!) === false,
      );
      const given = open.flatMap((i) => pairs.get(i) ?? []);
      const kept = new Set(chord.map((i) => pairs.get(i)));
      for (const j of given) kept.delete(j);
      const free = new Set<number>();
      for (let j = before + 1; j < after; j++) if (!kept.has(j)) free.add(j);
      for (const i of open) pairs.delete(i);
      let left = given.length;
      for (const i of open) {
        let best = -1;
        for (const j of free)
          if (
            judge(i, j) === true &&
            off(i, j) <= window &&
            (best < 0 || off(i, j) < off(i, best))
          )
            best = j;
        if (best < 0) continue;
        pairs.set(i, best);
        free.delete(best);
        left--;
      }
      // As many notes stay matched as before: wrong keys count against the notes still open.
      const wrong = given.filter((j) => free.has(j));
      for (const i of open) {
        if (left <= 0) break;
        if (pairs.has(i)) continue;
        pairs.set(i, wrong.shift()!);
        left--;
      }
    }
    for (const i of chord) before = Math.max(before, pairs.get(i) ?? -1);
  }
  const claimed = new Set(pairs.values());
  const extraPositions = inputs.map((_, j) => j).filter((j) => !claimed.has(j));

  const now = options.now;
  const results: NoteResult[] = notes.map((note, position) => {
    const inputPosition = pairs.get(position);
    const base = {
      index: note.index,
      time: note.time,
      bar: note.bar,
      pass: note.pass,
      pitch: note.pitch,
      ...(note.id !== undefined ? { id: note.id } : {}),
    };
    if (inputPosition === undefined) {
      const open = now !== undefined && note.time + window > now;
      return {
        ...base,
        rating: open ? "pending" : "missed",
        played: null,
        offsetMs: null,
        pitchOk: null,
      };
    }
    const input = inputs[inputPosition]!;
    const offsetMs = Math.round((input.time - note.time) * 1000 * 10) / 10;
    const distance = Math.abs(offsetMs);
    return {
      ...base,
      rating: distance <= goodMs ? "good" : distance <= okMs ? "ok" : "off",
      played: { time: input.time, pitch: input.pitch, index: input.index },
      offsetMs,
      pitchOk: pitchOk(note.pitch, input.pitch),
    };
  });

  /** The first note at `time` or later. */
  const firstFrom = (time: number) => {
    let low = 0;
    let high = n;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (notes[middle]!.time < time) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const nearest = (time: number) => {
    const next = firstFrom(time);
    const after = notes[next];
    const before = next ? notes[firstFrom(notes[next - 1]!.time)] : undefined;
    const found =
      before && (!after || time - before.time <= after.time - time)
        ? before
        : after;
    return { bar: found?.bar ?? 0, pass: found?.pass ?? 0 };
  };
  const extras: ExtraNote[] = extraPositions.map((position) => {
    const input = inputs[position]!;
    return {
      index: input.index,
      time: input.time,
      pitch: input.pitch,
      ...nearest(input.time),
    };
  });

  const byBar = (rs: NoteResult[], es: ExtraNote[]) =>
    [...new Set([...rs.map((r) => r.bar), ...es.map((e) => e.bar)])]
      .sort((a, b) => a - b)
      .map((bar) => ({
        bar,
        ...tally(
          rs.filter((r) => r.bar === bar),
          es.filter((e) => e.bar === bar).length,
        ),
      }));
  const bars = byBar(results, extras);
  const passNumbers = [
    ...new Set([
      0,
      ...results.map((r) => r.pass),
      ...extras.map((e) => e.pass),
    ]),
  ].sort((a, b) => a - b);
  const passes = passNumbers.map((pass) => {
    const rs = results.filter((r) => r.pass === pass);
    const es = extras.filter((e) => e.pass === pass);
    return { pass, ...tally(rs, es.length), bars: byBar(rs, es) };
  });

  const total = tally(results, extras.length);
  const tendency =
    total.meanOffsetMs === null
      ? null
      : Math.abs(total.meanOffsetMs) < 10
        ? "centered"
        : total.meanOffsetMs < 0
          ? "early"
          : "late";
  // Results in the order the tool gave the notes.
  results.sort((a, b) => a.index - b.index);
  return {
    ...total,
    results,
    extras,
    bars,
    passes,
    tendency,
    pending: results.filter((r) => r.rating === "pending").length,
  };
}
