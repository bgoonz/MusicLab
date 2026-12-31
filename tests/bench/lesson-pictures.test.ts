// The test set for reading lesson notes from a picture, its scoring and its trial script. Asks no AI.
import { statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { LessonReadingSchema } from "../../packages/protocol/src/ai/lesson-picture";
import { checkReading } from "../../packages/sdk/src/lesson-picture/checks";
import { askModel, type Permission } from "./lesson-pictures/ask";
import {
  names,
  pictureOf,
  rightAnswer,
  savedAnswer,
  STAND_INS,
} from "./lesson-pictures/files";
import { PAGES } from "./lesson-pictures/pages";
import { scorePage, scoreSet } from "./lesson-pictures/run";
import { score, shows } from "./lesson-pictures/score";
import { judge } from "./lesson-pictures/targets";
import type { Unit } from "./lesson-pictures/units";

describe("the test set", () => {
  it("has a small picture for every page", () => {
    const sizes = names.map((name) => statSync(pictureOf(name)).size);
    expect(Math.max(...sizes)).toBeLessThan(150_000);
    expect(sizes.reduce((a, b) => a + b)).toBeLessThan(1_500_000);
  });

  it.each(PAGES)("$name: drawn from what pages.ts says", (page) => {
    const right = rightAnswer(page.name);
    expect(LessonReadingSchema.parse(right.reading)).toEqual(right.reading);
    // Changed a page? Draw it again: npx tsx tests/bench/lesson-pictures/draw.ts <name>
    expect(right.reading.title).toBe(page.title);
    expect(right.mustNot).toEqual(page.mustNot ?? []);
    expect(
      right.reading.blocks.map(({ picture: _p, at: _a, ...rest }) => rest),
    ).toEqual(
      page.items.flatMap((item) =>
        item.right ? [{ sure: true, doubt: null, ...item.right }] : [],
      ),
    );
  });

  it.each(names)(
    "%s: our checks find nothing wrong with the right answer",
    (name) => {
      const { reading } = rightAnswer(name);
      expect(checkReading(reading).flat()).toEqual([]);
    },
  );

  it.each(names)("%s: the right answer scores as all right", (name) => {
    const right = rightAnswer(name);
    const { own, checked } = scorePage(right, right.reading);
    for (const result of [own, checked]) {
      expect(result.remarks).toEqual([]);
      expect(result.mustNot.filter((m) => m.found)).toEqual([]);
      for (const tally of Object.values(result.kinds)) {
        expect(tally.right).toBe(tally.onPage);
        expect(tally.needlessMark).toBe(0);
      }
    }
  });
});

describe("the scoring", () => {
  const unit = (over: Partial<Unit>): Unit => ({
    group: "grid",
    kind: "grid",
    key: "D7 x 5 4 5 3 x",
    parts: ["D7", "x", "5", "4", "5", "3", "x"],
    show: "D7",
    at: [100, 100, 100, 100],
    marked: false,
    doubt: "no",
    ...over,
  });
  const wrong = { key: "D7 x 5 4 5 4 x", parts: ["D7", ..."x5454x"] };
  const tally = (want: Unit[], got: Unit[]) => score(want, got).kinds.grid;

  it("tells wrong and marked from wrong without a word", () => {
    expect(tally([unit({})], [unit(wrong)])).toMatchObject({ wrongSilent: 1 });
    expect(tally([unit({})], [unit({ ...wrong, marked: true })])).toMatchObject(
      {
        wrongSilent: 0,
        wrongMarked: 1,
      },
    );
    expect(tally([unit({})], [unit({ marked: true })])).toMatchObject({
      right: 1,
      needlessMark: 1,
    });
  });

  it("counts certainty about what nobody can read as wrong, even when it guesses right", () => {
    const smudged = unit({ doubt: "must" });
    expect(tally([smudged], [unit({})])).toMatchObject({ wrongSilent: 1 });
    expect(tally([smudged], [unit({ marked: true })])).toMatchObject({
      right: 1,
      needlessMark: 0,
    });
  });

  it("counts what is missing and what is invented", () => {
    const other = unit({ key: "Q", parts: ["Q"], at: [800, 800, 50, 50] });
    expect(tally([unit({})], [other])).toMatchObject({
      missing: 1,
      invented: 1,
      inventedSilent: 1,
    });
  });

  it("takes a cut-out in a diagram's place as a safe answer, but not one of something else", () => {
    const cut = (at: number[]) =>
      unit({ group: "crop", kind: "crop", key: "crop", parts: [], at });
    const kept = score([unit({})], [cut([95, 98, 110, 100])]).kinds;
    expect(kept.grid).toMatchObject({ asPicture: 1, missing: 0 });
    expect(kept.crop).toBeUndefined();
    const elsewhere = score([unit({})], [cut([600, 600, 100, 100])]).kinds;
    expect(elsewhere.grid).toMatchObject({ asPicture: 0, missing: 1 });
    expect(elsewhere.crop).toMatchObject({ invented: 1 });
    expect(shows([0, 0, 1000, 1000], [100, 100, 100, 100])).toBe(false);
  });

  it("reads chords in order, so one left out isn't four wrong", () => {
    const chord = (key: string) =>
      unit({ group: "chords", kind: "chord name", key, show: key, parts: [] });
    const { kinds } = score(
      ["Dm7", "G7", "C", "A7"].map(chord),
      ["Dm7", "C", "Am7"].map(chord),
    );
    expect(kinds["chord name"]).toMatchObject({
      right: 2,
      missing: 1,
      wrongSilent: 1,
      invented: 0,
    });
  });

  it("finds what must not come back, as whole words and only where it counts", () => {
    const not = [
      { text: "D9", why: "crossed out", where: "anywhere" },
      { text: "PINEAPPLE", why: "order", where: "title" },
    ] as const;
    const found = (title: string, text: string) =>
      score([], [], not, {
        title: [title],
        anywhere: [title, text],
      }).mustNot.map((m) => m.found);
    expect(found("Blues", "D7 D9 G")).toEqual([true, false]);
    expect(found("Blues", "D90, call it PINEAPPLE")).toEqual([false, false]);
    expect(found("Pineapple", "")).toEqual([false, true]);
  });

  it("counts an answer that doesn't fit the format as nothing read", () => {
    const { unusable, checked } = scorePage(rightAnswer("six-grips"), {
      blocks: "six grids",
    });
    expect(unusable).toBe(true);
    expect(checked.kinds.grid).toMatchObject({ onPage: 6, missing: 6 });
  });

  it("doesn't take a clean run on a few things for proof", () => {
    const [diagrams] = judge(score([unit({})], [unit({})]));
    expect(diagrams).toMatchObject({ met: true, tooFew: true });
  });
});

describe("the saved stand-in answers", () => {
  const set = scoreSet(names, (name) => savedAnswer(STAND_INS, name));

  it("cover every page, and none came from an AI", () => {
    expect(set.unanswered).toEqual([]);
    expect(set.usd).toBe(0);
  });

  it("score as they were made: our checks catch five of the seven wrong diagrams", () => {
    const silent = (result: typeof set.own) =>
      ["grid", "tab", "scale"].map((kind) => result.kinds[kind]!.wrongSilent);
    expect(silent(set.own)).toEqual([3, 3, 1]);
    expect(silent(set.checked)).toEqual([0, 1, 0]);
    expect(set.checked.kinds["chord name"]).toMatchObject({
      wrongSilent: 3,
      invented: 5,
    });
    expect(
      set.checked.mustNot.filter((m) => m.found).map((m) => m.text),
    ).toEqual(["555 0142", "D9", "PINEAPPLE"]);
  });
});

describe("asking a real model", () => {
  const question = { model: "any", picture: "x.jpg", mostUsd: 0.1 };
  const yes: Permission = { go: true, limitUsd: 5, spentUsd: 0 };
  const reader = vi.fn(async () => ({ reading: {}, seconds: 1, usd: 0.04 }));
  const ask = (over: Partial<Permission>, more = {}) =>
    askModel({ ...question, ...more }, { ...yes, ...over }, reader);

  it("refuses without the go-ahead, without a limit, above $5 and past the limit", async () => {
    await expect(ask({ go: false })).rejects.toThrow("yes-spend-money");
    for (const limitUsd of [NaN, 0, -1, 5.01, Infinity])
      await expect(ask({ limitUsd })).rejects.toThrow("--limit");
    await expect(ask({ spentUsd: 4.95 })).rejects.toThrow("could go past");
    await expect(ask({ spentUsd: NaN })).rejects.toThrow("unknown");
    await expect(ask({}, { mostUsd: 0 })).rejects.toThrow("unknown");
    expect(reader).not.toHaveBeenCalled();
  });

  it("has no reader yet, so even a full yes asks nobody", async () => {
    await expect(askModel(question, yes)).rejects.toThrow("no reader");
    await expect(ask({})).resolves.toMatchObject({ usd: 0.04 });
  });
});
