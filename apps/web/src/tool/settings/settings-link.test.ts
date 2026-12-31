import { describe, expect, it } from "vitest";
import type { SettingField } from "@practice-lab/protocol";
import {
  decodeSettings,
  encodeSettings,
  withSettingsParam,
} from "./settings-link";

const fields: SettingField[] = [
  {
    key: "bpm",
    label: "Tempo",
    type: "number",
    default: 80,
    min: 40,
    max: 220,
    unit: "BPM",
  },
  {
    key: "subdivide",
    label: "Subdivide",
    type: "select",
    default: "1",
    options: [
      { value: "1", label: "No" },
      { value: "2", label: "Eighths" },
    ],
  },
  { key: "name", label: "Name", type: "text", default: "", maxLength: 10 },
  { key: "count", label: "Count in", type: "boolean", default: false },
];
const defaults = { bpm: 80, subdivide: "1", name: "", count: false };

const b64 = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

describe("settings links", () => {
  it("round-trips chosen settings and keeps only what differs from the defaults", () => {
    const param = encodeSettings(fields, {
      bpm: 104,
      subdivide: "2",
      name: "Étude",
      count: false,
    });
    expect(JSON.parse(Buffer.from(param, "base64url").toString())).toEqual({
      bpm: 104,
      subdivide: "2",
      name: "Étude",
    });
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeSettings(fields, param)).toEqual({
      bpm: 104,
      subdivide: "2",
      name: "Étude",
      count: false,
    });
  });

  it("keeps the defaults as a short preset", () => {
    const param = encodeSettings(fields, { ...defaults });
    expect(param).toBe("e30");
    expect(decodeSettings(fields, param)).toEqual(defaults);
  });

  it("drops keys the tool doesn't declare when encoding", () => {
    const param = encodeSettings(fields, { bpm: 90, secret: "x" } as never);
    expect(JSON.parse(Buffer.from(param, "base64url").toString())).toEqual({
      bpm: 90,
    });
  });

  it("clamps numbers and cuts text as a routine's settings are", () => {
    expect(
      decodeSettings(fields, b64({ bpm: 999, name: "a very long name" })),
    ).toEqual({ ...defaults, bpm: 220, name: "a very lon" });
  });

  it("ignores values that don't fit and keys the tool no longer has", () => {
    expect(
      decodeSettings(
        fields,
        b64({ bpm: "fast", subdivide: "9", count: true, old: 3 }),
      ),
    ).toEqual({ ...defaults, count: true });
  });

  it("ignores a link whose settings are all stale or wrong", () => {
    expect(decodeSettings(fields, b64({ tempo: 100 }))).toBeNull();
    expect(decodeSettings(fields, b64({ bpm: null }))).toBeNull();
  });

  it("ignores garbage silently", () => {
    for (const bad of [
      "",
      "!!!",
      "e30=",
      "bm90IGpzb24",
      b64([1, 2]),
      b64("text"),
      b64(null),
      "a".repeat(7000),
    ]) {
      expect(decodeSettings(fields, bad)).toBeNull();
    }
    expect(decodeSettings(fields, null)).toBeNull();
    // Not UTF-8.
    expect(
      decodeSettings(fields, Buffer.from([0xff, 0xfe]).toString("base64url")),
    ).toBeNull();
  });

  it("does nothing for a tool without declared settings", () => {
    expect(decodeSettings(undefined, "e30")).toBeNull();
    expect(decodeSettings([], "e30")).toBeNull();
  });

  it("sets and removes the parameter, keeping the rest of the address", () => {
    expect(withSettingsParam("/practice/gap-click?x=1", "abc")).toBe(
      "/practice/gap-click?x=1&settings=abc",
    );
    expect(
      withSettingsParam("/practice/gap-click?settings=old&x=1", "new"),
    ).toBe("/practice/gap-click?settings=new&x=1");
    expect(withSettingsParam("/practice/gap-click?settings=old", null)).toBe(
      "/practice/gap-click",
    );
  });
});
