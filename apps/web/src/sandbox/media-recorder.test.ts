import { expect, it, vi } from "vitest";
import { recordingStarter, type Recording } from "./media-recorder";

/** A recording that opens when the musician answers the browser's prompt (`allow`). */
function prompt() {
  const recording = { cancel: vi.fn() } as unknown as Recording;
  let allow = () => {};
  const start = vi.fn(
    () =>
      new Promise<Recording>((resolve) => {
        allow = () => resolve(recording);
      }),
  );
  return { recording, start, allow: () => allow() };
}

it("throws the recording away when Stop came while the browser was asking", async () => {
  const { recording, start, allow } = prompt();
  const starter = recordingStarter(start);
  const begun = starter.begin();
  starter.stop();
  allow();
  expect(await begun).toBeNull();
  expect(recording.cancel).toHaveBeenCalledTimes(1);
  // That Stop doesn't touch the next recording.
  const again = starter.begin();
  allow();
  expect(await again).toBe(recording);
});

it("asks once for two presses, and keeps a recording wanted again after Stop", async () => {
  const { recording, start, allow } = prompt();
  const starter = recordingStarter(start);
  const begun = starter.begin();
  starter.stop();
  expect(await starter.begin()).toBeNull();
  allow();
  expect(await begun).toBe(recording);
  expect(start).toHaveBeenCalledTimes(1);
  expect(recording.cancel).not.toHaveBeenCalled();
});
