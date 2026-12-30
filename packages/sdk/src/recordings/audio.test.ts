import { describe, expect, it } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { createAudio } from "./audio";

function setup(allowed = true) {
  const requests: [string, unknown][] = [];
  let listener: (event: InputEvent) => void = () => {};
  const audio = createAudio(
    allowed,
    async (method, params) => {
      requests.push([method, params]);
    },
    (l) => {
      listener = l;
    },
  );
  return { audio, requests, emit: (event: InputEvent) => listener(event) };
}

describe("lab.audio", () => {
  it("offers the player and sends validated controls", async () => {
    const { audio, requests } = setup();
    await audio.offer({ start: 10, end: 20, loop: true });
    await audio.setRate(0.75);
    expect(requests).toEqual([
      [
        "audio.player",
        { action: "show", offer: { start: 10, end: 20, loop: true } },
      ],
      ["audio.control", { action: "rate", rate: 0.75 }],
    ]);
    await expect(audio.setRate(5)).rejects.toThrow(/0.25 to 2/);
  });

  it("keeps the player's state and peaks, and tells listeners", () => {
    const { audio, emit } = setup();
    const seen: number[] = [];
    audio.onChange((s) => seen.push(s.time));
    emit({
      kind: "audio",
      state: {
        loaded: true,
        name: "take.mp3",
        duration: 60,
        time: 1.5,
        playing: true,
        rate: 1,
        start: 0,
        end: 60,
        loop: false,
        peaks: [0.1, 0.9],
      },
    });
    emit({
      kind: "audio",
      state: {
        loaded: true,
        name: "take.mp3",
        duration: 60,
        time: 2,
        playing: true,
        rate: 1,
        start: 0,
        end: 60,
        loop: false,
      },
    });
    expect(audio.state.time).toBe(2);
    expect(audio.peaks).toEqual([0.1, 0.9]);
    expect(seen).toEqual([1.5, 2]);
  });

  it("refuses without the permission", async () => {
    const { audio } = setup(false);
    await expect(audio.play()).rejects.toThrow(/"audio"/);
  });
});
