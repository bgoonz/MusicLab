import { describe, expect, it } from "vitest";
import {
  folderFor,
  kindOf,
  placeFile,
  safeFileName,
  safeName,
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

  it("keeps the extension", () => {
    expect(safeFileName("My: take?.m4a")).toBe("My take.m4a");
    expect(safeFileName(".m4a")).toBe("m4a");
    expect(safeFileName("...")).toBe("Practice Lab file");
    expect(safeFileName("no extension")).toBe("no extension");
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
});

describe("kindOf", () => {
  it("knows what the page can play, show or open", () => {
    expect(kindOf("take.m4a")).toBe("audio");
    expect(kindOf("lesson.webm")).toBe("video");
    expect(kindOf("score.png")).toBe("image");
    expect(kindOf("tool.html")).toBe("tool");
    expect(kindOf("groove.mid")).toBe("other");
    expect(kindOf("log.csv")).toBe("other");
  });
});
