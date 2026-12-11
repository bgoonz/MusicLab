import { describe, expect, it } from "vitest";
import { ToolManifestSchema } from "./manifest";
import { SandboxToHostSchema } from "./messages";
import {
  MAX_SETTINGS,
  SessionResultSchema,
  SettingsSchema,
  resolveSettings,
  type SettingField,
} from "./settings";

const FIELDS: SettingField[] = [
  {
    key: "bpm",
    label: "Tempo",
    type: "number",
    default: 80,
    min: 40,
    max: 200,
  },
  {
    key: "clef",
    label: "Clef",
    type: "select",
    default: "treble",
    options: ["treble", { value: "bass", label: "Bass clef" }],
  },
  { key: "goal", label: "Goal", type: "text", default: "", maxLength: 10 },
  { key: "swing", label: "Swing", type: "boolean", default: false },
];

describe("tool settings", () => {
  it("fills defaults and keeps only values that fit each field", () => {
    expect(resolveSettings(FIELDS)).toEqual({
      bpm: 80,
      clef: "treble",
      goal: "",
      swing: false,
    });
    expect(
      resolveSettings(FIELDS, {
        bpm: 500,
        clef: "alto",
        goal: "clean changes",
        swing: "yes",
        extra: 1,
      }),
    ).toEqual({ bpm: 200, clef: "treble", goal: "clean chan", swing: false });
    expect(
      resolveSettings(FIELDS, { bpm: 60, clef: "bass", swing: true }),
    ).toMatchObject({ bpm: 60, clef: "bass", swing: true });
  });

  it("validates declared settings in the manifest", () => {
    const manifest = {
      id: "drill-1",
      version: 1,
      sdkVersion: "0",
      title: "Drill",
      category: "Rhythm",
    };
    expect(
      ToolManifestSchema.safeParse({ ...manifest, settings: FIELDS }).success,
    ).toBe(true);
    expect(SettingsSchema.safeParse([FIELDS[0], FIELDS[0]]).success).toBe(
      false,
    );
    expect(
      SettingsSchema.safeParse([
        { key: "bad key", label: "x", type: "boolean", default: true },
      ]).success,
    ).toBe(false);
  });

  it("allows up to 24 settings (a merged template keeps every setting of the tools it replaced)", () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        key: `s${i}`,
        label: `Setting ${i}`,
        type: "boolean" as const,
        default: false,
      }));
    expect(MAX_SETTINGS).toBe(24);
    expect(SettingsSchema.safeParse(many(24)).success).toBe(true);
    expect(SettingsSchema.safeParse(many(25)).success).toBe(false);
  });

  it("accepts session results and rejects oversized ones", () => {
    expect(
      SandboxToHostSchema.safeParse({
        type: "result",
        result: {
          summary: "9 of 10",
          attempts: 10,
          correct: 9,
          missed: ["m6"],
        },
      }).success,
    ).toBe(true);
    const many = Object.fromEntries(
      Array.from({ length: 11 }, (_, i) => [`m${i}`, i]),
    );
    expect(SessionResultSchema.safeParse({ measurements: many }).success).toBe(
      false,
    );
    expect(SessionResultSchema.safeParse({ correct: -1 }).success).toBe(false);
  });
});
