/**
 * Chord bench (docs/features/tools/listening-bench.md): triads and sevenths built from the band's recorded
 * guitar and piano notes, through both of the app's chord paths, the microphone's live one
 * (chordPitches) and the recording's (Basic Pitch, then lab.theory.chordTimeline and chordsIn).
 *
 * It measures; it doesn't judge. The tests fail only when the bench itself is broken (the app's code
 * no longer runs the way the bench runs it, or a path gave no readings). The report goes to
 * `.cache/listening-bench/chords-report.md`.
 *
 * Short by default, so it runs with the other tests: the microphone path hears C's nine chords on piano
 * and one guitar, Basic Pitch three of them on piano. The full run is one command:
 * `npm run listen:chords` (`LISTEN_FULL=1`), every root on all four instruments, about a quarter of an hour.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { chordPitches } from "../../apps/web/src/sandbox/chord-chart/chord-spectrum";
import {
  chord,
  CLIP_SECONDS,
  INSTRUMENTS,
  LEVEL,
  QUALITIES,
  renderChord,
  STRUM_AT,
  voicing,
  type Chord,
  type Instrument,
} from "./chords/build";
import {
  AGREE,
  FFT_SIZE,
  KEEP,
  listenChord,
  POLL_SECONDS,
  spectrumAt,
} from "./chords/mic-path";
import {
  markdown,
  micSummary,
  recordingSummary,
  scoreMic,
  type Case,
} from "./chords/report";
import { tensorCount, theory, transcribeClip } from "./chords/recording-path";
import { apply, seedOf, type Condition } from "./tuner/conditions";
import { CACHE, canDecode, RATE } from "./tuner/samples";

const FULL = process.env.LISTEN_FULL === "1";
const LONG = FULL ? 90 * 60_000 : 300_000;
const ROOTS = FULL ? Array.from({ length: 12 }, (_, i) => i) : [0];
const PLAYERS: readonly Instrument[] = FULL
  ? INSTRUMENTS
  : ["nylon-guitar", "piano"];
/** The recording path is a second a clip, so it takes fewer conditions than the microphone's. */
const MIC_CONDITIONS: Condition[] = FULL
  ? ["clean", "room noise", "click", "phone mic"]
  : ["clean", "room noise", "phone mic"];
const RECORDING_CONDITIONS: Condition[] = FULL
  ? ["clean", "phone mic"]
  : ["clean"];
/**
 * Basic Pitch takes seconds a clip, so the short run sends it three chords on one instrument: enough to
 * show the path still works and leaks no tensors. All 18 took about 85 s of the unit run under load
 * (20 December test trim); the measurement itself is `npm run listen:chords`.
 */
const recordingRuns = (): [Instrument, Chord][] =>
  FULL
    ? PLAYERS.flatMap((i) => chords().map((c): [Instrument, Chord] => [i, c]))
    : chords()
        .filter((c) => ["", "m", "7"].includes(c.quality.suffix))
        .map((c): [Instrument, Chord] => ["piano", c]);
/** The mic readings judged start once the whole spectrum window is inside the ringing chord. */
const JUDGE_FROM = STRUM_AT + 0.2;

const cases: Case[] = [];
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const source = (path: string) => readFileSync(join(ROOT, path), "utf8");

function chords(): Chord[] {
  return ROOTS.flatMap((root) => QUALITIES.map((q) => chord(root, q)));
}

/** The chord as the microphone or a recording hears it under `condition`. */
function heard(c: Chord, instrument: Instrument, condition: Condition) {
  const clean = renderChord(c, instrument);
  return apply(
    clean,
    RATE,
    condition,
    LEVEL,
    seedOf(`${instrument}/${c.name}`),
  );
}

/** The chart's and the guess's answers for the notes of one clip. */
async function hearRecording(c: Chord, audio: Float32Array) {
  const notes = await transcribeClip(audio, RATE);
  const span = (item: { time: number; end: number }) =>
    Math.min(item.end, CLIP_SECONDS) - Math.max(item.time, STRUM_AT);
  const chart = theory
    .chordTimeline(notes)
    .reduce<
      ReturnType<typeof theory.chordTimeline>[number] | undefined
    >((best, item) => (!best || span(item) > span(best) ? item : best), undefined);
  const group = theory
    .chordsIn(notes)
    .reduce<
      ReturnType<typeof theory.chordsIn>[number] | undefined
    >((best, g) => (!best || g.midi.length > best.midi.length ? g : best), undefined);
  const guess = group?.names[0] ?? "";
  const named = guess ? theory.Chord.get(guess) : null;
  return {
    notes: notes.length,
    chart: chart?.text ?? "",
    chartRight: chart?.root === c.root && chart.quality === c.quality.suffix,
    rootRight: chart?.root === c.root,
    guess,
    guessRight:
      !!named &&
      !named.empty &&
      theory.Note.chroma(named.tonic!) === c.root &&
      new Set(named.notes.map((n) => theory.Note.chroma(n))).size ===
        c.classes.length &&
      named.notes.every((n) => c.classes.includes(theory.Note.chroma(n)!)),
  };
}

describe("chord bench", () => {
  afterAll(() => {
    if (!cases.length) return;
    mkdirSync(CACHE, { recursive: true });
    const name = `chords-report${FULL ? "" : "-short"}.md`;
    writeFileSync(
      join(CACHE, name),
      markdown(cases, {
        mode: FULL ? "full" : "short",
        when: new Date().toISOString().slice(0, 16).replace("T", " "),
        roots: ROOTS,
      }),
    );
    if (FULL) console.log(`Chord bench report: ${join(CACHE, name)}`);
  });

  it("runs the app's chord code the way the app does", () => {
    const input = source("apps/web/src/sandbox/input.ts");
    expect(input).toContain("context.sampleRate > 60000 ? 16384 : 8192");
    expect(input).toContain("spectrum.smoothingTimeConstant = 0");
    expect(input).toContain(`}, ${POLL_SECONDS * 1000});`);
    expect(FFT_SIZE).toBe(8192);
    const tool = source("templates/chord-change-minute.html");
    expect(tool).toContain(`if (recent.length > ${KEEP}) recent.shift();`);
    expect(tool).toContain(`counts.get(pc) >= ${AGREE}`);
  });

  it("hears a lone sine as its note (the bench's own analyser)", () => {
    const sine = Float32Array.from(
      { length: FFT_SIZE },
      (_, i) => 0.3 * Math.sin((2 * Math.PI * 440 * i) / RATE),
    );
    expect(
      chordPitches(spectrumAt(sine, sine.length), RATE / FFT_SIZE),
    ).toEqual([69]);
  });

  it("voices each chord with exactly its own pitch classes", () => {
    for (let root = 0; root < 12; root++)
      for (const q of QUALITIES)
        for (const instrument of INSTRUMENTS) {
          const c = chord(root, q);
          const played = voicing(c, instrument);
          expect(
            [...new Set(played.map((m) => m % 12))].sort((a, b) => a - b),
            `${c.name} ${instrument}`,
          ).toEqual(c.classes);
          expect(Math.min(...played)! % 12, `${c.name} bass`).toBe(root);
        }
  });

  it.skipIf(!canDecode())(
    "the microphone path, every chord under each condition",
    { timeout: LONG },
    () => {
      for (const instrument of PLAYERS)
        for (const c of chords())
          for (const condition of MIC_CONDITIONS)
            cases.push({
              chord: c,
              instrument,
              condition,
              mic: scoreMic(
                listenChord(heard(c, instrument, condition), RATE),
                c,
                JUDGE_FROM,
              ),
            });
      for (const condition of MIC_CONDITIONS)
        expect(
          micSummary(cases.filter((c) => c.condition === condition)).readings,
          condition,
        ).toBeGreaterThan(0);
    },
  );

  it.skipIf(!canDecode())(
    "the recording path, chords through Basic Pitch (every chord in the full run)",
    { timeout: LONG },
    async () => {
      let tensors: number | undefined;
      for (const [instrument, c] of recordingRuns())
        for (const condition of RECORDING_CONDITIONS) {
          const recording = await hearRecording(
            c,
            heard(c, instrument, condition),
          );
          const at = cases.find(
            (other) =>
              other.instrument === instrument &&
              other.condition === condition &&
              other.chord.name === c.name,
          );
          if (at) at.recording = recording;
          else cases.push({ chord: c, instrument, condition, recording });
          // The model's tensors must not pile up over hundreds of clips.
          tensors ??= tensorCount();
          expect(tensorCount()).toBeLessThanOrEqual(tensors + 5);
        }
      for (const condition of RECORDING_CONDITIONS) {
        const list = cases.filter((c) => c.condition === condition);
        expect(recordingSummary(list).chords, condition).toBeGreaterThan(0);
        expect(
          list.filter((c) => c.recording && c.recording.notes > 0).length,
          `${condition}: clips with notes`,
        ).toBeGreaterThan(0);
      }
    },
  );
});
