import { expect, test, type Page } from "@playwright/test";

/**
 * F-5 (Bryan, 16 December 2026): signing out clears the account's data from the browser. Against the
 * Auth and Firestore emulators: a signed-in account's documents sit in Firestore's offline cache
 * (IndexedDB); after Sign out the page starts again and the cache no longer holds any of them.
 */
const run = Date.now().toString(36);

async function signIn(page: Page, email: string) {
  await page.waitForFunction(() => "__testSignIn" in window);
  await page.evaluate(
    (address) =>
      (
        window as unknown as { __testSignIn: (e: string) => Promise<void> }
      ).__testSignIn(address),
    email,
  );
}

/** The signed-in account's id, from where Firebase Auth keeps the user (IndexedDB first). */
function signedInUid(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("firebaseLocalStorageDb");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const rows = await new Promise<{ value?: { uid?: string } }[]>(
      (resolve, reject) => {
        const request = db
          .transaction("firebaseLocalStorage", "readonly")
          .objectStore("firebaseLocalStorage")
          .getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      },
    );
    db.close();
    return rows.find((row) => row.value?.uid)?.value?.uid ?? "";
  });
}

/** How many documents in Firestore's IndexedDB cache name this account (in their path or data). */
function cachedForAccount(page: Page, uid: string) {
  return page.evaluate(async (id) => {
    const names = (await indexedDB.databases())
      .map((d) => d.name ?? "")
      .filter((name) => name.startsWith("firestore/"));
    let found = 0;
    for (const name of names) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      const stores = [...db.objectStoreNames].filter((store) =>
        /remoteDocuments|mutations|documentMutations/.test(store),
      );
      for (const store of stores) {
        const all = await new Promise<unknown[]>((resolve, reject) => {
          const request = db
            .transaction(store, "readonly")
            .objectStore(store)
            .getAll();
          request.onsuccess = () => resolve(request.result as unknown[]);
          request.onerror = () => reject(request.error);
        });
        found += all.filter((row) => JSON.stringify(row).includes(id)).length;
      }
      db.close();
    }
    return found;
  }, uid);
}

test("signing out clears the account's documents from Firestore's cache in this browser", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "one engine is enough: no browser-specific code here",
  );
  await page.goto("/");
  await signIn(page, `cache-${run}@example.com`);
  await page.goto("/settings");
  const uid = await signedInUid(page);
  expect(uid).not.toBe("");
  // The account's own record (users/{uid}) is in the cache while signed in.
  await expect.poll(() => cachedForAccount(page, uid)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Sign out" }).first().click();
  // The page starts again as a guest, and the cache was cleared before anything read it.
  await expect(page.getByTestId("sign-in").first()).toBeVisible({
    timeout: 30_000,
  });
  await expect
    .poll(() =>
      page.evaluate(() =>
        localStorage.getItem("practice-lab:clear-account-cache"),
      ),
    )
    .toBeNull();
  expect(await cachedForAccount(page, uid)).toBe(0);
});
