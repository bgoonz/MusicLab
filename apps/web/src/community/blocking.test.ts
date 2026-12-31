import { expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
type Settings = { blockedPeople: { uid: string; name: string }[] };
const account = vi.hoisted(() => ({
  settings: { blockedPeople: [] } as Settings,
}));
vi.mock("../app/settings/settings", () => ({
  useUserSettings: () => ({
    settings: account.settings,
    update: (change: (now: Settings) => Partial<Settings>) => {
      account.settings = { ...account.settings, ...change(account.settings) };
    },
  }),
}));

import { currentUndo } from "../app/interaction/undo";
import { useBlockPerson } from "./blocking";

it("undoing a block leaves everyone else's as it is by then", async () => {
  account.settings = { blockedPeople: [{ uid: "ben", name: "Ben" }] };
  const { askToBlock } = mount(() => useBlockPerson()).result;
  await askToBlock("cy", "Cy");
  expect(account.settings.blockedPeople.map((p) => p.uid)).toEqual([
    "ben",
    "cy",
  ]);
  // Ben is unblocked in Settings before Undo is pressed.
  account.settings = { blockedPeople: [{ uid: "cy", name: "Cy" }] };
  await currentUndo()!.onUndo!();
  expect(account.settings.blockedPeople).toEqual([]);
});
