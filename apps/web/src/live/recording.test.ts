import { expect, it } from "vitest";
import {
  formatElapsed,
  noticeIsMine,
  recordingFolder,
  recordingName,
  whoRecords,
} from "./recording";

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

it("gives every recording a folder of its own, also with a long title in the same minute", async () => {
  const made = new Set<string>();
  const parent = {
    getDirectoryHandle: async (name: string, o?: { create?: boolean }) => {
      if (!o?.create && !made.has(name))
        throw Object.assign(new Error("none"), { name: "NotFoundError" });
      made.add(name);
      return { name };
    },
  } as unknown as Parameters<typeof recordingFolder>[0];
  const at = new Date(2026, 11, 30, 17, 5).getTime();
  const title = "A very long lesson title ".repeat(5);
  const first = await recordingFolder(parent, title, at);
  const second = await recordingFolder(parent, title, at);
  const later = await recordingFolder(parent, title, at + 60_000);
  expect(first.name).toMatch(/^2026-12-30 A very .* 17-05$/);
  expect(first.name.length).toBeLessThanOrEqual(80);
  expect(second.name).toBe(`${first.name} (2)`);
  expect(later.name).toMatch(/ 17-06$/);
});

it("says the other person is recording, whatever name the line holds", () => {
  const room = { recordingBy: "Ana", hostName: "Ana", guestName: "Ben" };
  expect(whoRecords(room, "guest")).toBe("Ana");
  // Ben wrote Ana's name in it.
  expect(whoRecords(room, "host")).toBe("Ben");
  expect(whoRecords({ ...room, recordingBy: null }, "host")).toBeNull();
  // Ana's page wrote it itself: nobody else is recording. Ben can be, while Ana records too.
  expect(whoRecords(room, "host", "Ana")).toBeNull();
  expect(whoRecords({ ...room, recordingBy: "Ben" }, "host", "Ana")).toBe(
    "Ben",
  );
  // The guest's place is empty again: the line is all there is.
  expect(whoRecords({ ...room, guestName: null }, "host")).toBe("Ana");
});
