import { describe, expect, it } from "vitest";
import {
  DEFAULT_USER_SETTINGS,
  aboutTheMusician,
  parseUserSettings,
  settingDefaultsFromPreferences,
} from "./user-settings";

describe("user settings", () => {
  it("defaults leave each tool's own choices and follow the system theme", () => {
    expect(DEFAULT_USER_SETTINGS).toMatchObject({
      defaultTempo: null,
      clef: null,
      sound: null,
      theme: "system",
      timerMode: "count-down",
      effort: null,
    });
  });

  it("keeps valid fields and falls back for damaged or unknown ones", () => {
    const parsed = parseUserSettings({
      defaultTempo: 500,
      clef: "alto",
      theme: "dark",
      instrument: "cello",
      generationInstructions: 7,
      extra: true,
    });
    expect(parsed).toMatchObject({
      defaultTempo: null,
      clef: null,
      theme: "dark",
      instrument: "cello",
      generationInstructions: "",
    });
    expect(parsed).not.toHaveProperty("extra");
    expect(parseUserSettings(null)).toEqual(DEFAULT_USER_SETTINGS);
  });

  it("keeps only known beta features, in their own order, and starts with none", () => {
    expect(DEFAULT_USER_SETTINGS.betaFeatures).toEqual([]);
    expect(
      parseUserSettings({ betaFeatures: ["calendar", "nope", "lessons"] })
        .betaFeatures,
    ).toEqual(["lessons", "calendar"]);
    expect(parseUserSettings({ betaFeatures: "lessons" }).betaFeatures).toEqual(
      [],
    );
  });

  it("turns preferences into tool setting defaults and AI context", () => {
    expect(
      settingDefaultsFromPreferences({
        defaultTempo: 96,
        clef: "bass",
        sound: null,
      }),
    ).toEqual({ bpm: 96, clef: "bass" });
    expect(
      aboutTheMusician({
        instrument: " guitar ",
        generationInstructions: "Beginner.",
      }),
    ).toBe("Instrument: guitar.\nBeginner.");
    expect(
      aboutTheMusician({ instrument: "", generationInstructions: "  " }),
    ).toBeUndefined();
  });

  it("keeps the instrument sounds chosen, dropping only what isn't an id", () => {
    expect(DEFAULT_USER_SETTINGS.instrumentSounds).toEqual({});
    expect(
      parseUserSettings({
        instrumentSounds: {
          "electric-guitar": "ms-basic",
          violin: "ms-basic",
          "Bad Id": "ms-basic",
          piano: 3,
          cello: "<script>",
        },
      }).instrumentSounds,
    ).toEqual({ "electric-guitar": "ms-basic", violin: "ms-basic" });
    expect(
      parseUserSettings({ instrumentSounds: "violin" }).instrumentSounds,
    ).toEqual({});
  });
});
