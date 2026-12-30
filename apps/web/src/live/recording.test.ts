import { expect, it } from "vitest";
import { formatElapsed, noticeIsMine, recordingName } from "./recording";

it("names a recording by the musician's own day, late in the evening too", () => {
  const late = new Date(2026, 11, 30, 23, 30).getTime();
  const early = new Date(2026, 11, 30, 0, 30).getTime();
  expect(recordingName("Scales", late)).toBe("2026-12-30 Scales");
  expect(recordingName("Scales", early)).toBe("2026-12-30 Scales");
});

it("never counts below zero", () => {
  expect(formatElapsed(-400)).toBe("0:00");
  expect(formatElapsed(65_000)).toBe("1:05");
});

it("clears only a notice this person left behind", () => {
  const room = { recordingBy: "Ana", hostName: "Ana", guestName: "Ben" };
  expect(noticeIsMine(room, "host", "Ana")).toBe(true);
  expect(noticeIsMine(room, "guest", "Ben")).toBe(false);
  expect(noticeIsMine({ ...room, recordingBy: null }, "host", "Ana")).toBe(
    false,
  );
  // Two people called Ana: it may be the other one recording.
  expect(noticeIsMine({ ...room, guestName: "Ana" }, "host", "Ana")).toBe(
    false,
  );
});
