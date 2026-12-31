import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { takeDate } from "./TakesPanel";

it("gives a take's year once it isn't this one", () => {
  const recorded = new Date(2026, 11, 31, 10, 12).getTime();
  expect(takeDate(recorded, new Date(2026, 11, 31, 23))).not.toContain("2026");
  expect(takeDate(recorded, new Date(2027, 0, 1, 1))).toContain("2026");
});

it("keeps the takes to a part of the screen in full page, scrolling on their own", () => {
  const css = readFileSync(
    new URL("./TakesPanel.module.css", import.meta.url),
    "utf8",
  );
  const rule = css.match(
    /:global\(\[data-full-page\]\) \.takes-panel \{([^}]*)\}/,
  )?.[1];
  expect(rule).toMatch(/flex: none/);
  expect(rule).toMatch(/max-height: \d+dvh/);
  expect(rule).toMatch(/overflow-y: auto/);
});
