import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { budgetPeriod, readConfig } from "./config";
import { withSettings } from "./settings";

/** The free OpenRouter key's own monthly limit (Bryan raised it on 20 December 2026). */
const FREE_KEY_LIMIT_USD = 35;

const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
const live: Record<string, string> = withSettings(
  Object.fromEntries(
    [...toml.matchAll(/^([A-Z0-9_]+)\s*=\s*"([^"\r\n]*)"/gm)].map((m) => [
      m[1]!,
      m[2]!,
    ]),
  ),
);

describe("the live free AI caps (wrangler.toml)", () => {
  it("are $30 for each month", () => {
    expect(
      budgetPeriod(readConfig(live), new Date("2027-01-01T00:00:00Z")),
    ).toMatchObject({ period: "2027-01", capMicro: 30_000_000 });
  });

  it("fit the free key's limit together with the pictures", () => {
    expect(
      Number(live.MONTHLY_CAP_USD) + Number(live.PICTURES_MONTHLY_USD),
    ).toBeLessThanOrEqual(FREE_KEY_LIMIT_USD);
  });
});
