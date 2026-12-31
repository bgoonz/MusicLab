import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
// Any language but English.
vi.mock("../../i18n", async (original) => ({
  ...(await original<typeof import("../../i18n")>()),
  t: (english: string) => `«${english}»`,
}));

import { ShareMenu } from "./PageShare";

it("shows the link to copy by hand when copying fails, in every language", async () => {
  vi.stubGlobal("document", {
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal("navigator", {
    clipboard: { writeText: () => Promise.reject(new Error("blocked")) },
  });
  const url = "https://example.org/about";
  const menu = mount(() =>
    ShareMenu({ page: { title: "About", url }, targets: [] }),
  );
  const press = (label: string) => {
    const button = find(
      menu.result,
      (e) => e.type === "button" && e.props.children === `«${label}»`,
    );
    return (button!.props.onClick as () => unknown)();
  };
  press("Share");
  await menu.settle();
  await press("Copy link");
  await menu.settle();
  expect(find(menu.result, (e) => e.type === "input")?.props.value).toBe(url);
});
