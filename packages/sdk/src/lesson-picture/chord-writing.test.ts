import { describe, expect, it } from "vitest";
import { chordMeaning, chordWriting } from "./chord-writing";

/** What each name on a page means, or "?" when unclear and "-" when unknown. */
const page = (...names: string[]) => {
  const writing = chordWriting(names);
  return names.map((name) => {
    const m = chordMeaning(name, writing);
    return "symbol" in m ? m.symbol : m.problem === "unclear" ? "?" : "-";
  });
};

describe("chord names as people write them", () => {
  it("reads letters, with every common sign", () => {
    expect(page("Cm7", "B♭maj7", "Aø7", "F♯m7", "D7(b9)", "G7/B")).toEqual([
      ...["Cm7", "Bbmaj7", "Am7b5", "F#m7", "D7(b9)", "G7/B"],
    ]);
    expect(page("C6/9")).toEqual(["C6/9"]);
    expect(page("Qm7", "C7")).toEqual(["-", "C7"]);
  });

  it("reads B as B flat only where an H or another German name shows the page is German", () => {
    expect(page("E7", "H7", "B7", "Es7", "Fis")).toEqual([
      ...["E7", "B7", "Bb7", "Eb7", "F#"],
    ]);
    expect(page("E7", "B7")).toEqual(["E7", "B7"]);
    expect(page("C/H", "G")).toEqual(["C/B", "G"]);
    expect(page("Asus4", "Esus4", "E7")).toEqual(["Asus4", "Esus4", "E7"]);
  });

  it("isn't certain what H and B are when a page also has B♭, which no German writes", () => {
    expect(page("H7", "B♭", "C7", "B7")).toEqual(["?", "Bb", "C7", "?"]);
  });

  it("reads Do Re Mi when the whole page is written so", () => {
    expect(page("Do", "Lam", "Rem7", "Sol7", "Sib", "Fa#m", "Do/Mi")).toEqual([
      ...["C", "Am", "Dm7", "G7", "Bb", "F#m", "C/E"],
    ]);
    expect(page("Ré", "Mim")).toEqual(["D", "Em"]);
  });

  it("doesn't take Do7 for D diminished 7, or the other way round, without a sign of which", () => {
    expect(page("Do7")).toEqual(["?"]);
    expect(page("Do7", "Sol7")).toEqual(["C7", "G7"]);
    expect(page("Do7", "Em7", "A7")).toEqual(["Do7", "Em7", "A7"]);
    expect(page("Lam", "G7")).toEqual(["?", "G7"]);
  });

  it("asks about a small letter, which is minor to a German and which the SDK reads as major", () => {
    expect(page("a", "E7")).toEqual(["?", "E7"]);
    expect(page("am", "E7")).toEqual(["Am", "E7"]);
    expect(page("h", "E7")).toEqual(["?", "E7"]);
  });
});
