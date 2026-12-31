import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXED_SETTINGS, withSettings } from "../../apps/worker/src/settings";
import {
  COMING_SECRETS,
  countSettings,
  DEPLOY_SETTINGS,
  MOST_SETTINGS,
  readSettingsCount,
  SECRETS,
  varNames,
} from "./worker-settings.mjs";

const root = join(import.meta.dirname, "../..");
const toml = readFileSync(join(root, "apps/worker/wrangler.toml"), "utf8");

/** Settings the code has a value of its own for, set nowhere now; Cloudflare's bindings are not settings. */
const UNSET = ["WELCOME_DAILY_MAX", "WELCOME_FROM"];
const BINDINGS = ["DB", "ALERT_EMAIL", "BUILD_RUNS", "RUN_HOST"];

describe("the live Worker's settings", () => {
  it(`stay at ${MOST_SETTINGS} or fewer: Cloudflare refuses a deploy with more than 64`, () => {
    const count = readSettingsCount(root);
    expect(
      count.ok,
      `${count.text}. Move fixed ones from wrangler.toml to apps/worker/src/settings.ts.`,
    ).toBe(true);
  });

  it("are all counted: every name the code reads is in one of the lists", () => {
    const src = join(root, "apps/worker/src");
    const read = new Set(
      readdirSync(src, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
        .flatMap((file) =>
          [
            ...readFileSync(join(src, file), "utf8").matchAll(
              /\benv\.([A-Z][A-Z0-9_]+)/g,
            ),
          ].map((match) => match[1]!),
        ),
    );
    // config.ts's own names have a value there when they are set nowhere; the count needs them only once set.
    const inConfig = [
      ...readFileSync(join(src, "config.ts"), "utf8").matchAll(
        /\benv\.([A-Z][A-Z0-9_]+)/g,
      ),
    ].map((match) => match[1]!);
    const secrets = [...SECRETS, ...COMING_SECRETS];
    const known = new Set([
      ...varNames(toml),
      ...Object.keys(FIXED_SETTINGS),
      ...DEPLOY_SETTINGS,
      ...secrets,
      ...inConfig,
      ...UNSET,
      ...BINDINGS,
    ]);
    expect([...read].filter((name) => !known.has(name))).toEqual([]);
    // And no secret stays on the list after the code stopped reading it.
    expect(secrets.filter((name) => !read.has(name))).toEqual([]);
  });

  it("are each in one place", () => {
    const names = [
      ...varNames(toml),
      ...Object.keys(FIXED_SETTINGS),
      ...DEPLOY_SETTINGS,
      ...SECRETS,
      ...COMING_SECRETS,
    ];
    expect(names.filter((name, at) => names.indexOf(name) !== at)).toEqual([]);
  });
});

describe("counting", () => {
  it("reads only [vars], whatever the values hold", () => {
    expect(
      varNames(
        'name = "x"\n[build]\ncommand = "y"\n[vars]\n# OLD = "1"\nA = "x = y"\n B="2"\n\n[triggers]\ncrons = []\n',
      ),
    ).toEqual(["A", "B"]);
    expect(varNames(toml)).toContain("CLOUD_SYNC");
  });

  it("refuses the 67 that Cloudflare refused", () => {
    const vars = (count: number) =>
      `[vars]\n${Array.from({ length: count }, (_, i) => `V${i} = "1"`).join("\n")}\n`;
    const others =
      DEPLOY_SETTINGS.length + SECRETS.length + COMING_SECRETS.length;
    expect(countSettings(vars(49)).ok).toBe(false);
    expect(countSettings(vars(MOST_SETTINGS - others + 1)).ok).toBe(false);
    expect(countSettings(vars(MOST_SETTINGS - others)).ok).toBe(true);
  });
});

describe("the fixed settings", () => {
  it("give way to the environment, an empty value included", () => {
    expect(withSettings({}).valueOf()).toEqual(FIXED_SETTINGS);
    expect(
      withSettings({ HELP_MODEL: "other/model", FEEDBACK_REPO: "", NEW: "1" }),
    ).toEqual({
      ...FIXED_SETTINGS,
      HELP_MODEL: "other/model",
      FEEDBACK_REPO: "",
      NEW: "1",
    });
  });
});
