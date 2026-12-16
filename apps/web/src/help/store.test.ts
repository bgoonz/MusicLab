import { describe, expect, it } from "vitest";
import { addMessage, helpForUser, helpState } from "./store";

describe("page help conversation", () => {
  it("does not carry over to another account", () => {
    helpForUser("ann");
    addMessage({ role: "user", text: "What does this slider do?", path: "/" });
    helpForUser("ann");
    expect(helpState().messages).toHaveLength(1);
    // Ann signs out and Ben signs in on the same tab.
    helpForUser("guest-1");
    expect(helpState().messages).toEqual([]);
    helpForUser("ben");
    expect(helpState().messages).toEqual([]);
  });

  it("stays with a guest who signs in, and goes when they sign out", () => {
    helpForUser("guest-2");
    addMessage({ role: "user", text: "How do I save this?", path: "/" });
    helpForUser("cy");
    expect(helpState().messages).toHaveLength(1);
    helpForUser("guest-2");
    expect(helpState().messages).toEqual([]);
  });
});
