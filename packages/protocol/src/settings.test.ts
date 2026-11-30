import { describe, expect, it } from "vitest";
import { ToolManifestSchema } from "./manifest";
import { SandboxToHostSchema } from "./messages";
import { SessionResultSchema, SettingsSchema, decodeSharedSettings, describeSettings, encodeSharedSettings, resolveSettings, type SettingField } from "./settings";

const FIELDS: SettingField[] = [
  { key: "bpm", label: "Tempo", type: "number", default: 80, min: 40, max: 200 },
  { key: "clef", label: "Clef", type: "select", default: "treble", options: ["treble", { value: "bass", label: "Bass clef" }] },
  { key: "goal", label: "Goal", type: "text", default: "", maxLength: 10 },
  { key: "swing", label: "Swing", type: "boolean", default: false },
];

describe("tool settings", () => {
  it("fills defaults and keeps only values that fit each field", () => {
    expect(resolveSettings(FIELDS)).toEqual({ bpm: 80, clef: "treble", goal: "", swing: false });
    expect(resolveSettings(FIELDS, { bpm: 500, clef: "alto", goal: "clean changes", swing: "yes", extra: 1 }))
      .toEqual({ bpm: 200, clef: "treble", goal: "clean chan", swing: false });
    expect(resolveSettings(FIELDS, { bpm: 60, clef: "bass", swing: true })).toMatchObject({ bpm: 60, clef: "bass", swing: true });
  });

  it("validates declared settings in the manifest", () => {
    const manifest = { id: "drill-1", version: 1, sdkVersion: "0", title: "Drill", category: "Rhythm" };
    expect(ToolManifestSchema.safeParse({ ...manifest, settings: FIELDS }).success).toBe(true);
    expect(SettingsSchema.safeParse([FIELDS[0], FIELDS[0]]).success).toBe(false);
    expect(SettingsSchema.safeParse([{ key: "bad key", label: "x", type: "boolean", default: true }]).success).toBe(false);
  });

  it("accepts session results and rejects oversized ones", () => {
    expect(SandboxToHostSchema.safeParse({ type: "result", result: { summary: "9 of 10", attempts: 10, correct: 9, missed: ["m6"] } }).success).toBe(true);
    const many = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`m${i}`, i]));
    expect(SessionResultSchema.safeParse({ measurements: many }).success).toBe(false);
    expect(SessionResultSchema.safeParse({ correct: -1 }).success).toBe(false);
  });

  it("puts changed settings in a shared link and reads them back", () => {
    const query = encodeSharedSettings(FIELDS, { bpm: 96, clef: "bass", goal: "a & b", swing: true });
    expect(query).toBe("_preset&bpm=96&clef=bass&goal=a+%26+b&swing=1");
    expect(decodeSharedSettings(FIELDS, `?${query}`)).toEqual({ bpm: 96, clef: "bass", goal: "a & b", swing: true });
    // Defaults are left out of the link, and a link with only the marker opens the defaults.
    expect(encodeSharedSettings(FIELDS, resolveSettings(FIELDS))).toBe("_preset");
    expect(decodeSharedSettings(FIELDS, "?_preset")).toEqual(resolveSettings(FIELDS));
  });

  it("checks shared link values like any preset and ignores ordinary addresses", () => {
    expect(decodeSharedSettings(FIELDS, "?_preset&bpm=900&clef=alto&swing=maybe&other=1")).toEqual({ bpm: 200, clef: "treble", goal: "", swing: false });
    expect(decodeSharedSettings(FIELDS, "?_preset&bpm=abc")).toMatchObject({ bpm: 80 });
    expect(decodeSharedSettings(FIELDS, "?bpm=96")).toBeNull();
    expect(decodeSharedSettings([], "?_preset")).toBeNull();
  });

  it("describes the settings that differ from the defaults", () => {
    expect(describeSettings(FIELDS, { bpm: 96, clef: "bass", goal: "", swing: true })).toBe("Tempo: 96 · Clef: Bass clef · Swing: on");
  });
});
