import { describe, expect, it, vi } from "vitest";
import {
  AccountCacheAuth,
  deleteAccountAndClear,
  signOutAndClear,
  switchAndClear,
  type AccountCacheSteps,
} from "./account-cache";
import { guestUser, type AppUser, type LoadedAuth } from "../sign-in/auth";

function steps(settled: boolean | Error = true) {
  const calls: string[] = [];
  const made: AccountCacheSteps = {
    settled: async () => {
      calls.push("settled");
      if (settled instanceof Error) throw settled;
      return settled;
    },
    forgetProgress: (uid, all) => void calls.push(`forget ${uid} ${all}`),
    markForClearing: () => void calls.push("mark"),
    restart: (to) => void calls.push(`restart ${to ?? "here"}`),
  };
  return { calls, made };
}

describe("signing out clears the account's data here (F-5)", () => {
  it("waits for the account's writes, signs out, clears and starts the page again", async () => {
    const { calls, made } = steps(true);
    const signOut = vi.fn(async () => void calls.push("sign out"));
    expect(await signOutAndClear("uid-1", signOut, made)).toBe("cleared");
    expect(calls).toEqual([
      "settled",
      "sign out",
      "forget uid-1 false",
      "mark",
      "restart here",
    ]);
  });

  it("keeps Firestore's copy while a write still waits to be sent (it goes at the next sign-in)", async () => {
    for (const settled of [false, new Error("offline")]) {
      const { calls, made } = steps(settled);
      const signOut = async () => void calls.push("sign out");
      expect(await signOutAndClear("uid-1", signOut, made)).toBe("kept");
      expect(calls).toEqual(["settled", "sign out", "forget uid-1 false"]);
    }
  });

  it("says which files stay when the page doesn't start again, and leaves that to the start otherwise", async () => {
    for (const settled of [false, true]) {
      const { calls, made } = steps(settled);
      made.files = {
        send: async () => void calls.push("send"),
        leave: async () => void calls.push("leave"),
        say: async () => void calls.push("say"),
      };
      await signOutAndClear("uid-1", async () => {}, made);
      expect(calls.includes("say")).toBe(!settled);
    }
  });

  it("clears nothing when the sign-out fails", async () => {
    const { calls, made } = steps(true);
    await expect(
      signOutAndClear(
        "uid-1",
        async () => {
          throw new Error("network");
        },
        made,
      ),
    ).rejects.toThrow("network");
    expect(calls).toEqual(["settled"]);
  });

  it("clears everything after the account is deleted, and opens the home page", async () => {
    const { calls, made } = steps();
    await deleteAccountAndClear(
      "uid-1",
      async () => void calls.push("delete"),
      made,
    );
    expect(calls).toEqual(["delete", "forget uid-1 true", "mark", "restart /"]);
  });
});

describe("switching to the app's account clears the first one's data here", () => {
  const files = (calls: string[]) => ({
    send: async () => void calls.push("send"),
    leave: async (deleted: string | null) =>
      void calls.push(`leave ${deleted}`),
  });

  it("sends the first account's writes while it is still signed in, then clears and starts the page again", async () => {
    const { calls, made } = steps(true);
    made.files = files(calls);
    const result = await switchAndClear(async (leaving) => {
      await leaving("uid-1");
      calls.push("sign in uid-2");
      return "signed_in";
    }, made);
    expect(result).toBe("signed_in");
    expect(calls).toEqual([
      "settled",
      "send",
      "sign in uid-2",
      "leave null",
      "forget uid-1 false",
      "settled",
      "mark",
      "restart here",
    ]);
  });

  it("keeps Firestore's copy while a write of either account still waits", async () => {
    for (const answers of [
      [false, true],
      [true, false],
    ]) {
      const { calls, made } = steps(true);
      made.settled = async () => answers.shift()!;
      await switchAndClear(async (leaving) => {
        await leaving("uid-1");
        return "signed_in";
      }, made);
      expect(calls).toEqual(["forget uid-1 false", "restart here"]);
    }
  });

  it("clears nothing after a no, when it is the same account, for a guest, or when signing in fails", async () => {
    for (const result of ["stayed", "already", "signed_in"] as const) {
      const { calls, made } = steps(true);
      expect(await switchAndClear(async () => result, made)).toBe(result);
      expect(calls).toEqual([]);
    }
    const { calls, made } = steps(true);
    await expect(
      switchAndClear(async (leaving) => {
        await leaving("uid-1");
        throw new Error("network");
      }, made),
    ).rejects.toThrow("network");
    expect(calls).toEqual(["settled"]);
  });
});

describe("AccountCacheAuth", () => {
  const signedIn: AppUser = {
    id: "uid-1",
    name: "Pat",
    isGuest: false,
  } as AppUser;
  function loaded(user: AppUser) {
    return {
      ready: Promise.resolve(),
      canSignIn: true,
      currentUser: () => user,
      onChange: () => () => {},
      signIn: vi.fn(async () => {}),
      signOut: vi.fn(async () => {}),
      deleteAccount: vi.fn(async () => {}),
      confirmRecentSignIn: vi.fn(async () => {}),
      preparePopup: vi.fn(),
      idToken: vi.fn(async () => "token"),
      isReady: () => true,
      start: async () => {},
    } as unknown as LoadedAuth;
  }

  it("clears after a signed-in account signs out or is deleted", async () => {
    const auth = loaded(signedIn);
    const { calls, made } = steps(true);
    const service = new AccountCacheAuth(async () => auth, made);
    await service.start();
    expect(service.currentUser().id).toBe("uid-1");
    await service.signOut();
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(calls).toContain("restart here");
    await service.deleteAccount();
    expect(auth.deleteAccount).toHaveBeenCalledOnce();
    expect(calls).toContain("forget uid-1 true");
  });

  it("clears when a sign-in link switches the account, only after a yes", async () => {
    const auth = loaded(signedIn);
    auth.signInWithHandoff = async (_token, ask) =>
      (await ask(signedIn)) ? "signed_in" : "stayed";
    const { calls, made } = steps(true);
    const service = new AccountCacheAuth(async () => auth, made);
    expect(await service.signInWithHandoff("token", () => false)).toBe(
      "stayed",
    );
    expect(calls).toEqual([]);
    expect(await service.signInWithHandoff("token", () => true)).toBe(
      "signed_in",
    );
    expect(calls).toContain("forget uid-1 false");
    expect(calls.at(-1)).toBe("restart here");
  });

  it("an account that goes by itself takes only what the server has; a refresh changes nothing", async () => {
    let user = signedIn;
    let changed = (_: AppUser) => {};
    const become = (next: AppUser) => changed((user = next));
    const auth = Object.assign(loaded(signedIn), {
      currentUser: () => user,
      onChange: (listener: (user: AppUser) => void) => {
        changed = listener;
        return () => {};
      },
    });
    const { calls, made } = steps(true);
    const service = new AccountCacheAuth(async () => auth, made);
    await service.start();
    become({ ...signedIn, name: "Pat B" });
    expect(calls).toEqual([]);
    become(guestUser());
    expect(calls).toEqual(["forget uid-1 false"]);
  });

  it("only signs out a guest", async () => {
    const auth = loaded(guestUser());
    const { calls, made } = steps(true);
    const service = new AccountCacheAuth(async () => auth, made);
    await service.start();
    await service.signOut();
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(calls).toEqual([]);
  });
});
