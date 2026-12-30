import { expect, it, vi } from "vitest";
import { takeDriveReturn } from "./drive-return";

it("takes Google's code out of the address, and nothing from other pages", () => {
  const past = { state: null, replaceState: vi.fn() };
  const at = (pathname: string, search: string) =>
    takeDriveReturn({ pathname, search }, past);
  expect(at("/files", "?state=s&code=c")).toBeNull();
  expect(at("/files/connect", "")).toBeNull();
  expect(past.replaceState).not.toHaveBeenCalled();
  expect(at("/files/connect", "?state=s&code=c&scope=x")).toEqual({
    state: "s",
    code: "c",
  });
  expect(past.replaceState).toHaveBeenCalledWith(null, "", "/files/connect");
  // Cancel at Google.
  expect(at("/files/connect", "?error=access_denied&state=s")).toEqual({
    state: "s",
    code: null,
  });
});
