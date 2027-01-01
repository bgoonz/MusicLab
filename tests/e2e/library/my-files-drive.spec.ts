import { expect, test, type Locator, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";
import { FakeDrive } from "../../../apps/web/src/files/sync/fakes/fake-drive";
import { FakeDropbox } from "../../../apps/web/src/files/sync/fakes/fake-dropbox";

/**
 * My files with Google Drive or Dropbox (docs/plans/product/my-files-sync.md), against a pretend Worker, a pretend Allow
 * screen and a pretend Drive or Dropbox. The browser tests have no accounts, so the page is told who is signed in.
 */
const SERVICES = {
  "google-drive": {
    name: "Google Drive",
    button: "connect-drive",
    allow: "https://accounts.google.com/allow",
    hosts: /^https:\/\/www\.googleapis\.com\//,
    fake: () => new FakeDrive(),
  },
  dropbox: {
    name: "Dropbox",
    button: "connect-dropbox",
    allow: "https://www.dropbox.com/allow",
    hosts: /^https:\/\/(api|content)\.dropboxapi\.com\//,
    fake: () => new FakeDropbox(),
  },
};
type Service = keyof typeof SERVICES;

class Cloud {
  drive: FakeDrive | FakeDropbox;
  connected = false;
  /** The connection: another Google account is another id. */
  id = "ana-drive";
  /** Another service's, which isn't the one in use. */
  beside: { service: Service; id: string } | null = null;

  constructor(
    readonly service: Service = "google-drive",
    readonly available: Service[] = [service],
  ) {
    this.drive = SERVICES[service].fake();
  }

  async open(page: Page, path: string) {
    await page.goto(path);
    await this.signIn(page);
  }

  /** What FilesSync does with a signed-in account, once it has seen that nobody is. */
  signIn(page: Page) {
    return page.evaluate(async () => {
      const at = "/src/files/sync/drive-files.ts";
      const { driveFiles } = (await import(at)) as {
        driveFiles: {
          signedIn: unknown;
          follow(account: object): Promise<void>;
        };
      };
      while (driveFiles.signedIn === "waiting")
        await new Promise((resolve) => setTimeout(resolve, 50));
      await driveFiles.follow({ id: "ana", idToken: async () => "ana" });
    });
  }

  /** A page, or every page of a browser, tabs it opens included. */
  async serve(page: Pick<Page, "addInitScript" | "route">) {
    // Nobody is signed in for the page itself, and visitors don't load the Drive code: a browser that has held
    // another account's files does.
    await page.addInitScript(() => {
      const key = "practice-lab:files-drive";
      if (!localStorage.getItem(key))
        localStorage.setItem(key, '{"someone":{"id":"someone-drive"}}');
    });
    await page.route("**/cloud/*", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const { id } = this;
      switch (path.split("/").pop()) {
        case "connections":
          return route.fulfill({
            json: {
              available: this.available,
              googleAccount: true,
              connections: this.connected
                ? [
                    ...(this.beside
                      ? [{ ...this.beside, ended: false, inUse: false }]
                      : []),
                    { service: this.service, id, ended: false, inUse: true },
                  ]
                : [],
            },
          });
        case "start":
          expect(route.request().postDataJSON()).toEqual({
            service: this.service,
          });
          return route.fulfill({
            json: {
              url: `${SERVICES[this.service].allow}?state=one-time-state`,
            },
          });
        case "finish":
          expect(route.request().postDataJSON()).toEqual({
            state: "one-time-state",
            code: "one-time-code",
          });
          this.connected = true;
          return route.fulfill({ json: {} });
        case "token":
          return this.connected
            ? route.fulfill({
                json: {
                  accessToken: "token",
                  expiresInMs: 3_600_000,
                  connection: id,
                },
              })
            : route.fulfill({ status: 404, json: {} });
        default:
          this.connected = false;
          return route.fulfill({ json: {} });
      }
    });
    await page.route(`${SERVICES[this.service].allow}*`, (route) => {
      const back = new URL("/files/connect", test.info().project.use.baseURL);
      const link = (text: string, query: string) =>
        `<a href="${back}?state=one-time-state&${query}">${text}</a>`;
      return route.fulfill({
        contentType: "text/html",
        body: `${link("Allow", "code=one-time-code")} ${link("Cancel", "error=access_denied")}`,
      });
    });
    await page.route(SERVICES[this.service].hosts, async (route) => {
      // Without a connection the pretend service throws, as a real request would.
      if (this.drive.offline) return route.abort("internetdisconnected");
      const request = route.request();
      const body = request.postDataBuffer();
      const answer = await this.drive.fetch(request.url(), {
        method: request.method(),
        headers: await request.allHeaders(),
        ...(body ? { body: new Uint8Array(body) } : {}),
      });
      return route.fulfill({
        status: answer.status,
        headers: {
          ...Object.fromEntries(answer.headers),
          "access-control-allow-origin": "*",
          "access-control-expose-headers":
            "Location, Range, Dropbox-API-Result",
        },
        body: Buffer.from(await answer.arrayBuffer()),
      });
    });
  }
}

const add = (page: Page, name: string, text: string) =>
  page.getByTestId("add-files-input").setInputFiles({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });

test("a new device opens the one in use when both are connected", async ({
  page,
}) => {
  const cloud = new Cloud("dropbox", ["google-drive", "dropbox"]);
  cloud.connected = true;
  // First in the answer, which used to decide.
  cloud.beside = { service: "google-drive", id: "ana-google" };
  await cloud.serve(page);
  await cloud.open(page, "/files");
  const bar = page.getByTestId("drive-bar");
  await expect(bar).toContainText("Dropbox › Practice Lab");
  await expect(bar).toContainText("Up to date");
  await add(page, "Set list.txt", "Blue in Green");
  await expect
    .poll(() => cloud.drive.tree())
    .toEqual(["Notes & data/Set list.txt=Blue in Green"]);
});

for (const [service, { name, button }] of Object.entries(SERVICES))
  test(`one press connects ${name}, and every device has the files with no folder to pick`, async ({
    page,
    browser,
  }) => {
    const cloud = new Cloud(service as Service);
    await cloud.serve(page);
    const addresses: string[] = [];
    page.on("request", (request) => addresses.push(request.url()));
    await cloud.open(page, "/files");
    await expect(page.getByTestId("connect-drive-card")).toBeVisible();
    await page.getByTestId(button).click();
    await page.getByRole("link", { name: "Allow" }).click();
    await expect(page).toHaveURL(/\/files\/connect$/);
    await cloud.signIn(page);
    await expect(page).toHaveURL(/\/files$/);
    await expect(page.getByText(`${name} is connected.`)).toBeVisible();
    // The code was only ever in the service's own way back.
    expect(
      addresses.filter((url) => url.includes("one-time-code")),
    ).toHaveLength(1);

    const bar = page.getByTestId("drive-bar");
    await expect(bar).toContainText("Up to date");
    await add(page, "Set list.txt", "Blue in Green");
    await expect(page.getByTestId("file-row")).toContainText("Set list.txt");
    await expect
      .poll(() => cloud.drive.tree())
      .toEqual(["Notes & data/Set list.txt=Blue in Green"]);

    // An export from Settings goes there too, instead of to Downloads.
    await page.goto("/settings");
    await cloud.signIn(page);
    await page.getByTestId("export-all").click();
    await expect(page.getByTestId("saved-toast")).toContainText(
      "Saved to My files",
    );
    await expect.poll(() => cloud.drive.tree().length).toBe(2);

    // Another browser, signed in with the same account.
    const other = await browser.newContext();
    const second = await other.newPage();
    await cloud.serve(second);
    await cloud.open(second, "/files");
    await expect(second.getByTestId("file-row")).toHaveCount(2);
    const row = second.getByTestId("file-row").filter({ hasText: "Set list" });
    await row.getByRole("button", { expanded: false }).click();
    await row.getByTestId("file-delete").click();
    await expect(second.getByRole("dialog")).toContainText(
      `from ${name}, where you can still get it back`,
    );
    await second.getByTestId("confirm-ok").click();
    await expect.poll(() => cloud.drive.tree().length).toBe(1);
    await other.close();
  });

test("a file going up says how far it is, and nothing on the page moves", async ({
  page,
}) => {
  const cloud = new Cloud();
  cloud.connected = true;
  await cloud.serve(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("https://www.googleapis.com/upload/**", async (route) => {
    await held;
    await route.fallback();
  });
  // A request held by page.route never says how far it is, though a real one does while it waits for its answer:
  // said here in its place.
  await page.addInitScript(() => {
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (
      body?: XMLHttpRequestBodyInit | null,
    ) {
      send.call(this, body);
      this.upload.dispatchEvent(
        new ProgressEvent("progress", {
          lengthComputable: true,
          loaded: 1,
          total: 2,
        }),
      );
    };
  });
  await cloud.open(page, "/files?try-new");
  const bar = page.getByTestId("drive-bar");
  await expect(bar).toContainText("Up to date");
  await add(page, "Set list.txt", "Blue in Green");
  const row = page.getByTestId("file-row");
  // Half of it has left, and Google hasn't answered yet.
  await expect(bar).toContainText("Uploading 1 file, 50%");
  await expect(row).toContainText("Uploading, 50%");
  const during = [await bar.boundingBox(), await row.boundingBox()];
  release();
  await expect(bar).toContainText("Up to date");
  await expect(row).not.toContainText("Uploading");
  expect([await bar.boundingBox(), await row.boundingBox()]).toEqual(during);
  expect(cloud.drive.tree()).toHaveLength(1);
});

/** Where something is once it has stopped moving: the page takes a tool's new height a moment after the tool grew. */
async function steadyBox(of: Locator) {
  let last = await of.boundingBox();
  let since = Date.now();
  await expect
    .poll(
      async () => {
        const now = await of.boundingBox();
        if (JSON.stringify(now) !== JSON.stringify(last)) {
          last = now;
          since = Date.now();
        }
        return Date.now() - since;
      },
      { intervals: [50] },
    )
    .toBeGreaterThan(500);
  return last;
}

/** Groove Pads, with its Save MIDI in reach. */
async function openPads(page: Page, cloud: Cloud) {
  // The offer is only made where the new things are tried, for now (files/flags.ts).
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:files-try-new", "1"),
  );
  await cloud.open(page, "/practice/online-drum-machine");
  const frame = toolFrame(page);
  const advanced = frame.locator("details#advanced");
  await expect(async () => {
    if ((await advanced.getAttribute("open")) === null)
      await advanced.locator("summary").press("Enter");
    await expect(advanced).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
  return {
    frame,
    /** Saves, and gives the name of the download. */
    async save() {
      const download = page.waitForEvent("download");
      await frame.locator("#save-midi").press("Enter");
      return (await download).suggestedFilename();
    },
  };
}

test("a save in a tool is downloaded, and connecting Drive from its note leaves the tool as it is", async ({
  page,
}) => {
  const cloud = new Cloud();
  await cloud.serve(page.context());
  const { frame, save } = await openPads(page, cloud);
  const tool = page.locator("iframe").first();
  const before = await steadyBox(tool);
  const name = await save();
  const note = page.getByTestId("saved-toast");
  await expect(note).toContainText(`Downloaded ${name}`);
  expect(await tool.boundingBox()).toEqual(before);

  const opened = page.waitForEvent("popup");
  await note.getByTestId("connect-drive").click();
  const google = await opened;
  await expect(google.getByRole("link", { name: "Allow" })).toBeVisible();
  // Google's page has no hold on the tool's.
  expect(await google.evaluate(() => window.opener === null)).toBe(true);
  await google.getByRole("link", { name: "Allow" }).click();
  await expect(google).toHaveURL(/\/files\/connect$/);
  const closed = google.waitForEvent("close");
  // It closes as soon as it is connected, maybe before the answer to this.
  await cloud.signIn(google).catch(() => {});
  await closed;

  // The file goes along, and the tool was never left.
  await expect
    .poll(() => cloud.drive.tree().map((line) => line.split("=")[0]))
    .toEqual([`Sheet music & MIDI/Groove Pads/${name}`]);
  await expect(page).toHaveURL(/\/practice\/online-drum-machine$/);
  await expect(frame.locator("details#advanced")).toHaveAttribute("open", "");
});

test("the offer after a save has a button for each service, fits a phone, and the file goes to the one pressed", async ({
  page,
}) => {
  const cloud = new Cloud("dropbox", ["google-drive", "dropbox"]);
  await cloud.serve(page.context());
  const { save } = await openPads(page, cloud);
  const name = await save();
  await page.setViewportSize({ width: 375, height: 667 });
  const note = page.getByTestId("saved-toast");
  await expect(note.getByTestId("connect-drive")).toBeInViewport({ ratio: 1 });
  const dropbox = note.getByTestId("connect-dropbox");
  await expect(dropbox).toBeInViewport({ ratio: 1 });
  const opened = page.waitForEvent("popup");
  await dropbox.click();
  const tab = await opened;
  await tab.getByRole("link", { name: "Allow" }).click();
  await expect(tab.getByRole("heading", { level: 1 })).toHaveText("Dropbox");
  const closed = tab.waitForEvent("close");
  await cloud.signIn(tab).catch(() => {});
  await closed;
  await expect
    .poll(() => cloud.drive.tree().map((line) => line.split("=")[0]))
    .toEqual([`Sheet music & MIDI/Groove Pads/${name}`]);
});

test("where the browser blocks the new tab, the tool stays and the offer can be pressed again", async ({
  page,
}) => {
  const cloud = new Cloud();
  await cloud.serve(page.context());
  const { frame, save } = await openPads(page, cloud);
  await save();
  await page.evaluate(() => {
    const open = window.open;
    window.open = () => {
      window.open = open;
      return null;
    };
  });
  const connect = page.getByTestId("saved-toast").getByTestId("connect-drive");
  await connect.click();
  await expect(
    page.getByText("Your browser blocked the new tab"),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/practice\/online-drum-machine$/);
  await expect(frame.locator("details#advanced")).toHaveAttribute("open", "");
  const opened = page.waitForEvent("popup");
  await connect.click();
  await expect(
    (await opened).getByRole("link", { name: "Allow" }),
  ).toBeVisible();
});

test("Not now is remembered, and a save without a connection offers nothing", async ({
  page,
}) => {
  const cloud = new Cloud();
  await cloud.serve(page.context());
  const pads = await openPads(page, cloud);
  const note = page.getByTestId("saved-toast");
  await page.context().setOffline(true);
  expect(await pads.save()).toMatch(/\.mid$/);
  await expect(note).toHaveCount(0);
  await page.context().setOffline(false);

  await pads.save();
  await note.getByTestId("offer-not-now").click();
  await expect(note).toHaveCount(0);
  const again = await openPads(page, cloud);
  expect(await again.save()).toMatch(/\.mid$/);
  await expect(page.getByTestId("offer-not-now")).toHaveCount(0);
});

test("after disconnecting, the files stay open with a download each", async ({
  page,
}) => {
  const cloud = new Cloud();
  cloud.connected = true;
  await cloud.serve(page);
  await cloud.open(page, "/files");
  await expect(page.getByTestId("drive-bar")).toContainText("Up to date");
  await add(page, "Set list.txt", "Blue in Green");
  await expect.poll(() => cloud.drive.tree().length).toBe(1);
  await page.getByTestId("disconnect-drive").click();
  await expect(page.getByTestId("drive-off")).toContainText(
    "only in this browser",
  );
  await expect(page.getByTestId("file-row")).toContainText("Set list.txt");
  expect(cloud.drive.tree()).toHaveLength(1);
});

test("Cancel at Google changes nothing", async ({ page }) => {
  const cloud = new Cloud();
  await cloud.serve(page);
  await cloud.open(page, "/files");
  await page.getByTestId("connect-drive").click();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/files$/);
  await expect(page.getByText("Google Drive wasn't connected.")).toBeVisible();
  expect(cloud.connected).toBe(false);
});

test("with both on offer you choose, and the other goes once one is connected", async ({
  page,
}) => {
  const cloud = new Cloud("dropbox", ["google-drive", "dropbox"]);
  await cloud.serve(page);
  await cloud.open(page, "/files");
  const card = page.getByTestId("connect-drive-card");
  await expect(card).toContainText("Google Drive or Dropbox");
  await expect(card.getByTestId("connect-drive")).toBeVisible();
  await card.getByTestId("connect-dropbox").click();
  await page.getByRole("link", { name: "Allow" }).click();
  await cloud.signIn(page);
  await expect(page).toHaveURL(/\/files$/);
  await expect(page.getByTestId("drive-bar")).toContainText("Dropbox ›");
  await expect(page.getByTestId("connect-drive")).toHaveCount(0);
  await expect(page.getByTestId("connect-dropbox")).toHaveCount(0);
});

test("the page the app's sign-in window comes back to passes the answer on, and keeps none of it", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  await page.goto("/files/connect?state=ios.one-time-state&code=one-time-code");
  await expect(page).toHaveURL(/\/files\/connect$/);
  await expect(
    page.getByRole("link", { name: "Open the app" }),
  ).toHaveAttribute(
    "href",
    "com.practicelabmusic.app://files/connect?state=ios.one-time-state&code=one-time-code",
  );
  // Nothing here uses it up: only the app, signed in, can.
  expect(asked.filter((url) => url.includes("/cloud/"))).toEqual([]);
});

test("signing out names the files that stay, and removes them only when asked", async ({
  page,
}) => {
  const cloud = new Cloud();
  cloud.connected = true;
  await cloud.serve(page);
  await cloud.open(page, "/files");
  await expect(page.getByTestId("drive-bar")).toContainText("Up to date");
  await add(page, "Set list.txt", "Blue in Green");
  await expect.poll(() => cloud.drive.tree().length).toBe(1);
  cloud.drive.offline = true;
  await add(page, "Not sent.txt", "So What");
  await expect(page.getByTestId("file-row")).toHaveCount(2);
  const signOut = () =>
    page.evaluate(async () => {
      const at = "/src/files/sync/drive-files.ts";
      const { driveFiles } = (await import(at)) as {
        driveFiles: {
          send(): Promise<void>;
          follow(account: null): Promise<void>;
        };
      };
      await driveFiles.send();
      await driveFiles.follow(null);
    });
  await signOut();
  // The page starts again, as after a real sign-out.
  await page.reload();
  const note = page.getByTestId("saved-toast");
  await expect(note).toContainText("2 files stay in this browser");
  await expect(note).toContainText("can't be undone");
  await note.getByTestId("keep-left").click();
  await expect(note).toBeHidden();
  cloud.drive.offline = false;
  await cloud.signIn(page);
  await expect(page.getByTestId("file-row")).toHaveCount(2);

  await expect.poll(() => cloud.drive.tree().length).toBe(2);
  cloud.drive.offline = true;
  await signOut();
  await page.reload();
  await note.getByTestId("remove-left").click();
  await expect(
    page.getByText("2 files were removed from this browser."),
  ).toBeVisible();
  // Drive keeps its own, and gives them back.
  cloud.drive.offline = false;
  expect(cloud.drive.tree()).toHaveLength(2);
  await cloud.signIn(page);
  await expect(page.getByTestId("file-row")).toHaveCount(2);
  expect(cloud.drive.tree()).toHaveLength(2);
});

test("a second Google account gets the files of the first only after a yes", async ({
  page,
}) => {
  const cloud = new Cloud();
  cloud.connected = true;
  await cloud.serve(page);
  await cloud.open(page, "/files");
  await expect(page.getByTestId("drive-bar")).toContainText("Up to date");
  await add(page, "Set list.txt", "Blue in Green");
  await expect.poll(() => cloud.drive.tree().length).toBe(1);
  await page.getByTestId("disconnect-drive").click();
  await expect(page.getByTestId("drive-off")).toBeVisible();

  cloud.id = "other-drive";
  cloud.drive = new FakeDrive();
  await page.getByTestId("connect-drive").click();
  await page.getByRole("link", { name: "Allow" }).click();
  await expect(page).toHaveURL(/\/files\/connect$/);
  await cloud.signIn(page);
  await expect(page).toHaveURL(/\/files$/);
  const question = page.getByTestId("earlier-files");
  await expect(question).toContainText("1 file in this browser");
  await expect(page.getByTestId("drive-bar")).toContainText("Up to date");
  await expect(page.getByTestId("file-row")).toHaveCount(0);
  expect(cloud.drive.tree()).toEqual([]);

  await question.getByTestId("add-earlier-files").click();
  await expect(question).toBeHidden();
  await expect(page.getByTestId("file-row")).toContainText("Set list.txt");
  await expect
    .poll(() => cloud.drive.tree())
    .toEqual(["Notes & data/Set list.txt=Blue in Green"]);
});

test("a folder can be picked while Google Drive is connected, and a file in both stays one", async ({
  page,
}) => {
  const cloud = new Cloud();
  cloud.connected = true;
  await cloud.serve(page);
  // Chrome's folder picker can't be answered here: it hands back a folder in the browser's private storage.
  await page.addInitScript(() => {
    (
      window as unknown as { showDirectoryPicker: () => Promise<unknown> }
    ).showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle("Documents", {
        create: true,
      });
  });
  await cloud.open(page, "/files");
  // The folder from before: the same set list, kept in a folder of its own.
  await page.evaluate(async () => {
    let dir = await navigator.storage.getDirectory();
    for (const name of ["Documents", "Practice Lab", "Notes & data", "Gigs"])
      dir = await dir.getDirectoryHandle(name, { create: true });
    const file = await dir.getFileHandle("Set list.txt", { create: true });
    const writable = await file.createWritable();
    await writable.write("Blue in Green");
    await writable.close();
  });
  const bar = page.getByTestId("drive-bar");
  await expect(bar).toContainText("Up to date");
  await add(page, "Set list.txt", "Blue in Green");
  await expect
    .poll(() => cloud.drive.tree())
    .toEqual(["Notes & data/Set list.txt=Blue in Green"]);
  await expect(bar).toContainText("Up to date");

  await bar.getByTestId("choose-folder").click();
  await expect(page.getByTestId("folder-bar")).toContainText(
    "Documents › Practice Lab",
  );
  await expect(page.getByTestId("sync-folder")).toContainText("1 file");
  await page.getByTestId("sync-folder-yes").click();
  await expect(bar).toContainText("Up to date");
  await expect
    .poll(() => cloud.drive.tree())
    .toEqual(["Notes & data/Gigs/Set list.txt=Blue in Green"]);
  await expect(page.getByTestId("file-row")).toHaveCount(1);

  // After disconnecting and giving the folder up, it can be picked again.
  await page.getByTestId("disconnect-drive").click();
  await expect(page.getByTestId("drive-off")).toBeVisible();
  await page.getByTestId("forget-folder").click();
  await page.getByTestId("choose-folder").click();
  await expect(page.getByTestId("file-row")).toHaveCount(1);
  expect(cloud.drive.tree()).toHaveLength(1);
});

test("until Drive's first list is there, the place of the files says that they are being opened", async ({
  page,
}) => {
  const cloud = new Cloud();
  cloud.connected = true;
  await cloud.serve(page);
  // Another device's file, and answers that wait.
  let hold: ((url: string) => boolean) | null = (url) =>
    url.includes("/drive/v3/files?");
  let release = () => {};
  let held = new Promise<void>((resolve) => (release = resolve));
  await page.route("https://www.googleapis.com/drive/v3/**", async (route) => {
    if (hold?.(route.request().url())) await held;
    await route.fallback();
  });
  await cloud.open(page, "/files");
  const opening = page.getByTestId("files-opening");
  const bar = page.getByTestId("drive-bar");
  await expect(opening).toContainText("Opening your files…");
  await expect(bar).toContainText("Syncing…");
  await expect(page.getByText("Nothing saved yet")).toHaveCount(0);

  // An empty Drive: it ends, and nothing on the page moves.
  const add_ = page.getByTestId("add-files");
  const before = [
    await add_.boundingBox(),
    await page.evaluate(() => document.documentElement.scrollHeight),
  ];
  hold = null;
  release();
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
  await expect(opening).toHaveCount(0);
  expect([
    await add_.boundingBox(),
    await page.evaluate(() => document.documentElement.scrollHeight),
  ]).toEqual(before);
  await add(page, "Set list.txt", "Blue in Green");
  await expect.poll(() => cloud.drive.tree().length).toBe(1);

  // Another browser: the list shows as soon as it is there, while the file is still on its way.
  held = new Promise<void>((resolve) => (release = resolve));
  hold = (url) => url.includes("alt=media");
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry("my-files", { recursive: true });
    for (const { name } of await indexedDB.databases())
      indexedDB.deleteDatabase(name!);
  });
  await cloud.open(page, "/files");
  await expect(page.getByTestId("file-row")).toContainText("Set list.txt");
  await expect(bar).toContainText("Syncing…");
  release();
  await expect(bar).toContainText("Up to date");

  // No connection: files already here stay, and nothing waits.
  cloud.drive.offline = true;
  await cloud.open(page, "/files");
  await expect(page.getByTestId("file-row")).toContainText("Set list.txt");
  await expect(bar).toContainText("Offline");
  await expect(opening).toHaveCount(0);
});

test("files that wait to go up, where the browser may clear them, say to keep the page open", async ({
  page,
}) => {
  const cloud = new Cloud();
  cloud.connected = true;
  await cloud.serve(page);
  await page.addInitScript(() => {
    // On the prototype: WebKit doesn't keep what is set on navigator.storage itself.
    StorageManager.prototype.persisted = async () => false;
  });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("https://www.googleapis.com/upload/**", async (route) => {
    await held;
    await route.fallback();
  });
  await cloud.open(page, "/files");
  await expect(page.getByTestId("drive-bar")).toContainText("Up to date");
  await add(page, "Set list.txt", "Blue in Green");
  const line = page.getByTestId("keep-page-open");
  await expect(line).toBeVisible({ timeout: 20_000 });
  release();
  await expect(page.getByTestId("drive-bar")).toContainText("Up to date");
  await expect(line).toHaveCount(0);
});

test("a window that refuses to keep files says why Google Drive isn't offered", async ({
  page,
}) => {
  const cloud = new Cloud();
  await cloud.serve(page);
  await page.addInitScript(() => {
    // On the prototype: WebKit doesn't keep what is set on navigator.storage itself.
    StorageManager.prototype.getDirectory = async () => {
      throw new DOMException("Unknown transient reason", "UnknownError");
    };
  });
  await cloud.open(page, "/files");
  await expect(page.getByTestId("storage-refused")).toContainText(
    "private window",
  );
  await expect(page.getByTestId("connect-drive")).toHaveCount(0);
});

/** The browser tests have no accounts: with this the page could sign somebody in, though trying fails. */
const withAccounts = (page: Page) =>
  page.route(/\/src\/services\/sign-in\/auth\.ts/, async (route) => {
    const answer = await route.fetch();
    const code = await answer.text();
    expect(code).toContain("canSignIn = false");
    await route.fulfill({
      response: answer,
      body: code.replace("canSignIn = false", "canSignIn = true"),
    });
  });

/**
 * A phone, whose browser has no folder picker. Its menu has My files for everyone, and the page says what works there
 * (Bryan, 30 December 2026).
 */
test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  async function phone(page: Page, { accounts = false } = {}) {
    await page.addInitScript(() => {
      delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
    });
    if (accounts) await withAccounts(page);
  }
  const openFromMenu = async (page: Page) => {
    await page.getByTestId("menu-button").tap();
    await page.getByTestId("nav-my-files").tap();
    await expect(page).toHaveURL(/\/files$/);
  };
  const fits = async (page: Page) =>
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);

  test("a visitor finds My files in the menu, there from the start, and can sign in for Google Drive or Dropbox", async ({
    page,
  }) => {
    await phone(page, { accounts: true });
    // Every list of entries the menu ever has: My files must not come later and move the others.
    await page.addInitScript(() => {
      const seen = new Set<string>();
      Object.assign(window, { menusSeen: seen });
      new MutationObserver(() => {
        const links = document.querySelectorAll("#main-menu nav > a");
        if (links.length)
          seen.add([...links].map((link) => link.textContent).join(", "));
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto("/");
    await openFromMenu(page);
    const card = page.getByTestId("sign-in-for-cloud");
    await expect(card).toContainText("Google Drive or Dropbox");
    await expect(card).toContainText("each file you save is a download");
    await expect(page.getByTestId("choose-folder")).toHaveCount(0);
    await fits(page);
    expect(
      await page.evaluate(() => [
        ...(window as unknown as { menusSeen: Set<string> }).menusSeen,
      ]),
    ).toEqual(["Library, Community, Templates, My files"]);
    // The pretend sign-in fails, and the card says so.
    await page.getByTestId("files-sign-in").tap();
    await expect(card.getByRole("alert")).toBeVisible();
  });

  test("signed in, the menu leads to Connect, with both services", async ({
    page,
  }) => {
    const cloud = new Cloud("dropbox", ["google-drive", "dropbox"]);
    await cloud.serve(page);
    await phone(page, { accounts: true });
    await cloud.open(page, "/");
    await openFromMenu(page);
    await expect(page.getByTestId("connect-drive-card")).toBeVisible();
    await expect(page.getByTestId("connect-drive")).toBeVisible();
    await expect(page.getByTestId("connect-dropbox")).toBeVisible();
    await expect(page.getByTestId("files-sign-in")).toHaveCount(0);
    await fits(page);
  });

  test("a browser too old for Google Drive says which version it takes, and offers no sign-in", async ({
    page,
  }) => {
    await phone(page, { accounts: true });
    await page.addInitScript(() => {
      delete (FileSystemFileHandle.prototype as { createWritable?: unknown })
        .createWritable;
    });
    await page.goto("/");
    await openFromMenu(page);
    await expect(page.getByTestId("browser-too-old")).toContainText("iOS 26");
    await expect(page.getByTestId("files-sign-in")).toHaveCount(0);
    await expect(page.getByTestId("storage-refused")).toHaveCount(0);
    await fits(page);
  });

  test("a visitor's private window says why Google Drive isn't offered", async ({
    page,
  }) => {
    await phone(page, { accounts: true });
    await page.addInitScript(() => {
      StorageManager.prototype.getDirectory = async () => {
        throw new DOMException("Unknown transient reason", "UnknownError");
      };
    });
    await page.goto("/files");
    await expect(page.getByTestId("storage-refused")).toContainText(
      "private window",
    );
    await expect(page.getByTestId("files-sign-in")).toHaveCount(0);
    await expect(page.getByTestId("browser-too-old")).toHaveCount(0);
  });

  test("Settings leads to My files too, without promising a folder", async ({
    page,
  }) => {
    await phone(page);
    await page.goto("/settings");
    const row = page.getByTestId("settings-my-files");
    await expect(row.locator("..")).toContainText(
      "Connect your own cloud storage, such as Google Drive",
    );
    await row.tap();
    await expect(page.getByTestId("files-unavailable")).toBeVisible();
  });
});

test("only where files can be dropped does the page say so", async ({
  browser,
}) => {
  for (const [size, isMobile, shown] of [
    [{ width: 390, height: 844 }, true, false],
    [{ width: 844, height: 390 }, true, false],
    [{ width: 820, height: 1180 }, true, true],
    [{ width: 1280, height: 800 }, false, true],
  ] as const) {
    const context = await browser.newContext({
      viewport: size,
      isMobile,
      hasTouch: isMobile,
    });
    const page = await context.newPage();
    const cloud = new Cloud();
    cloud.connected = true;
    await cloud.serve(page);
    await cloud.open(page, "/files");
    await expect(page.getByTestId("add-files")).toBeVisible();
    await expect(page.getByText("or drop files here")).toBeVisible({
      visible: shown,
    });
    await context.close();
  }
});

test("a visitor whose browser can keep a folder is offered both", async ({
  page,
}) => {
  await withAccounts(page);
  await page.goto("/files");
  await expect(page.getByTestId("files-sign-in")).toBeVisible();
  await expect(page.getByTestId("choose-folder")).toHaveText(
    "Use a folder on this device",
  );
});
