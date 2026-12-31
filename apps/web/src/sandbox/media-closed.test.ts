import { expect, it } from "vitest";
import { MediaStateSchema, type MediaState } from "@practice-lab/protocol";
import { closedMediaState } from "./media-closed";

const open: MediaState = {
  loaded: true,
  name: "song.mp3",
  kind: "audio",
  duration: 180,
  time: 42,
  playing: true,
  rate: 0.75,
  start: 10,
  end: 20,
  loop: true,
  transpose: 2,
  focus: "low",
  gap: 1,
  trainer: { from: 0.75, step: 0.05, to: 1 },
  mirror: false,
  passes: 6,
  markers: [{ id: "a", time: 12, name: "Verse" }],
  source: "file",
  peaks: [0.1, 0.9],
  recording: { seconds: 3, source: "microphone" },
  stems: {
    status: "ready",
    levels: { vocals: 1, drums: 0, bass: 1, other: 1 },
  },
};

it("a closed player has nothing open, playing or recording, and keeps its settings", () => {
  const closed = closedMediaState(open)!;
  expect(MediaStateSchema.parse(closed)).toEqual(closed);
  expect(closed).toMatchObject({
    loaded: false,
    playing: false,
    kind: "none",
    duration: 0,
    markers: [],
    trainer: null,
    recording: null,
    rate: 0.75,
    transpose: 2,
    focus: "low",
    stems: { status: "off", levels: { drums: 0 } },
  });
  expect(closed).not.toHaveProperty("name");
  expect(closed).not.toHaveProperty("peaks");
});

it("says nothing when the player never told the tool anything", () => {
  expect(closedMediaState(null)).toBeNull();
});
