/**
 * Tap bench (docs/features/tools/listening-bench.md): clicks and claps at known offsets through the SDK's
 * onset detector, as the app's microphone worklet runs it, quiet, in a noisy room, over a running
 * metronome and through a phone microphone stand-in.
 *
 * Check recall, extra attacks and timing separately. The report goes to
 * `.cache/listening-bench/tap-report.md`.
 *
 * Short by default, so it runs with the other tests (24 taps a case). The full run is one command:
 * `npm run listen:tap` (`LISTEN_FULL=1`), 144 taps a case, under a minute.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { OnsetDetector } from "../../packages/sdk/src/input/analysis";
import { detectAll } from "../../packages/sdk/src/input/clap-audio";
import { CACHE, canDecode, RATE } from "./tuner/samples";
import { markdown, match, summarize, type Cell } from "./tap/score";
import {
  ATTACKS,
  CONDITIONS,
  LEVELS,
  onsetIndex,
  track,
  type Attack,
  type Condition,
} from "./tap/signals";

const FULL = process.env.LISTEN_FULL === "1";
const SEEDS = FULL ? [1, 2, 3, 4, 5, 6] : [1];
const TAPS = 24;
const LONG = FULL ? 10 * 60_000 : 120_000;
const cells: Cell[] = [];

function run(attack: Attack, condition: Condition, level: number): Cell {
  const cell: Cell = {
    attack: attack.name,
    condition,
    level,
    taps: 0,
    found: 0,
    extra: 0,
    errors: [],
  };
  for (const seed of SEEDS) {
    const played = track({ attack, condition, level, taps: TAPS, seed });
    const found = detectAll(
      new OnsetDetector({ sampleRate: RATE }),
      played.audio,
      RATE,
    ).map((o) => o.time);
    // Taps first, so truth index below TAPS is a tap and the rest are clicks.
    const { taken, extra } = match([...played.taps, ...played.clicks], found);
    cell.taps += played.taps.length;
    cell.extra += extra;
    played.taps.forEach((time, i) => {
      const onset = taken.get(i);
      if (onset === undefined) return;
      cell.found++;
      cell.errors.push(found[onset]! - time);
    });
  }
  return cell;
}

describe("tap bench", () => {
  afterAll(() => {
    if (!cells.length) return;
    mkdirSync(CACHE, { recursive: true });
    const name = `tap-report${FULL ? "" : "-short"}.md`;
    writeFileSync(
      join(CACHE, name),
      markdown(cells, {
        mode: FULL ? "full" : "short",
        when: new Date().toISOString().slice(0, 16).replace("T", " "),
      }),
    );
    if (FULL) console.log(`Tap bench report: ${join(CACHE, name)}`);
  });

  it("puts each attack's onset exactly where the plan says (the bench's own ruler)", () => {
    for (const attack of ATTACKS.filter((a) => !a.recorded || canDecode())) {
      const played = track({
        attack,
        condition: "quiet room",
        level: 0.5,
        taps: 3,
        seed: 5,
      });
      const sound = attack.render(5000);
      const lag = onsetIndex(sound);
      expect(lag, `${attack.name} onset`).toBeGreaterThanOrEqual(0);
      // The first tap: the loud sample at a tenth of the peak is at its planned time.
      const at = Math.round(played.taps[0]! * RATE);
      expect(
        Math.abs(played.audio[at]!),
        `${attack.name} level`,
      ).toBeGreaterThan(0.5 * 0.1 - 0.02);
      // And the offset it is given is the offset it has.
      expect(played.offsets[0]!).toBeCloseTo(played.taps[0]! - 0.5, 6);
    }
  });

  it("reports one attack per backing click with no player", () => {
    const played = track({
      attack: ATTACKS[0]!,
      condition: "click running",
      level: 0,
      taps: TAPS,
      seed: 17,
    });
    const found = detectAll(
      new OnsetDetector({ sampleRate: RATE }),
      played.audio,
      RATE,
    );
    expect(found).toHaveLength(played.clicks.length);
    found.forEach((hit, i) =>
      expect(Math.abs(hit.time - played.clicks[i]!)).toBeLessThan(0.005),
    );
  });

  it(
    "clicks and claps at known offsets, under each condition",
    { timeout: LONG },
    () => {
      for (const attack of ATTACKS) {
        if (attack.recorded && !canDecode()) continue;
        for (const condition of CONDITIONS) {
          // A metronome's click over the running metronome isn't a tap: claps and percussion only.
          if (condition === "click running" && attack.metronome) continue;
          for (const level of LEVELS) cells.push(run(attack, condition, level));
        }
      }
      // The full kit needs a local decoder. Keep the synthetic-only smoke test everywhere.
      for (const condition of CONDITIONS) {
        const result = summarize(
          cells.filter((c) => c.condition === condition),
        );
        expect(result.foundPercent, condition).toBeGreaterThan(0);
        if (!canDecode()) continue;
        const noisy = condition === "noisy room";
        const click = condition === "click running";
        expect(result.foundPercent, condition).toBeGreaterThanOrEqual(
          noisy ? 72 : click ? 82 : 99,
        );
        expect(result.extra / result.taps, condition).toBeLessThan(
          noisy ? 0.05 : 0.03,
        );
        expect(result.p95, condition).toBeLessThan(
          noisy || click ? 0.012 : 0.005,
        );
      }
    },
  );
});
