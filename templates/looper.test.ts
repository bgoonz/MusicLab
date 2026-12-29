import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";

/** A pause is a place in the loop on screen: the next loop starts at its top. */
describe("Looper: a loop recorded after a pause starts at its top", () => {
  const run = async (code: string, after: string) => {
    const scope: Record<string, any> = {
      pausedAt: 5.2,
      overdub: null,
      opening: null,
      lab: {
        looper: {
          state: { status: after },
          clear: async () => {},
          undo: async () => {},
        },
      },
      press: (action: () => unknown) => action(),
      $: () => ({
        addEventListener: (_: string, handler: () => unknown) =>
          (scope.pressed = handler),
      }),
    };
    await runScript(`${code}`, scope);
    await scope.pressed?.();
    return scope.pausedAt;
  };
  const undo = `${cutScript("looper.html", "async function undo() {")} return undo();`;

  it("when the paused one is cleared", async () => {
    const clear = cutScript(
      "looper.html",
      '$("clear").addEventListener("click"',
    );
    expect(await run(clear, "empty")).toBeNull();
  });
  it("when its only layer is undone", async () => {
    expect(await run(undo, "empty")).toBeNull();
  });
  it("but undoing one layer of several keeps the place", async () => {
    expect(await run(undo, "stopped")).toBe(5.2);
  });
});
