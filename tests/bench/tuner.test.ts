/**
 * Tuner bench (docs/features/tools/listening-bench.md): the real pitch code, fed made-up tones and the
 * band's recorded notes, clean and under room noise, a running click and a phone microphone.
 *
 * It measures; it doesn't judge. The tests fail only when the bench itself is broken (its reference
 * isn't exact, or a condition produced no readings at all). Numbers that miss the plan's targets are
 * marked in the report, `.cache/listening-bench/tuner-report.md` (and its numbers in `tuner-report.json`).
 *
 * Short by default, so it runs with the other tests (one note from every third instrument, 1 s, every
 * fourteenth semitone of the made-up tones; all of them took about 84 s of the unit run under load,
 * 20 December test trim). The full run is one command: `npm run listen:tuner`
 * (`LISTEN_FULL=1`), every recorded note for 3 s and every semitone, about ten minutes.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { apply, CONDITIONS, seedOf } from "./tuner/conditions";
import { listen, WINDOW } from "./tuner/listen";
import {
  cents,
  measureReference,
  REFERENCE_VERSION,
  type Reference,
} from "./tuner/reference";
import {
  markdown,
  score,
  summarize,
  tunerJson,
  type Case,
} from "./tuner/report";
import {
  CACHE,
  canDecode,
  loadNote,
  RATE,
  recordedNotes,
  type RecordedNote,
} from "./tuner/samples";
import { syntheticNote, TIMBRES } from "./tuner/synthetic";

const FULL = process.env.LISTEN_FULL === "1";
const SECONDS = FULL ? 3 : 1;
const HALF = WINDOW / 2 / RATE;
const LONG = FULL ? 60 * 60_000 : 120_000;
const cases: Case[] = [];

/** References are slow to measure (a long FFT per note): kept beside the decoded files. */
function references() {
  const path = join(CACHE, "references.json");
  type Saved = { mtimeMs: number; version?: number; ref: Reference | null };
  const saved: Record<string, Saved> = existsSync(path)
    ? (JSON.parse(readFileSync(path, "utf8")) as Record<string, Saved>)
    : {};
  return {
    get(note: RecordedNote, samples: Float32Array) {
      const mtimeMs = statSync(
        join(CACHE, "pcm", note.file.replace(/\.mp3$/, ".wav")),
      ).mtimeMs;
      const hit = saved[note.file];
      if (hit && hit.mtimeMs === mtimeMs && hit.version === REFERENCE_VERSION)
        return hit.ref;
      const ref = measureReference(samples, RATE, note.named);
      saved[note.file] = { mtimeMs, version: REFERENCE_VERSION, ref };
      return ref;
    },
    save() {
      writeFileSync(path, JSON.stringify(saved));
    },
  };
}

/** Short runs take every third instrument's middle note (its loud layer's first take). */
function pick(notes: RecordedNote[]) {
  if (FULL) return notes;
  const byInstrument = new Map<string, RecordedNote[]>();
  for (const note of notes)
    if (note.layer !== "soft")
      byInstrument.set(note.instrument, [
        ...(byInstrument.get(note.instrument) ?? []),
        note,
      ]);
  return [...byInstrument.values()]
    .filter((_, i) => i % 3 === 0)
    .map((list) => list[Math.floor(list.length / 2)]!);
}

describe("tuner bench", () => {
  afterAll(() => {
    if (!cases.length) return;
    mkdirSync(CACHE, { recursive: true });
    const report = markdown(cases, {
      mode: FULL ? "full" : "short",
      seconds: SECONDS,
      when: new Date().toISOString().slice(0, 16).replace("T", " "),
    });
    writeFileSync(
      join(CACHE, `tuner-report${FULL ? "" : "-short"}.md`),
      report,
    );
    // The same numbers as data, for scripts/bench/accuracy-data.ts.
    writeFileSync(
      join(CACHE, `tuner-report${FULL ? "" : "-short"}.json`),
      JSON.stringify(
        tunerJson(cases, {
          mode: FULL ? "full" : "short",
          seconds: SECONDS,
          when: new Date().toISOString().slice(0, 16).replace("T", " "),
        }),
        null,
        1,
      ),
    );
    if (FULL)
      console.log(`Tuner bench report: ${join(CACHE, "tuner-report.md")}`);
  });

  // 25 notes through the reference's long transforms: CPU work like the bench's other tests, so the
  // same budget (half the work since 18 December, and still 3.5 s at a load average of 24).
  it(
    "measures a note's true pitch to a hundredth of a cent (the bench's own ruler)",
    { timeout: LONG },
    () => {
      for (const [name, timbre] of Object.entries(TIMBRES))
        for (const midi of [21, 40, 69, 96, 108]) {
          const { samples, hz } = syntheticNote(midi, timbre, RATE, 2);
          const ref = measureReference(samples, RATE, midi);
          expect(ref, `${name} ${midi}`).not.toBeNull();
          expect(Math.abs(cents(ref!.hz, hz)), `${name} ${midi}`).toBeLessThan(
            0.01,
          );
        }
    },
  );

  it("made-up tones, A0 to C8", { timeout: LONG }, () => {
    // Every semitone, or every fourteenth (A0, B1, … and C8, the top) in a short run.
    const notes = Array.from({ length: 88 }, (_, i) => 21 + i).filter(
      (midi) => FULL || (midi - 21) % 14 === 0 || midi === 108,
    );
    for (const [name, timbre] of Object.entries(TIMBRES))
      for (const midi of notes) {
        const { samples, hz } = syntheticNote(midi, timbre, RATE, 1);
        const heard = listen(samples, RATE, { seconds: 1, level: 0.2 });
        const trueMidi = Math.round(69 + 12 * Math.log2(hz / 440));
        cases.push(
          score(
            heard,
            {
              source: "synthetic",
              instrument: name,
              label: `${["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][midi % 12]}${Math.floor(midi / 12) - 1} ${name}`,
              condition: "clean",
              trueHz: hz,
              trueMidi,
              centsFromNamed: cents(hz, 440 * 2 ** ((midi - 69) / 12)),
              wobble: 0,
              steadyStart: 0.02,
              steadyEnd: 0.95,
              subOctave: false,
            },
            HALF,
          ),
        );
      }
    expect(
      summarize(cases.filter((c) => c.source === "synthetic")).readings,
    ).toBeGreaterThan(0);
  });

  it.skipIf(!canDecode())(
    "recorded notes, clean and under each condition",
    { timeout: LONG },
    () => {
      const refs = references();
      for (const note of pick(recordedNotes())) {
        const samples = loadNote(note.file);
        const ref = refs.get(note, samples);
        if (!ref) continue;
        for (const condition of CONDITIONS) {
          const input = apply(
            samples,
            RATE,
            condition,
            ref.level,
            seedOf(note.file),
          );
          const heard = listen(input, RATE, {
            seconds: SECONDS,
            level: ref.level,
          });
          cases.push(
            score(
              heard,
              {
                source: "recorded",
                instrument: note.instrument,
                label: note.file.replace(/\.mp3$/, ""),
                condition,
                trueHz: ref.hz,
                trueMidi: ref.midi,
                centsFromNamed: ref.centsFromNamed,
                wobble: ref.wobble,
                steadyStart: ref.start,
                steadyEnd: ref.end,
                subOctave: ref.subOctave,
              },
              HALF,
            ),
          );
        }
      }
      refs.save();
      for (const condition of CONDITIONS)
        expect(
          summarize(
            cases.filter(
              (c) => c.source === "recorded" && c.condition === condition,
            ),
          ).readings,
          condition,
        ).toBeGreaterThan(0);
    },
  );
});
