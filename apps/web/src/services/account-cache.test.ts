import { describe, expect, it, vi } from "vitest";
import {
  AccountCacheAuth,
  deleteAccountAndClear,
  signOutAndClear,
  type AccountCacheSteps,
} from "./account-cache";
import { guestUser, type AppUser, type LoadedAuth } from "./auth";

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

  /** An Auth whose account changes by itself, or by a sign-in link when `ask` says yes. */
  function changing() {
    let user = signedIn;
    const listeners = new Set<(user: AppUser) => void>();
    const become = (next: AppUser) => {
      user = next;
      for (const listener of listeners) listener(user);
    };
    const auth = Object.assign(loaded(signedIn), {
      currentUser: () => user,
      onChange: (listener: (user: AppUser) => void) => {
        listeners.add(listener);
        return () => {};
      },
      signInWithHandoff: async (
        _token: string,
        ask: (user: AppUser) => boolean | Promise<boolean>,
        leaving?: (user: AppUser) => Promise<void>,
      ) => {
        if (!user.isGuest) {
          if (!(await ask(user))) return "stayed" as const;
          await leaving?.(user);
        }
        become({ ...signedIn, id: "uid-2" });
        return "signed_in" as const;
      },
    });
    return { auth, become };
  }

  it("a sign-in link to another account clears the first one's data", async () => {
    const { auth } = changing();
    const { calls, made } = steps(true);
    const service = new AccountCacheAuth(async () => auth, made);
    await service.start();
    expect(await service.signInWithHandoff("t", () => false)).toBe("stayed");
    expect(calls).toEqual([]);
    expect(await service.signInWithHandoff("t", () => true)).toBe("signed_in");
    expect(calls).toEqual([
      "settled",
      "forget uid-1 false",
      "settled",
      "mark",
      "restart here",
    ]);
  });

  it("a sign-in link keeps what either account still has to send", async () => {
    // The first account's; then the second's, from an earlier time here.
    for (const answers of [[false], [true, false, false]]) {
      const { auth } = changing();
      const { calls, made } = steps(true);
      made.settled = async () => answers.shift() ?? true;
      const service = new AccountCacheAuth(async () => auth, made);
      await service.start();
      await service.signInWithHandoff("t", () => true);
      expect(calls).toEqual(["forget uid-1 false"]);
    }
  });

  it("a sign-in link clears nothing when nobody was signed in", async () => {
    const { auth, become } = changing();
    become(guestUser());
    const { calls, made } = steps(true);
    const service = new AccountCacheAuth(async () => auth, made);
    await service.start();
    await service.signInWithHandoff("t", () => true);
    expect(calls).toEqual([]);
  });

  it("an account that goes by itself takes only what the server has; a refresh changes nothing", async () => {
    const { auth, become } = changing();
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
