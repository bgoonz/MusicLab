import { describe, expect, it, vi } from "vitest";
import {
  AccountCacheAuth,
  deleteAccountAndClear,
  signOutAndClear,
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
