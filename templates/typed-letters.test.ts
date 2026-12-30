import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cutScript, runScript } from "./cut-script";

/**
 * Naming a key, a chord's root or a scale's tonic by letter: "b" then "-" is B flat, so the letter waits a
 * moment for its # or - before it's checked. Clicks and Enter don't wait.
 */
const LETTERS = ["A", "B", "Bb", "F", "F#"];
const buttons = LETTERS.map((value) => ({
  dataset: { value },
  setAttribute: () => {},
}));

describe.each([
  {
    name: "Key Signatures",
    file: "key-signature-reader.html",
    mode: "function readMode(",
    row: "major",
    heard: "mode.on(document",
    scope: {
      rows: { major: { hidden: false } },
      asks: () => ["major"],
      lastRow: null,
      switches: [{ dataset: { row: "major" }, querySelector: () => ({}) }],
    },
    picked: {},
  },
  {
    name: "Staff Reader, Chords",
    file: "note-reader.html",
    mode: "function chordsMode(",
    row: "root",
    heard: "mode.on(document",
    scope: { activeRows: () => ["root", "quality"], ROOTS: LETTERS },
    picked: { quality: "m" },
  },
  {
    name: "Staff Reader, Scales",
    file: "note-reader.html",
    mode: "function scalesMode(",
    row: "tonic",
    heard: "__mode.on(document",
    scope: {},
    picked: { type: "major" },
  },
])(
  "$name: answering with letter keys",
  ({ file, mode, row, heard, ...own }) => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    function open() {
      const checked: string[] = [];
      let press = (_: object) => {};
      const picks: Record<string, string | undefined> = { ...own.picked };
      const listens = {
        on: (_: unknown, __: string, handler: typeof press) =>
          (press = handler),
      };
      const scope: Record<string, any> = {
        ...own.scope,
        picks,
        answered: false,
        current: {},
        challenge: null,
        mode: listens,
        __mode: listens,
        rowButtons: () => buttons,
        check: () => {
          checked.push(picks[row]!);
          scope.answered = true;
        },
      };
      const { pick } = runScript(
        `${[
          "const TYPED_WAIT =",
          "let typing =",
          "function stopTyping(",
          "function checkTyped(",
          "function pick(",
          `${heard}, "keydown"`,
        ]
          .map((head) => cutScript(file, head, mode))
          .join("\n")} return { pick };`,
        scope,
      ) as { pick: (row: string, value: string) => void };
      const key = (value: string) =>
        press({
          key: value,
          target: { closest: () => null },
          preventDefault: () => {},
        });
      return { checked, key, pick };
    }

    it("takes the letter with the sharp or flat typed after it", () => {
      const { checked, key } = open();
      key("b");
      vi.advanceTimersByTime(400);
      expect(checked).toEqual([]);
      key("-");
      expect(checked).toEqual(["Bb"]);
      vi.runAllTimers();
      expect(checked).toHaveLength(1);
    });
    it("takes a plain letter without another press", () => {
      const { checked, key } = open();
      key("b");
      vi.advanceTimersByTime(700);
      expect(checked).toEqual(["B"]);
    });
    it("waits for a # that Shift has started", () => {
      const { checked, key } = open();
      key("f");
      vi.advanceTimersByTime(500);
      key("Shift");
      vi.advanceTimersByTime(500);
      key("#");
      expect(checked).toEqual(["F#"]);
    });
    it("checks at once on Enter, and on a click", () => {
      const typed = open();
      typed.key("a");
      typed.key("Enter");
      expect(typed.checked).toEqual(["A"]);
      vi.runAllTimers();
      expect(typed.checked).toHaveLength(1);
      const clicked = open();
      clicked.pick(row, "Bb");
      expect(clicked.checked).toEqual(["Bb"]);
    });
    it("doesn't take the letter alone when its sharp or flat isn't one of the answers", () => {
      const { checked, key } = open();
      key("a");
      key("-");
      vi.runAllTimers();
      expect(checked).toEqual([]);
      // Not stuck: Enter takes the letter that shows as picked.
      key("Enter");
      expect(checked).toEqual(["A"]);
    });
  },
);
