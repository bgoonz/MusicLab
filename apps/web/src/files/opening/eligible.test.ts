import { describe, expect, it } from "vitest";
import { MEDIA_ACCEPT } from "@practice-lab/protocol";
import { eligibleFiles } from "./eligible";
import type { FileEntry } from "../store";

const file = (path: string, modified: number): FileEntry => {
  const parts = path.split("/");
  return {
    kind: "file",
    name: parts.pop()!,
    path: parts,
    size: 1,
    modified,
  };
};

/** My files as Bryan's screenshot had it, and a few more kinds. */
const FOLDER = [
  file("Recordings/Groove at 92 BPM.wav", 5),
  file("Recordings/Looper/Take 2.webm", 9),
  file("Sheet music & MIDI/Groove Pads/Groove 3.mid", 7),
  file("Sheet music & MIDI/Autumn Leaves.musicxml", 3),
  file("Sheet music & MIDI/Riff.gp5", 2),
  file("Notes & data/Log.csv", 8),
  file("Tools/Chord Trainer.html", 6),
  file("Backups/practice-lab-2026-12-20.json", 4),
];
const names = (list: FileEntry[]) => list.map((entry) => entry.name);

describe("the files a tool can open from My files", () => {
  it("gives a player sound only, newest first", () => {
    expect(names(eligibleFiles(FOLDER, MEDIA_ACCEPT.audio))).toEqual([
      "Take 2.webm",
      "Groove at 92 BPM.wav",
    ]);
  });

  it("gives a score tool its scores and nothing else", () => {
    expect(
      names(eligibleFiles(FOLDER, ".musicxml,.xml,.mxl,.mid,.midi")),
    ).toEqual(["Groove 3.mid", "Autumn Leaves.musicxml"]);
  });

  it("gives Import tool file the tools, and Import a backup the backups", () => {
    expect(names(eligibleFiles(FOLDER, ".html,text/html"))).toEqual([
      "Chord Trainer.html",
    ]);
    expect(names(eligibleFiles(FOLDER, ".json,application/json"))).toEqual([
      "practice-lab-2026-12-20.json",
    ]);
  });

  it("lists everything for an opener that takes anything, and nothing for one that takes no kind here", () => {
    expect(eligibleFiles(FOLDER, "")).toHaveLength(FOLDER.length);
    expect(eligibleFiles(FOLDER, "image/*")).toEqual([]);
  });
});
