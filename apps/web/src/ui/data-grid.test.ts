import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  GRID_THEME_PARAMS,
  layoutColumns,
  PHONE_PIN,
  PINNED_WIDTH,
  type GridColumn,
} from "./data-grid";

type Row = { a: string; b: string; c: string };
const columns: GridColumn<Row>[] = [
  { field: "a", minWidth: 160, flex: 2 },
  { field: "b", hideBelow: 500 },
  { field: "c", hideBelow: 900 },
];

describe("layoutColumns", () => {
  it("shows every column and pins nothing on a wide grid", () => {
    const out = layoutColumns(columns, 1200);
    expect(out.map((c) => c.hide)).toEqual([false, false, false]);
    expect(out.map((c) => c.pinned)).toEqual([null, null, null]);
    expect(out[0]!.flex).toBe(2);
  });

  it("hides columns below their width and pins a narrow first column on phones", () => {
    const out = layoutColumns(columns, 375);
    expect(out.map((c) => c.hide)).toEqual([false, true, true]);
    expect(out[0]).toMatchObject({
      pinned: "left",
      width: PINNED_WIDTH,
      minWidth: PINNED_WIDTH,
      flex: 0,
    });
    expect(layoutColumns(columns, PHONE_PIN)[0]!.pinned).toBeNull();
  });

  it("pins the first visible column, and leaves a column's own pin alone", () => {
    const out = layoutColumns<Row>(
      [{ field: "a", hideBelow: 400 }, { field: "b" }, { field: "c" }],
      375,
    );
    expect(out.map((c) => c.pinned)).toEqual([null, "left", null]);
    const own = layoutColumns<Row>(
      [
        { field: "a", pinned: "left", minWidth: 170 },
        { field: "b" },
        { field: "c" },
      ],
      375,
    );
    expect(own[0]).toMatchObject({ pinned: "left", minWidth: 170 });
    expect(own[1]!.pinned).toBeNull();
  });

  it("gives a fixed (flex 0) column its minimum width", () => {
    expect(
      layoutColumns<Row>(
        [
          { field: "a", flex: 0, minWidth: 90 },
          { field: "b", flex: 0, minWidth: 90, width: 120 },
        ],
        1200,
      ).map((c) => c.width),
    ).toEqual([90, 120]);
  });

  it("gives a fixed column its phone width on phones", () => {
    const fixed: GridColumn<Row>[] = [
      { field: "a" },
      { field: "b" },
      { field: "c", flex: 0, minWidth: 300, phoneWidth: 170 },
    ];
    expect(layoutColumns(fixed, 1200)[2]!.width).toBe(300);
    expect(layoutColumns(fixed, 375)[2]).toMatchObject({
      width: 170,
      minWidth: 170,
    });
  });

  it("waits for a measured width before hiding anything", () => {
    expect(layoutColumns(columns, 0).map((c) => [c.hide, c.pinned])).toEqual([
      [false, null],
      [false, null],
      [false, null],
    ]);
  });
});

describe("grid theme", () => {
  it("uses only the design system's tokens for colours, fonts and sizes", () => {
    const css = readFileSync(new URL("../global.css", import.meta.url), "utf8");
    const tokens = new Set(
      [...css.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]),
    );
    for (const [key, value] of Object.entries(GRID_THEME_PARAMS)) {
      const text =
        typeof value === "object" ? JSON.stringify(value) : String(value);
      if (
        ["fontFamily", "headerFontFamily", "browserColorScheme"].includes(key)
      ) {
        expect(text).toBe("inherit");
        continue;
      }
      if (key === "headerFontWeight") continue;
      const used = [...text.matchAll(/var\(--([a-z0-9-]+)\)/g)].map(
        (m) => m[1],
      );
      expect(used.length, key).toBeGreaterThan(0);
      for (const token of used)
        expect(tokens.has(token), `${key}: --${token}`).toBe(true);
    }
  });
});
