import { expect, it } from "vitest";
import { recordingTypes } from "./media-recorder";

it("asks Apple's browsers for M4A first, and the others for WebM", () => {
  expect(recordingTypes(true)[0]).toBe("audio/mp4");
  expect(recordingTypes(false).slice(0, 2)).toEqual([
    "audio/webm;codecs=opus",
    "audio/mp4",
  ]);
  expect([...recordingTypes(true)].sort()).toEqual(
    [...recordingTypes(false)].sort(),
  );
});
