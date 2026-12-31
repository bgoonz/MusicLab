import { describe, expect, it, vi } from "vitest";
import { coverPage, currentCover, subscribeCover } from "./cover";

const element = (name: string) => ({ name }) as unknown as HTMLElement;

describe("what covers the window", () => {
  it("is where the Undo message goes, from full page's start to its end", () => {
    const heard = vi.fn();
    const stop = subscribeCover(heard);
    expect(currentCover()).toBeNull();
    const tool = element("tool");
    const leave = coverPage(tool);
    expect(currentCover()).toBe(tool);
    leave();
    expect(currentCover()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
  });

  it("is a video in full page over a tool in full page, then the tool again", () => {
    const [tool, video] = [element("tool"), element("video")];
    const leaveTool = coverPage(tool);
    const leaveVideo = coverPage(video);
    expect(currentCover()).toBe(video);
    leaveVideo();
    leaveVideo();
    expect(currentCover()).toBe(tool);
    leaveTool();
    expect(currentCover()).toBeNull();
  });
});
