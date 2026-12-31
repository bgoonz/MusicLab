import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { FOR_EVERY_ACCOUNT, type ServiceId } from "./cloud-name";

const wrangler = readFileSync(
  new URL("../../../../worker/wrangler.toml", import.meta.url),
  "utf8",
);
const setting = (name: string) =>
  new RegExp(`^${name} = "(.*)"`, "m").exec(wrangler)?.[1] ?? "";

it("My files offers a visitor exactly the services that every account can connect on the website", () => {
  const names: Record<ServiceId, string> = {
    "google-drive": "CLOUD_SYNC",
    dropbox: "CLOUD_SYNC_DROPBOX",
  };
  const open = Object.entries(names)
    .filter(
      ([, name]) =>
        setting(name)
          .split(/[\s,]+/)
          .includes("web") && setting(`${name}_EVERYONE`) === "true",
    )
    .map(([service]) => service);
  // Everything switched off in a hurry: that must not wait for a change here.
  if (open.length === 0) return;
  expect(
    [...FOR_EVERY_ACCOUNT].sort(),
    "change FOR_EVERY_ACCOUNT in files/connect/cloud-name.ts together with wrangler.toml",
  ).toEqual(open.sort());
});
