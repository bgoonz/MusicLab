import { describe, expect, it } from "vitest";
import { explainSignInError } from "./sign-in-error";

const firebase = (code: string) =>
  Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe("explainSignInError", () => {
  it("says nothing when the person closed the window", () => {
    expect(
      explainSignInError(firebase("auth/popup-closed-by-user")),
    ).toBeNull();
    expect(
      explainSignInError(firebase("auth/cancelled-popup-request")),
    ).toBeNull();
  });

  it("explains a blocked pop-up in plain words", () => {
    expect(explainSignInError(firebase("auth/popup-blocked"))).toMatch(
      /blocked the sign-in window/,
    );
  });

  it("never shows Firebase's own message", () => {
    for (const error of [
      firebase("auth/internal-error"),
      new Error("boom"),
      null,
      undefined,
      "x",
    ]) {
      expect(explainSignInError(error)).not.toMatch(/Firebase|auth\//);
    }
  });

  it("says the app can't sign in yet where its plugin is missing (Android)", () => {
    expect(
      explainSignInError(
        Object.assign(new Error("x"), { code: "UNIMPLEMENTED" }),
      ),
    ).toMatch(/isn't available in this version of the app/);
  });
});

it("sends someone in another app's own browser to Safari or Chrome", () => {
  const instagram =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 Instagram 380.0.0.28.85";
  expect(explainSignInError(firebase("auth/popup-blocked"), instagram)).toMatch(
    /Safari or Chrome/,
  );
  expect(
    explainSignInError(firebase("auth/popup-closed-by-user"), instagram),
  ).toBeNull();
  expect(
    explainSignInError(firebase("auth/network-request-failed"), instagram),
  ).toMatch(/connection/);
});
