import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({}) }));

const { nativeScreenAwake } = await import("./screen-awake");

describe("the iPhone app's screen switch (JS side)", () => {
  it("passes on and off to the ScreenAwake plugin", async () => {
    const setAwake = vi.fn(async () => {});
    const awake = nativeScreenAwake({ setAwake });
    await awake.set(true);
    await awake.set(false);
    expect(setAwake.mock.calls).toEqual([[{ on: true }], [{ on: false }]]);
  });
});
