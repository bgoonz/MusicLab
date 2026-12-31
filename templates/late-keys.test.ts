import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript } from "./cut-script";

/**
 * A timed round ends by itself while the musician is still pressing keys: the Space or Enter meant for its
 * last answer lands on the button that now has the focus, and mustn't clear the result.
 */
describe("a key pressed just as a round ends", () => {
  it.each([
    "key-signature-reader",
    "staff-writer",
    "chord-change-minute",
    "rhythm-reading",
  ])("%s: does nothing for a moment, then works again", (tool) => {
    let now = 10_000;
    const scope: Record<string, any> = {
      performance: { now: () => now },
      endedAt: -Infinity,
    };
    const ignoreLate = runScript(
      `${cutScript(`${tool}.html`, "const LATE_KEY_MS")}
       ${cutScript(`${tool}.html`, "function ignoreLate(")} return ignoreLate;`,
      scope,
    ) as (event: object) => void;
    const press = (key: string) => {
      const event = { key, preventDefault: vi.fn() };
      ignoreLate(event);
      return event.preventDefault.mock.calls.length ? "ignored" : "pressed";
    };
    expect(press(" ")).toBe("pressed");
    scope.endedAt = now;
    now += 400;
    expect([press(" "), press("Enter"), press("a")]).toEqual([
      "ignored",
      "ignored",
      "pressed",
    ]);
    now += 1200;
    expect(press("Enter")).toBe("pressed");
  });
});
