import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
vi.mock("./offline", () => ({
  PART_NEEDS_CONNECTION: "",
  useOnline: () => true,
}));
const database = vi.hoisted(() => ({ end: () => {} }));
const recovery = vi.hoisted(() => ({ stuck: false }));
vi.mock("../chunk-recovery", async (original) => ({
  ...(await original<typeof import("../chunk-recovery")>()),
  isStuck: () => recovery.stuck,
}));
vi.mock("../../services/firebase", () => ({
  databaseEnded: () => false,
  onDatabaseEnded: (listener: () => void) => {
    database.end = listener;
    return () => {};
  },
}));

vi.mock("../../services/after-startup", () => ({
  afterStartup: (run: () => void) => (run(), () => {}),
}));

import { UpdateBanner } from "./UpdateBanner";

it("offers to reload once another tab has ended the database here", async () => {
  const banner = mount(UpdateBanner);
  expect(banner.result).toBeNull();
  database.end();
  await banner.settle();
  const shown = JSON.stringify(
    find(banner.result, (e) => e.props["data-testid"] === "update-banner"),
  );
  expect(shown).toContain("Your account changed in another tab.");
  expect(shown).toContain("Reload");
});

it("says to let a build finish before the reload, without promising it is kept", () => {
  recovery.stuck = true;
  const shown = JSON.stringify(mount(UpdateBanner).result);
  recovery.stuck = false;
  expect(shown).toContain("If a tool is being built, wait for it to finish");
});

it("offers a newer version without a commit's title, which is a note between us", async () => {
  vi.stubEnv("PROD", true);
  const page = new EventTarget();
  vi.stubGlobal(
    "document",
    Object.assign(page, { visibilityState: "visible" }),
  );
  vi.stubGlobal("window", { setInterval: () => 1, clearInterval: () => {} });
  let commit = "a";
  vi.stubGlobal("fetch", async () =>
    Response.json({ commit, change: "Merge branch 'claude/some-work'" }),
  );
  const banner = mount(UpdateBanner);
  const turn = () => new Promise((resolve) => setTimeout(resolve, 5));
  await turn();
  commit = "b";
  page.dispatchEvent(new Event("visibilitychange"));
  await turn();
  await banner.settle();
  const shown = JSON.stringify(banner.result);
  expect(shown).toContain("A new version of Practice Lab is available.");
  expect(shown).not.toContain("Merge branch");
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
