import { describe, expect, it } from "vitest";
import {
  folderFor,
  folderName,
  kindOf,
  markedName,
  placeAdded,
  placeFile,
  safeFileName,
  safeName,
  typedName,
  uniqueName,
} from "./layout";

describe("where a saved file goes", () => {
  it("files each kind of save in its folder", () => {
    expect(folderFor("Chord Trainer.html")).toBe("tools");
    expect(folderFor("practice-lab-tools.zip")).toBe("tools");
    expect(folderFor("practice-lab-2026-12-16.json")).toBe("backups");
    expect(folderFor("Practice Lab files 2026-12-16.zip")).toBe("backups");
    expect(folderFor("Practice week.ics")).toBe("calendar");
    expect(folderFor("Groove 3.mid")).toBe("sheet-music");
    expect(folderFor("Etude.musicxml")).toBe("sheet-music");
    expect(folderFor("Log.csv")).toBe("notes");
    expect(folderFor("take-1.m4a")).toBe("recordings");
    expect(folderFor("memo.opus")).toBe("recordings");
    expect(folderFor("clip.m4v")).toBe("recordings");
    expect(folderFor("recording", "video/webm")).toBe("recordings");
    expect(folderFor("notes.json")).toBe("other");
    expect(folderFor("mystery")).toBe("other");
  });

  it("puts a tool's file in a folder named after the tool", () => {
    expect(
      placeFile("Take 1.m4a", "audio/mp4", {
        folder: "recordings",
        sub: "Looper",
      }),
    ).toEqual({
      folder: ["Recordings", "Looper"],
      name: "Take 1.m4a",
    });
    expect(placeFile("Groove.mid", "", { sub: "Groove Pads" })).toEqual({
      folder: ["Sheet music & MIDI", "Groove Pads"],
      name: "Groove.mid",
    });
    expect(placeFile("backup.json", "", { folder: "backups" })).toEqual({
      folder: ["Backups"],
      name: "backup.json",
    });
  });

  it("makes a tool's title safe as a folder name", () => {
    expect(placeFile("a.mid", "", { sub: "AC/DC: Riffs?" }).folder).toEqual([
      "Sheet music & MIDI",
      "AC DC Riffs",
    ]);
    expect(placeFile("a.mid", "", { sub: "  " }).folder).toEqual([
      "Sheet music & MIDI",
    ]);
    expect(placeFile("a.mid", "", { sub: "..." }).folder).toEqual([
      "Sheet music & MIDI",
      "Tool",
    ]);
  });
});

describe("safe names", () => {
  it("never lets a name leave its folder or break on Windows", () => {
    expect(safeName("../../etc/passwd", "x")).toBe("etc passwd");
    expect(safeName("CON", "x")).toBe("CON file");
    expect(safeName("  .hidden  ", "x")).toBe("hidden");
    expect(safeName("", "Fallback")).toBe("Fallback");
    expect(safeName("a\u0000b", "x")).toBe("a b");
  });

  it("makes a new folder's name one that every browser takes", () => {
    expect(folderName(" What's next? ")).toBe("What's next");
    expect(folderName(".hidden")).toBe("hidden");
    expect(() => folderName("?")).toThrow("“?” can't be used as a name.");
  });

  it("keeps the extension", () => {
    expect(safeFileName("My: take?.m4a")).toBe("My take.m4a");
    expect(safeFileName(".m4a")).toBe("m4a");
    expect(safeFileName("...")).toBe("Practice Lab file");
    expect(safeFileName("no extension")).toBe("no extension");
    expect(safeFileName("Take 3. My favourite solo")).toBe(
      "Take 3. My favourite solo",
    );
  });
});

describe("uniqueName", () => {
  it("adds (2), (3)… ignoring case", () => {
    expect(uniqueName("Take.m4a", [])).toBe("Take.m4a");
    expect(uniqueName("Take.m4a", ["take.M4A"])).toBe("Take (2).m4a");
    expect(uniqueName("Take.m4a", ["Take.m4a", "Take (2).m4a"])).toBe(
      "Take (3).m4a",
    );
    expect(uniqueName("Notes", ["Notes"])).toBe("Notes (2)");
  });

  it("takes every way of writing a name that a disk takes for the same one", () => {
    const [one, two] = ["Caf\u00e9.gp5", "Cafe\u0301.gp5"];
    expect(uniqueName(one, [two])).toBe("Caf\u00e9 (2).gp5");
    expect(uniqueName(two, [one])).toBe("Cafe\u0301 (2).gp5");
    expect(uniqueName(one, [two, "CAFE\u0301 (2).gp5"])).toBe(
      "Caf\u00e9 (3).gp5",
    );
    expect(uniqueName("STRASSE.mid", ["Stra\u00dfe.mid"])).toBe(
      "STRASSE (2).mid",
    );
    expect(uniqueName("Cafe.gp5", [two])).toBe("Cafe.gp5");
  });
});

describe("typedName", () => {
  it("makes what was typed safe for every disk, and keeps the extension", () => {
    expect(typedName("Take 1.m4a", "What's next?")).toBe("What's next.m4a");
    expect(typedName("Take 1.m4a", " .hidden ")).toBe("hidden.m4a");
    expect(typedName("Take 1.M4A", "Solo")).toBe("Solo.M4A");
    expect(typedName("Notes", "a  b")).toBe("a b");
  });

  it("leaves a file alone when nothing was typed, whatever it is called", () => {
    const own = "Two  spaces?.mov";
    expect(typedName(own, "Two  spaces?")).toBe(own);
    expect(typedName(own, "  ")).toBe("Two  spaces?.mov");
  });

  it("doesn't cut what the box allows", () => {
    expect(typedName("Take.m4a", "x".repeat(120))).toBe(
      `${"x".repeat(120)}.m4a`,
    );
  });
});

describe("kindOf", () => {
  it("knows what the page can play, show or open", () => {
    expect(kindOf("take.m4a")).toBe("audio");
    expect(kindOf("lesson.webm")).toBe("video");
    expect(kindOf("memo.opus")).toBe("audio");
    expect(kindOf("memo.weba")).toBe("audio");
    expect(kindOf("clip.m4v")).toBe("video");
    expect(kindOf("score.png")).toBe("image");
    expect(kindOf("tool.html")).toBe("tool");
    expect(kindOf("groove.mid")).toBe("other");
    expect(kindOf("log.csv")).toBe("other");
  });
});

describe("where a file added on My files goes", () => {
  it("files it by kind from the top: audio in Recordings, scores and tabs in Sheet music & MIDI", () => {
    expect(placeAdded("Groove at 92 BPM.wav", "audio/wav")).toEqual({
      folder: ["Recordings"],
      name: "Groove at 92 BPM.wav",
    });
    expect(placeAdded("Autumn Leaves.mxl").folder).toEqual([
      "Sheet music & MIDI",
    ]);
    expect(placeAdded("Riff.gp5").folder).toEqual(["Sheet music & MIDI"]);
    expect(placeAdded("Score.xml").folder).toEqual(["Sheet music & MIDI"]);
    expect(placeAdded("Log.csv").folder).toEqual(["Notes & data"]);
    expect(placeAdded("My tool.html").folder).toEqual(["Tools"]);
    expect(placeAdded("mystery.bin").folder).toEqual(["Other"]);
  });

  it("puts it in the folder it was dropped on or added in, with a safe name", () => {
    expect(placeAdded("a/b:c.wav", "audio/wav", ["Gigs", "Spring"])).toEqual({
      folder: ["Gigs", "Spring"],
      name: "a b c.wav",
    });
  });
});

describe("names a disk takes", () => {
  const bytes = (name: string) => new TextEncoder().encode(name).length;
  it("keeps long Japanese and emoji names within 255 bytes, in whole characters", () => {
    expect(bytes(safeFileName(`${"🎸".repeat(80)}.musicxml`))).toBeLessThan(
      256,
    );
    const typed = typedName("take.m4a", "練".repeat(120));
    expect(typed).toBe(`${"練".repeat(80)}.m4a`);
    // The same name again, and a copy kept beside the cloud's.
    expect(uniqueName(typed, [typed])).toMatch(/^練+ \(2\)\.m4a$/);
    expect(bytes(uniqueName(typed, [typed]))).toBeLessThan(256);
    const kept = markedName("練".repeat(80), " (from iPhone)", "m4a");
    expect(kept).toMatch(/練 \(from iPhone\)\.m4a$/);
    expect(bytes(kept)).toBeLessThan(256);
  });
  it("leaves shorter names alone", () => {
    expect(typedName("take.m4a", "Étude ".repeat(15).trim())).toBe(
      `${"Étude ".repeat(15).trim()}.m4a`,
    );
  });
});
