/**
 * How surely a leak is told from no leak: each scene is 24 s, cut into the stretches a check hears.
 * `npx tsx tests/bench/lesson-echo/detect.ts [seeds] [stretch seconds]`; prints one JSON line per scene and stretch.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { checkEcho, EchoVerdict } from "../../../apps/web/src/live/echo/echo-match";
import * as S from "./sounds";

const [seeds = 8, stretch = 4] = process.argv.slice(2, 4).map(Number);
const shard = process.env.SHARD === undefined ? -1 : Number(process.env.SHARD);
const jobs = Math.max(1, Math.min(4, cpus().length));

const LONG = 24;
const TUNES = ["piano", "flute", "nylon-guitar", "alto-sax", "cello", "organ"];
const DELAYS = [0.03, 0.08, 0.16, 0.24, 0.33, 0.45, 0.6];
function* scenes(seed: number) {
  const n = LONG * S.RATE;
  const r = S.random(seed + 1);
  const tune = TUNES[seed % TUNES.length]!;
  const other = TUNES[(seed + 1 + Math.floor(r() * 4)) % TUNES.length]!;
  const notes = S.phrase(seed, LONG);
  const quiet = S.hush(seed, n, -62);
  const theirRoom = S.hush(seed + 50, n, -60);
  const heard = (x: Float32Array) => S.opus(S.mix(x, theirRoom));
  const sources: Record<string, Float32Array> = {
    speech: S.at(S.speech(seed, LONG), -24),
    tune: S.at(S.play(tune, notes, LONG), -22),
    chords: S.at(
      S.play(seed % 2 ? "piano" : "steel-guitar", S.chords(seed, LONG), LONG),
      -20,
    ),
  };
  const mine = S.at(S.play(other, S.phrase(seed + 40, LONG, 55), LONG), -20);
  const unison = S.at(S.play(other, S.byHand(notes, seed, 0.02), LONG), -20);
  const twin = S.at(S.play(tune, S.byHand(notes, seed, 0.012), LONG), -20);
  const twinExact = S.at(S.play(tune, S.byHand(notes, seed, 0), LONG), -20);
  const drift = [0, 60, -120, 200][seed % 4]!;

  // Leaks (skipped with NONE=1, to look at many more lessons without one): quiet room, talking over it, playing over it, the same notes over it.
  for (const [from, x] of Object.entries(process.env.NONE ? {} : sources)) {
    const remote = heard(x);
    const delay = DELAYS[(seed * 3 + from.length) % DELAYS.length]!;
    const came = S.leak(remote, { seed, delay, drift, bent: (seed % 3) / 2 });
    for (const level of [0, -10, -20, -30, -40]) {
      const e = came.map((v) => v * S.db(level));
      const leaks = { leak: true, from, level, delay };
      yield { ...leaks, over: "nothing", remote, mic: S.mix(e, quiet) };
      yield { ...leaks, over: "playing", remote, mic: S.mix(e, quiet, mine) };
      if (from === "tune")
        yield {
          ...leaks,
          over: "unison",
          remote,
          mic: S.mix(e, quiet, unison),
        };
    }
  }
  // No leak.
  const none = { leak: false, level: null, delay: null };
  const tuneIn = heard(sources.tune!);
  const speechIn = heard(sources.speech!);
  yield { ...none, from: "tune", over: "silence", remote: tuneIn, mic: quiet };
  yield {
    ...none,
    from: "tune",
    over: "playing",
    remote: tuneIn,
    mic: S.mix(mine, quiet),
  };
  yield {
    ...none,
    from: "speech",
    over: "playing",
    remote: speechIn,
    mic: S.mix(mine, quiet),
  };
  yield {
    ...none,
    from: "speech",
    over: "speech",
    remote: speechIn,
    mic: S.mix(S.at(S.speech(seed + 5, LONG), -24), quiet),
  };
  yield {
    ...none,
    from: "tune",
    over: "unison",
    remote: tuneIn,
    mic: S.mix(unison, quiet),
  };
  yield {
    ...none,
    from: "tune",
    over: "same sampled instrument in unison",
    remote: tuneIn,
    mic: S.mix(twin, quiet),
  };
  yield {
    ...none,
    from: "tune",
    over: "the same file",
    remote: S.late(tuneIn, 0.1),
    mic: S.mix(S.late(twinExact, 0.25), quiet),
  };
  // Both on digital instruments straight into the call, which share exact pitches.
  for (const [how, ring] of [
    ["plucked", 3],
    ["held", 0],
  ] as const) {
    const digital = S.opus(S.at(S.synth(notes, LONG, ring), -22));
    const part = S.synth(S.phrase(seed + 40, LONG, 60), LONG, ring);
    const same = S.synth(S.byHand(notes, seed, 0.015), LONG, ring);
    yield {
      ...none,
      from: `synth, ${how}`,
      over: "synth, another part",
      remote: digital,
      mic: S.mix(S.at(part, -20), S.hush(seed, n, -75)),
    };
    yield {
      ...none,
      from: `synth, ${how}`,
      over: "the same synth in unison",
      remote: digital,
      mic: S.mix(S.at(same, -20), S.hush(seed, n, -75)),
    };
  }
  // The other person's speakers leak: they send my playing back, late by the way there and back.
  for (const [i, trip] of [0.09, 0.12, 0.15, 0.2, 0.3, 0.45].entries()) {
    if (i % 2 !== seed % 2) continue;
    for (const level of [0, -12]) {
      const back = S.leak(mine, { seed: seed + 3, delay: trip }).map(
        (v) => v * S.db(level),
      );
      yield {
        ...none,
        from: "my playing back",
        over: `playing, ${trip}`,
        remote: S.opus(S.mix(back, theirRoom)),
        mic: S.mix(mine, quiet),
      };
    }
  }
  // The shared click: in their microphone (their speakers), and in mine from headphones, faintly.
  const bpm = 60 + Math.floor(r() * 100);
  const net = 0.05 + 0.1 * r();
  const theirs = S.leak(S.clicks(bpm, 0.5, LONG), { seed, delay: 0.03 });
  const remote = S.opus(S.late(S.mix(theirs, sources.tune!, theirRoom), net));
  yield {
    ...none,
    from: "tune and click",
    over: "playing",
    remote,
    mic: S.mix(mine, quiet),
  };
  for (const level of [-35, -20]) {
    const faint = S.leak(S.clicks(bpm, 0.5, LONG), {
      seed: seed + 9,
      delay: 0.02,
      ring: 0.1,
    }).map((v) => v * S.db(level));
    yield {
      ...none,
      from: "tune and click",
      over: `click in my headphones ${level}`,
      remote,
      mic: S.mix(faint, quiet),
    };
    yield {
      ...none,
      from: "tune and click",
      over: `playing, click in my headphones ${level}`,
      remote,
      mic: S.mix(faint, quiet, mine),
    };
  }
}

if (shard < 0) {
  const file = `${S.CACHE}/detect${process.env.ONLY ?? (process.env.NONE ? "-none" : "")}-${stretch}s.jsonl`;
  mkdirSync(S.CACHE, { recursive: true });
  const parts = await Promise.all(
    Array.from(
      { length: jobs },
      (_, i) =>
        new Promise<string>((done, fail) => {
          const child = spawn(
            process.execPath,
            [
              "--import",
              "tsx",
              fileURLToPath(import.meta.url),
              String(seeds),
              String(stretch),
            ],
            {
              env: { ...process.env, SHARD: String(i) },
              stdio: ["ignore", "pipe", "inherit"],
            },
          );
          let out = "";
          child.stdout.on("data", (d) => (out += d));
          child.on("close", (code) =>
            code ? fail(new Error(`shard ${i}`)) : done(out),
          );
        }),
    ),
  );
  writeFileSync(file, parts.join(""));
  console.log(file);
} else
  for (let seed = shard; seed < seeds; seed += jobs)
    for (const { remote, mic, ...about } of scenes(seed)) {
      if (process.env.ONLY && !about.from.includes(process.env.ONLY)) continue;
      const size = stretch * S.RATE;
      const verdict = new EchoVerdict();
      for (let i = 0; (i + 1) * size <= mic.length; i++) {
        const t = performance.now();
        const check = checkEcho(
          mic.slice(i * size, (i + 1) * size),
          remote.slice(i * size, (i + 1) * size),
          S.RATE,
        );
        const ms = Math.round(performance.now() - t);
        const said = verdict.add(check, i * stretch);
        console.log(
          JSON.stringify({
            ...check,
            seed,
            i,
            ...about,
            clear: +check.clear.toFixed(1),
            found: +check.delay.toFixed(4),
            said,
            ms,
          }),
        );
      }
    }
