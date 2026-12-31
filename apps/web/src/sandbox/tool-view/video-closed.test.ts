import { VideoStateSchema } from "@practice-lab/protocol";
import { expect, it } from "vitest";
import { closedVideoState } from "./video-closed";

it("a dismissed video is neither loaded nor playing, and one that never spoke is left alone", () => {
  const open = VideoStateSchema.parse({
    provider: "youtube",
    loaded: true,
    playing: true,
    time: 42,
    duration: 180,
    rate: 0.75,
    start: 0,
    end: null,
    loop: true,
    gap: 0,
    passes: 2,
  });
  expect(closedVideoState(open)).toEqual({
    ...open,
    loaded: false,
    playing: false,
  });
  expect(closedVideoState(null)).toBeNull();
});
