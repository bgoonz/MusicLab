import { afterEach, expect, it, vi } from "vitest";
import { closeLiveAudio, keepLiveAudio, liveAudio } from "./audio";

afterEach(() => {
  closeLiveAudio();
  vi.unstubAllGlobals();
});

it("brings a lesson's sound back after a call or another app took it, until the lesson is over", () => {
  const resume = vi.fn(async () => {});
  class Context extends EventTarget {
    state = "running";
    destination = {};
    resume = resume;
    createGain = () => ({ connect() {} });
    close = async () => {};
  }
  vi.stubGlobal("AudioContext", Context);
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as DocumentVisibilityState,
  });
  vi.stubGlobal("document", page);
  const context = liveAudio().context as unknown as Context;
  const microphone = new EventTarget();
  const release = keepLiveAudio(microphone, page);

  page.dispatchEvent(new Event("visibilitychange"));
  expect(resume).not.toHaveBeenCalled();
  context.state = "interrupted";
  page.visibilityState = "hidden";
  context.dispatchEvent(new Event("statechange"));
  expect(resume).not.toHaveBeenCalled();
  page.visibilityState = "visible";
  page.dispatchEvent(new Event("visibilitychange"));
  microphone.dispatchEvent(new Event("unmute"));
  context.dispatchEvent(new Event("statechange"));
  expect(resume).toHaveBeenCalledTimes(3);
  release();
  page.dispatchEvent(new Event("visibilitychange"));
  microphone.dispatchEvent(new Event("unmute"));
  expect(resume).toHaveBeenCalledTimes(3);
});
