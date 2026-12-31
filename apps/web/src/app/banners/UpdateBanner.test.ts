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
vi.mock("../../services/firebase", () => ({
  databaseEnded: () => false,
  onDatabaseEnded: (listener: () => void) => {
    database.end = listener;
    return () => {};
  },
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
