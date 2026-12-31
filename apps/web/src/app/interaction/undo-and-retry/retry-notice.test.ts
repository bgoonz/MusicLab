import { describe, expect, it, vi } from "vitest";
import {
  currentRetries,
  notesToShow,
  raiseRetry,
  subscribeRetries,
  type RetryNote,
} from "./retry-notice";

const note = (message: string, reads = true): Omit<RetryNote, "id"> => ({
  message,
  reads,
  retry: () => {},
  close: () => {},
  testId: "load-failed",
});
const shown = () => notesToShow(currentRetries()).map((n) => n.message);

describe("the retry notice", () => {
  it("speaks for every read that failed, and goes when they are mended", () => {
    const heard = vi.fn();
    const stop = subscribeRetries(heard);
    const tools = raiseRetry(note("Tools"));
    const routines = raiseRetry(note("Routines"));
    expect(shown()).toEqual(["Tools", "Routines"]);
    tools();
    expect(shown()).toEqual(["Routines"]);
    routines();
    expect(shown()).toEqual([]);
    expect(heard).toHaveBeenCalledTimes(4);
    stop();
  });

  it("never presses something that does more than read along with the reads", () => {
    const stops = [
      raiseRetry(note("Tools")),
      raiseRetry(note("Separate the song", false)),
      raiseRetry(note("Routines")),
    ];
    expect(shown()).toEqual(["Separate the song"]);
    stops.forEach((stop) => stop());
  });

  it("shows good news only when nothing has failed", () => {
    const news = raiseRetry({
      ...note("Your song is ready", false),
      label: "Save to My files",
    });
    expect(shown()).toEqual(["Your song is ready"]);
    const failed = raiseRetry(note("Tools"));
    expect(shown()).toEqual(["Tools"]);
    failed();
    expect(shown()).toEqual(["Your song is ready"]);
    news();
  });
});
