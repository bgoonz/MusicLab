import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { currentUndo, dismissUndo } from "../app/undo";
import { PickerNotReady } from "../excerpts/picker-not-ready";
import { defaultToolFor } from "../files/open-in";
import { openHanded } from "./open-handed";

const handed = (name: string) => ({
  tool: defaultToolFor(name)!,
  file: new File(["x"], name),
});
const frame = () => ({
  alive: vi.fn(() => true),
  play: vi.fn(),
  passage: vi.fn<(file: File) => Promise<void> | undefined>(async () => {}),
});

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  dismissUndo();
});

it("gives a recording to the app's player only", () => {
  const to = frame();
  const song = handed("Song.mp3");
  openHanded(song, to);
  expect(to.play).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ kind: "any", stems: true, compact: true }),
    song.file,
  );
  expect(to.passage).not.toHaveBeenCalled();
});

it("waits for the passage picker, then gives it the tab once", async () => {
  const to = frame();
  to.passage.mockRejectedValueOnce(new PickerNotReady());
  openHanded(handed("riff.gp5"), to);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(to.passage).toHaveBeenCalledTimes(2);
  expect(currentUndo()).toBeNull();
});

it("says why a tab can't be read", async () => {
  const to = frame();
  to.passage.mockRejectedValue(new Error("This isn't a Guitar Pro file."));
  openHanded(handed("riff.gp5"), to);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(to.passage).toHaveBeenCalledTimes(1);
  expect(currentUndo()?.message).toBe("This isn't a Guitar Pro file.");
});

it("says so when the picker never comes, and stops when the tool has gone", async () => {
  const to = frame();
  to.passage.mockRejectedValue(new PickerNotReady());
  openHanded(handed("riff.gp5"), to);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(currentUndo()?.message).toBe("Files can't be opened here.");

  dismissUndo();
  const gone = frame();
  gone.alive.mockReturnValue(false);
  openHanded(handed("riff.gp5"), gone);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(gone.passage).not.toHaveBeenCalled();
  expect(currentUndo()).toBeNull();
});
