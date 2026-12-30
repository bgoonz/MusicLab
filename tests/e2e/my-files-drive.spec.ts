import { expect, test, type Page } from "@playwright/test";
import { FakeDrive } from "../../apps/web/src/files/sync/fake-drive";
import { FakeDropbox } from "../../apps/web/src/files/sync/fake-dropbox";

/**
 * My files with Google Drive or Dropbox (docs/plans/my-files-sync.md), against a pretend Worker, a pretend Allow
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
  readonly drive;
  connected = false;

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

  async serve(page: Page) {
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:features", "filesSync"),
    );
    await page.route("**/cloud/*", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const id = `ana-${this.service}`;
      switch (path.split("/").pop()) {
        case "connections":
          return route.fulfill({
            json: {
              available: this.available,
              googleAccount: true,
              connections: this.connected
                ? [{ service: this.service, id, ended: false }]
                : [],
            },
          });
        case "start":
          expect(route.request().postDataJSON()).toEqual({
            service: this.service,
          });
          return route.fulfill({
            json: { url: SERVICES[this.service].allow },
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
    await page.route(SERVICES[this.service].allow, (route) => {
      const back = new URL("/files/connect", test.info().project.use.baseURL);
      const link = (text: string, query: string) =>
        `<a href="${back}?state=one-time-state&${query}">${text}</a>`;
      return route.fulfill({
        contentType: "text/html",
        body: `${link("Allow", "code=one-time-code")} ${link("Cancel", "error=access_denied")}`,
      });
    });
    await page.route(SERVICES[this.service].hosts, async (route) => {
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
