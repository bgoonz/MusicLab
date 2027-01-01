import { describe, expect, it } from "vitest";
import { AppleAccountError } from "../sign-in/sign-in-method";
import {
  AccountNotDeletedError,
  DELETE_IN_THE_APP,
  deleteAccountInOrder,
  SIGN_IN_NOT_CONFIRMED,
  type AccountDeletionSteps,
} from "./delete-account";
import {
  RECENT_SIGN_IN_MS,
  returningSignIn,
  signedInRecently,
} from "../sign-in/firebase-auth";

function fakeSteps(signIn: () => Promise<void>) {
  const calls: string[] = [];
  const steps: AccountDeletionSteps = {
    confirmSignIn: async () => {
      calls.push("sign-in");
      await signIn();
    },
    deleteData: [
      async () => {
        calls.push("data");
      },
      async () => {
        calls.push("comments");
      },
    ],
    requestRefund: async () => {
      calls.push("refund");
    },
    deleteUser: async () => {
      calls.push("user");
    },
  };
  return { calls, steps };
}

describe("deleteAccountInOrder", () => {
  it("deletes nothing when the fresh sign-in is cancelled or blocked", async () => {
    const { calls, steps } = fakeSteps(async () => {
      throw Object.assign(new Error("closed"), { code: "auth/popup-blocked" });
    });
    await expect(deleteAccountInOrder(steps)).rejects.toThrow(
      SIGN_IN_NOT_CONFIRMED,
    );
    expect(calls).toEqual(["sign-in"]);
  });

  it("sends an account made with Apple to the iPhone app", async () => {
    const { calls, steps } = fakeSteps(async () => {
      throw new AppleAccountError();
    });
    await expect(deleteAccountInOrder(steps)).rejects.toThrow(
      DELETE_IN_THE_APP,
    );
    expect(calls).toEqual(["sign-in"]);
  });

  it("signs in again first, then deletes the data, files the refund and deletes the account", async () => {
    const { calls, steps } = fakeSteps(async () => {});
    await deleteAccountInOrder(steps);
    expect(calls).toEqual(["sign-in", "data", "comments", "refund", "user"]);
  });

  it("asks for the sign-in synchronously, before any other await", () => {
    const { calls, steps } = fakeSteps(() => new Promise(() => {}));
    void deleteAccountInOrder(steps);
    expect(calls).toEqual(["sign-in"]);
  });

  it("tries a step again, and keeps the account when it still fails", async () => {
    const waits: number[] = [];
    const wait = async (ms: number) => void waits.push(ms);
    const { calls, steps } = fakeSteps(async () => {});
    let failures = 2;
    steps.deleteData[0] = async () => {
      calls.push("data");
      if (failures-- > 0) throw new Error("offline");
    };
    await deleteAccountInOrder(steps, wait);
    expect(calls).toEqual([
      "sign-in",
      ...["data", "data", "data"],
      ...["comments", "refund", "user"],
    ]);
    expect(waits).toEqual([1000, 3000]);

    calls.length = 0;
    failures = 3;
    await expect(deleteAccountInOrder(steps, wait)).rejects.toThrow(
      AccountNotDeletedError,
    );
    expect(calls).toEqual(["sign-in", "data", "data", "data"]);
  });

  it("keeps the account when the refund can't be filed, so pressing Delete again files it", async () => {
    const { calls, steps } = fakeSteps(async () => {});
    steps.requestRefund = async () => {
      calls.push("refund");
      throw new Error("offline");
    };
    await expect(deleteAccountInOrder(steps, async () => {})).rejects.toThrow(
      AccountNotDeletedError,
    );
    expect(calls).toEqual([
      ...["sign-in", "data", "comments"],
      ...["refund", "refund", "refund"],
    ]);
  });
});

describe("a refund that can't be made", () => {
  it("says the data is gone and the account kept, not that the connection failed", async () => {
    const { steps } = fakeSteps(async () => {});
    steps.requestRefund = async () => {
      throw new Error("offline");
    };
    const failed = deleteAccountInOrder(steps, async () => {});
    await expect(failed).rejects.toBeInstanceOf(AccountNotDeletedError);
    await expect(failed).rejects.toThrow(
      /couldn't refund any unused credit.*contact form on the About page/,
    );
    await expect(failed).rejects.not.toThrow(/connection/);
  });

  it("finishes when Delete is pressed again", async () => {
    const { calls, steps } = fakeSteps(async () => {});
    let failures = 3;
    steps.requestRefund = async () => {
      calls.push("refund");
      if (failures-- > 0) throw new Error("offline");
    };
    const press = () => deleteAccountInOrder(steps, async () => {});
    await expect(press()).rejects.toThrow(AccountNotDeletedError);
    expect(calls).not.toContain("user");
    calls.length = 0;
    await press();
    expect(calls).toEqual(["sign-in", "data", "comments", "refund", "user"]);
  });
});

describe("a deletion that outlasts the sign-in", () => {
  it("asks for a new sign-in instead of blaming the connection", async () => {
    const { steps } = fakeSteps(async () => {});
    steps.deleteUser = async () => {
      throw Object.assign(new Error("too old"), {
        code: "auth/requires-recent-login",
      });
    };
    await expect(deleteAccountInOrder(steps, async () => {})).rejects.toThrow(
      "sign in again",
    );
  });

  it("starts with at least 4 of Firebase's 5 minutes left", () => {
    expect(RECENT_SIGN_IN_MS).toBeLessThanOrEqual(60_000);
  });
});

describe("signedInRecently", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  it("accepts a sign-in within the window and refuses older, future or unknown ones", () => {
    expect(signedInRecently(new Date(now - 30_000).toUTCString(), now)).toBe(
      true,
    );
    expect(
      signedInRecently(
        new Date(now - RECENT_SIGN_IN_MS - 1000).toUTCString(),
        now,
      ),
    ).toBe(false);
    expect(signedInRecently(new Date(now + 60_000).toUTCString(), now)).toBe(
      false,
    );
    expect(signedInRecently(undefined, now)).toBe(false);
  });
});

describe("returningSignIn", () => {
  it("is false on the sign-in that created the account, true on a later one", () => {
    const created = new Date(Date.UTC(2026, 11, 1, 10, 0, 0));
    expect(returningSignIn(created.toUTCString(), created.toUTCString())).toBe(
      false,
    );
    expect(
      returningSignIn(
        created.toUTCString(),
        new Date(created.getTime() + 1000).toUTCString(),
      ),
    ).toBe(false);
    expect(
      returningSignIn(
        created.toUTCString(),
        new Date(created.getTime() + 86_400_000).toUTCString(),
      ),
    ).toBe(true);
    expect(returningSignIn(undefined, created.toUTCString())).toBe(false);
    expect(returningSignIn(created.toUTCString(), undefined)).toBe(false);
  });

  it("counts someone who stayed signed in as returning once the account is a day old", () => {
    const created = new Date(Date.UTC(2026, 11, 1, 10, 0, 0));
    const first = created.toUTCString();
    expect(returningSignIn(first, first, created.getTime() + 60_000)).toBe(
      false,
    );
    expect(returningSignIn(first, first, created.getTime() + 86_400_000)).toBe(
      true,
    );
  });
});
