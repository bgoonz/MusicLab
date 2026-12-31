import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

const FILE = "key-signature-reader.html";
const cut = (heads: string[], after: string) =>
  heads.map((head) => cutScript(FILE, head, after)).join("\n");

/** What Write reports is brought back by routines (lab.review) until it's reported right. */
describe("Key Signatures, Write: the keys it reports", () => {
  const E_FLAT = { tonic: "Eb", minor: false, kind: "flats", count: 3 };
  const B_FLAT = { tonic: "Bb", minor: false, kind: "flats", count: 2 };
  function write(review: string[] = []) {
    const result = vi.fn();
    const scope: Record<string, any> = {
      lab: { result, review, random: { chance: () => true, pickOther: first } },
      attempts: 0,
      correct: 0,
      streak: 0,
      sessionBest: 0,
      best: 9,
      missed: new Map(),
      rightItems: new Set(),
      current: null,
      pool: () => [B_FLAT, E_FLAT],
    };
    const { finish, next } = runScript(
      `${cut(
        [
          "const spoken =",
          "const keyName =",
          "const reviewName =",
          "const reviewNames =",
          "function report(",
          "function next(",
          "function finish(",
        ],
        "function writeMode(",
      )} return { finish, next };`,
      scope,
    );
    const answer = (key: object, right: boolean) => {
      scope.current = key;
      finish(right, "");
      return result.mock.lastCall![0];
    };
    return { answer, next, scope };
  }
  const first = (list: unknown[]) => list[0];

  it("under Read's names, right ones too", () => {
    const { answer } = write();
    expect(answer(E_FLAT, false)).toMatchObject({
      missed: ["Eb major"],
      correctItems: [],
    });
    expect(answer(B_FLAT, true)).toMatchObject({
      missed: ["Eb major"],
      correctItems: ["Bb major"],
    });
    // Missed and then right in one session is still to review.
    expect(answer(E_FLAT, true).correctItems).toEqual(["Bb major"]);
  });
  it("brings back a key missed in Read, or in Write before version 9, and clears it", () => {
    for (const item of ["Eb major", "E♭ major"]) {
      const { answer, next, scope } = write([item]);
      next();
      expect(scope.current).toBe(E_FLAT);
      expect(answer(E_FLAT, true).correctItems).toContain(item);
    }
  });
});

/** On a phone the question has no line of its own: it's in the feedback's. */
describe("Key Signatures, Read on a phone: messages leave the question there", () => {
  const stop = (phone: boolean) => {
    const page: Record<string, { textContent: string }> = {
      feedback: { textContent: "" },
      prompt: { textContent: "Which major key?" },
    };
    runScript(
      `${cutScript(FILE, "function endChallenge(", "function readMode(")} endChallenge(false);`,
      {
        $: (id: string) => page[id] ?? { textContent: "" },
        phone: { matches: phone },
        challenge: { key: "", right: 0, asked: 0 },
        next: () => {},
      },
    );
    return page.feedback!.textContent;
  };
  it("after a challenge is stopped", () => {
    expect(stop(true)).toBe("Challenge stopped. Which major key?");
    expect(stop(false)).toBe("Challenge stopped. Back to practice.");
  });
});

it("Key Signatures: a challenge with nothing right is no best", () => {
  const ended = (right: number) => {
    const feedback = { textContent: "" };
    const scope: Record<string, any> = {
      $: (id: string) => (id === "feedback" ? feedback : standIn()),
      document: { querySelectorAll: () => [] },
      bests: {},
      challenge: { key: "k", right, asked: 5 },
    };
    runScript(
      `${cutScript(FILE, "function endChallenge(", "function readMode(")} endChallenge(true);`,
      scope,
    );
    return [feedback.textContent.includes("new best"), scope.bests.k];
  };
  expect(ended(0)).toEqual([false, undefined]);
  expect(ended(1)).toEqual([true, { right: 1 }]);
});

it("the line under a wrong answer names keys as the answer does", () => {
  const key = vi.fn(() => "");
  runScript(
    `${cutScript(FILE, "function check() {", "function readMode(")} check();`,
    {
      current: { signature: { major: "Bb", minor: "G" }, way: "major" },
      asks: () => ["major"],
      picks: { major: "B" },
      rowButtons: () => [],
      $: (id: string) => standIn(id === "names" ? { value: "german" } : {}),
      matchMedia: () => ({ matches: false }),
      showPairHint: (make: () => string) => make(),
      lab: { theory: { hint: { key } } },
      attempts: 0,
      streak: 0,
    },
  );
  expect(key).toHaveBeenCalledWith("Bb", "B", { names: "german" });
});
