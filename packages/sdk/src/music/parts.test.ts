import { describe, expect, it } from "vitest";
import type { Clock } from "../timing/clock";
import { createParts } from "./parts";
import type { Sound } from "../sound/sound";

describe("lab.parts mute and solo", () => {
  it("keeps a mute made long ago in force until a later change lands (bug hunt 15 December)", () => {
    let downbeat = 10;
    const clock = { nextDownbeat: () => downbeat } as unknown as Clock;
    const parts = createParts({} as Sound, clock);
    const lead = parts.create("lead");
    lead.mute(); // lands at 10
    downbeat = 100;
    lead.solo(); // asked for well over half a minute later; lands at 100
    // Between now and that downbeat, the part is still muted.
    expect(lead.stateAt(99)).toEqual({ muted: true, soloed: false });
    expect(lead.stateAt(100)).toEqual({ muted: true, soloed: true });
  });
});
