import { expect, it, vi } from "vitest";
import { appAddress, takeDriveReturn } from "./drive-return";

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

it("hands on only an answer the app started, always to the app's one address", () => {
  const to = (state: string, code: string | null = "c") =>
    appAddress({ state, code });
  expect(to("ios.abc_-1")).toBe(
    "com.practicelabmusic.app://files/connect?state=ios.abc_-1&code=c",
  );
  expect(to("ios.abc", null)).toBe(
    "com.practicelabmusic.app://files/connect?state=ios.abc",
  );
  // A code can't add anything to the address.
  expect(to("ios.abc", "c&state=other")).toContain("code=c%26state%3Dother");
  for (const state of ["abc", "windows.abc", "ios.", "ios.a/b", "xios.abc"])
    expect(to(state), state).toBeNull();
});
