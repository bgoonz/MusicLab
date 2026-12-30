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
