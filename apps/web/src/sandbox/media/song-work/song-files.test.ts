import { expect, it } from "vitest";
import { songFiles, songTitle } from "./song-files";

const wav = () => new Blob(["RIFF"], { type: "audio/wav" });

it("saves each part once and the score last", async () => {
  const four = { vocals: wav(), drums: wav(), bass: wav(), other: wav() };
  const song = { name: "My Song.mp3", score: "<score-partwise/>" };
  const plain = await songFiles(song, four as never);
  expect(plain.map((f) => f.hint.folder)).toEqual([
    "recordings",
    "recordings",
    "recordings",
    "recordings",
    "sheet-music",
  ]);
  expect(plain.at(-1)!.name).toBe("My Song.musicxml");
  // Guitar, piano and the rest instead of "other", never two files of one name.
  const fine = await songFiles(song, {
    ...four,
    guitar: wav(),
    piano: wav(),
    rest: wav(),
  } as never);
  expect(fine).toHaveLength(7);
  expect(new Set(fine.map((f) => f.name)).size).toBe(7);
  expect(await songFiles({ ...song, score: null }, null)).toEqual([]);
});

it("names files after the song, safely", () => {
  expect(songTitle("A/B: live?.mp3")).toBe("A B live");
  expect(songTitle("???.wav")).toBe("Song");
});
