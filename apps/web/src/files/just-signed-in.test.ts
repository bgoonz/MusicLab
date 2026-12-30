import { expect, it } from "vitest";
import { JustSignedIn } from "./just-signed-in";

it("is true once for a guest who signs in, even when the code is only there later", () => {
  const who = new JustSignedIn();
  who.see(null, true);
  // Signed in; the Drive code starts loading and hasn't asked yet.
  who.see("ana", true);
  who.see("ana", true);
  expect(who.take("ana")).toBe(true);
  who.see("ana", true);
  expect(who.take("ana")).toBe(false);
});

it("is false on a page that opens signed in", () => {
  const who = new JustSignedIn();
  // Not known yet who it is: that isn't a guest.
  who.see(null, false);
  who.see("ana", true);
  expect(who.take("ana")).toBe(false);
});

it("is false for the guest, and true again for the next one who signs in", () => {
  const who = new JustSignedIn();
  who.see(null, true);
  expect(who.take(null)).toBe(false);
  expect(who.take("ana")).toBe(true);
  who.see(null, true);
  expect(who.take(null)).toBe(false);
  expect(who.take("ben")).toBe(true);
});
