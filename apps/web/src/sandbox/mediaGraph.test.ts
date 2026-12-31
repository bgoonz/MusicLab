import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMediaGraph } from "./mediaGraph";

class Param {
  value = 1;
  calls: { value: number; at: number }[] = [];
  setValueAtTime(value: number, at: number) {
    this.calls.push({ value, at });
  }
  setTargetAtTime(value: number, at: number) {
    this.calls.push({ value, at });
  }
}
class Node {
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  type = "";
  out = new Set<unknown>();
  connect(to: unknown) {
    this.out.add(to);
    return to;
  }
  disconnect(to?: unknown) {
    if (to) this.out.delete(to);
    else this.out.clear();
  }
}
let source: Node;
let gains: Node[];
let speakers: object;

beforeEach(() => {
  vi.useFakeTimers();
  gains = [];
  source = new Node();
  speakers = {};
  vi.stubGlobal(
    "AudioContext",
    class {
      currentTime = 1;
      state = "running";
      destination = speakers;
      createMediaElementSource = () => source;
      createGain() {
        const node = new Node();
        gains.push(node);
        return node;
      }
      createBiquadFilter = () => new Node();
      async close() {}
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("fades the old sound out as the new one fades in, then takes it away", () => {
  const graph = createMediaGraph({} as HTMLMediaElement);
  graph.set({ transpose: 0, focus: "low" });
  graph.set({ transpose: 0, focus: "high" });
  const [oldInput, oldLevel, newInput, newLevel] = gains;
  // Both are still heard, one on its way to silence and one on its way in.
  expect(source.out).toEqual(new Set([oldInput, newInput]));
  expect(oldLevel!.out).toEqual(new Set([speakers]));
  expect(oldLevel!.gain.calls.at(-1)!.value).toBe(0);
  expect(newLevel!.gain.calls.map((call) => call.value)).toEqual([0, 1]);
  vi.advanceTimersByTime(200);
  expect(source.out).toEqual(new Set([newInput]));
  expect(oldLevel!.out.size).toBe(0);
  expect(newLevel!.out).toEqual(new Set([speakers]));
  graph.close();
  expect(source.out.size).toBe(0);
});
