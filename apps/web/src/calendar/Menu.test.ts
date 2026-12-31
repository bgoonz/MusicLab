import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { menuPlace } from "./Menu";

describe("where a menu's list opens", () => {
  const screen = { top: 64, bottom: 800 };

  it("opens below its button when it fits there", () => {
    expect(menuPlace({ top: 300, bottom: 340 }, 320, screen)).toEqual({
      up: false,
    });
  });

  it("opens above when it would end below the screen", () => {
    expect(menuPlace({ top: 700, bottom: 740 }, 200, screen)).toEqual({
      up: true,
    });
  });

  it("is no taller than the larger side when neither has room (a phone held sideways)", () => {
    expect(
      menuPlace({ top: 180, bottom: 220 }, 320, { top: 64, bottom: 375 }),
    ).toEqual({ up: false, max: 143 });
  });

  it("isn't cut off by the week's card on the last day", () => {
    const css = readFileSync(
      new URL("./CalendarPage.module.css", import.meta.url),
      "utf8",
    );
    const last = [
      ...css.matchAll(
        /\.calendar-layout \.(?:panel|week-panel) \{[^}]*overflow: (\w+)/g,
      ),
    ].at(-1);
    expect(last?.[1]).toBe("visible");
  });
});
