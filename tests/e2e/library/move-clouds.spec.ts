import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { FakeDrive } from "../../../apps/web/src/files/sync/fakes/fake-drive";
import { FakeDropbox } from "../../../apps/web/src/files/sync/fakes/fake-dropbox";

/**
 * Moving My files from Google Drive to Dropbox and back (docs/plans/product/move-between-clouds.md), against a pretend Worker, a
 * pretend Allow screen, and a pretend Drive and Dropbox. It is switched off for everyone; the pretend Worker says it's on.
 */
type Service = "google-drive" | "dropbox";
const NAMES = { "google-drive": "Google Drive", dropbox: "Dropbox" };
const HOSTS = {
  "google-drive": /^https:\/\/www\.googleapis\.com\//,
  dropbox: /^https:\/\/(api|content)\.dropboxapi\.com\//,
};
const ALLOW = {
  "google-drive": "https://accounts.google.com/allow",
  dropbox: "https://www.dropbox.com/allow",
};
const other = (service: Service): Service =>
  service === "dropbox" ? "google-drive" : "dropbox";

class Clouds {
  readonly fakes = {
    "google-drive": new FakeDrive(),
    dropbox: new FakeDropbox(),
  };
  readonly connected = new Set<Service>();
  chosen: Service | null = null;
  chosenAt = 0;
  canMove = true;
  /** `/cloud/use` works, but its answer never comes. */
  losesAnswer = false;
  /** What the services were asked, as "POST https://…". */
  readonly asked: string[] = [];
  /** Uploads to this one wait until it is called. */
  hold: Promise<void> | null = null;
  #started: Service = "dropbox";

  constructor(readonly first: Service) {
    this.connected.add(first);
  }
  get used(): Service {
    return this.chosen ?? this.first;
  }

  /** The musician writes over a file in the service itself. */
  edit(service: Service, name: string, text: string) {
    const fake = this.fakes[service];
    if (fake instanceof FakeDrive) {
      const node = [...fake.nodes.values()].find((each) => each.name === name)!;
      fake.editThere(node.id, text);
    } else fake.editThere(`/Notes & data/${name}`, text);
  }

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
  async open(page: Page, path = "/files") {
    await page.goto(path);
    await this.signIn(page);
  }

  async serve(to: Page | BrowserContext) {
    await to.addInitScript(() => {
      const key = "practice-lab:files-drive";
      if (!localStorage.getItem(key))
        localStorage.setItem(key, '{"someone":{"id":"someone-drive"}}');
    });
    await to.route("**/cloud/*", async (route) => {
      const { service } = (route.request().postDataJSON() ?? {}) as {
        service?: Service;
      };
      switch (new URL(route.request().url()).pathname.split("/").pop()) {
        case "connections":
          return route.fulfill({
            json: {
              available: ["google-drive", "dropbox"],
              googleAccount: true,
              canMove: this.canMove,
              connections: [...this.connected].map((each) => ({
                service: each,
                id: `ana-${each}`,
                ended: false,
                inUse: each === this.used,
                chosenAt: each === this.chosen ? this.chosenAt : null,
              })),
            },
          });
        case "start":
          this.#started = service!;
          return route.fulfill({
            json: { url: `${ALLOW[service!]}?state=one-time-state` },
          });
        case "finish":
          this.connected.add(this.#started);
          return route.fulfill({ json: {} });
        case "use":
          this.chosen = service!;
          this.chosenAt = Date.now();
          return this.losesAnswer ? route.abort() : route.fulfill({ json: {} });
        case "token":
          return this.connected.has(service!)
            ? route.fulfill({
                json: {
                  accessToken: "token",
                  expiresInMs: 3_600_000,
                  connection: `ana-${service}`,
                },
              })
            : route.fulfill({ status: 404, json: {} });
        case "disconnect":
          this.connected.delete(service!);
          return route.fulfill({ json: { cancelled: true } });
        default:
          return route.fulfill({ status: 404, json: {} });
      }
    });
    for (const service of ["google-drive", "dropbox"] as const) {
      await to.route(`${ALLOW[service]}*`, (route) => {
        const back = new URL("/files/connect", test.info().project.use.baseURL);
        return route.fulfill({
          contentType: "text/html",
          body: `<a href="${back}?state=one-time-state&code=one-time-code">Allow</a>`,
        });
      });
      await to.route(HOSTS[service], async (route) => {
        const request = route.request();
        const body = request.postDataBuffer();
        this.asked.push(`${request.method()} ${request.url()}`);
        if (/upload/.test(request.url()) && service !== this.used)
          await this.hold;
        const answer = await this.fakes[service].fetch(request.url(), {
          method: request.method(),
          headers: await request.allHeaders(),
          ...(body ? { body: new Uint8Array(body) } : {}),
        });
        await route
          .fulfill({
            status: answer.status,
            headers: {
              ...Object.fromEntries(answer.headers),
              "access-control-allow-origin": "*",
              "access-control-expose-headers":
                "Location, Range, Dropbox-API-Result",
            },
            body: Buffer.from(await answer.arrayBuffer()),
          })
          // The page went meanwhile.
          .catch(() => {});
      });
    }
  }
}

const add = async (page: Page, name: string, text = name) => {
  await page.getByTestId("add-files-input").setInputFiles({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
  await expect(
    page.getByTestId("file-row").filter({ hasText: name }),
  ).toBeVisible();
};
const bar = (page: Page) => page.getByTestId("drive-bar");
const note = (page: Page) => page.getByTestId("move-progress");
const tree = (clouds: Clouds, service: Service) => clouds.fakes[service].tree();

/** My files with three files in the first service. */
async function begin(page: Page, clouds: Clouds) {
  await clouds.serve(page);
  await clouds.open(page);
  await expect(bar(page)).toContainText("Up to date");
  for (const name of ["One.txt", "Two.txt", "Three.txt"]) await add(page, name);
  await expect.poll(() => tree(clouds, clouds.first).length).toBe(3);
  await expect(bar(page)).toContainText("Up to date");
}

for (const first of ["google-drive", "dropbox"] as const) {
  const second = other(first);
  const [from, to] = [NAMES[first], NAMES[second]];

  test(`everything goes from ${from} to ${to}, is checked, and ${to} is used from then on`, async ({
    page,
    browser,
  }) => {
    const clouds = new Clouds(first);
    await begin(page, clouds);
    await page.getByRole("button", { name: `Move to ${to}` }).click();
    const dialog = page.getByRole("dialog", { name: `Move My files to ${to}` });
    await expect(dialog).toContainText(
      `3 files, 23 bytes, are copied from ${from} to your ${to}`,
    );
    await expect(
      dialog.getByText("Files you put in Google Drive's"),
    ).toHaveCount(first === "google-drive" ? 1 : 0);

    // It isn't connected yet: over to the Allow screen, and back to the same dialog.
    await dialog.getByRole("button", { name: `Connect ${to}` }).click();
    await page.getByRole("link", { name: "Allow" }).click();
    await expect(page).toHaveURL(/\/files\/connect$/);
    await clouds.signIn(page);
    await expect(page).toHaveURL(/\/files$/);
    await expect(bar(page)).toContainText(from);
    await dialog.getByRole("button", { name: "Start copying" }).click();

    const copied = page.getByTestId("move-copied");
    await expect(copied).toContainText(
      `All 3 files are in ${to}, and every copy was checked.`,
    );
    expect(tree(clouds, second)).toEqual(tree(clouds, first));
    // Nothing changed yet.
    expect(clouds.used).toBe(first);
    await copied.getByRole("button", { name: `Use ${to}` }).click();
    await expect(bar(page)).toContainText(`${to} › Practice Lab`);
    await expect(bar(page)).toContainText("Up to date");
    await expect(page.getByTestId("file-row")).toHaveCount(3);
    await add(page, "Four.txt");
    await expect.poll(() => tree(clouds, second).length).toBe(4);
    expect(tree(clouds, first)).toHaveLength(3);

    // A new device opens the one that was chosen.
    const elsewhere = await browser.newContext();
    const device = await elsewhere.newPage();
    await clouds.serve(device);
    await clouds.open(device);
    await expect(bar(device)).toContainText(`${to} › Practice Lab`);
    await expect(device.getByTestId("file-row")).toHaveCount(4);
    await elsewhere.close();

    // The originals go only after a press and a question of their own; this one was edited since.
    const originals = page.getByTestId("move-originals");
    await expect(originals).toContainText(
      `The 3 originals are still in ${from}.`,
    );
    await clouds.edit(first, "Two.txt", "Two, edited");
    const question = page.getByRole("dialog", {
      name: `Remove 3 files from ${from}?`,
    });
    const remove = page.getByRole("button", {
      name: `Remove them from ${from}`,
    });
    await remove.click();
    await expect(question).toContainText(
      `Each one is first checked in ${to} again.`,
    );
    await question.getByRole("button", { name: "Cancel" }).click();
    expect(tree(clouds, first)).toHaveLength(3);
    await remove.click();
    await question
      .getByRole("button", { name: `Move to ${from}'s trash` })
      .click();
    await expect(page.getByTestId("move-removed")).toContainText(
      `2 files went to ${from}'s trash. 1 stayed because it changed.`,
    );
    expect(tree(clouds, first)).toEqual(["Notes & data/Two.txt=Two, edited"]);
    expect(tree(clouds, second)).toHaveLength(4);
    expect(
      clouds.asked.filter((ask) => /^DELETE|permanently|emptyTrash/i.test(ask)),
    ).toEqual([]);

    await page.getByRole("button", { name: `Disconnect ${from}` }).click();
    await expect(page.getByTestId("other-connected")).toHaveCount(0);
    expect([...clouds.connected]).toEqual([second]);
    await expect(bar(page)).toContainText(`${to} › Practice Lab`);
  });

  test(`the page closes half way from ${from} to ${to}, and Continue does the rest`, async ({
    page,
  }) => {
    const clouds = new Clouds(first);
    clouds.connected.add(second);
    await begin(page, clouds);
    let release = () => {};
    // The first copy gets there, and the second one hangs.
    await page.getByTestId("move-files").click();
    await page.getByTestId("move-start").click();
    clouds.hold = null;
    await expect.poll(() => tree(clouds, second).length).toBeGreaterThan(0);
    clouds.hold = new Promise((resolve) => (release = resolve));
    await page.close({ runBeforeUnload: false });
    release();
    clouds.hold = null;

    const again = await page.context().newPage();
    await clouds.serve(again);
    await clouds.open(again);
    const stopped = again.getByText(/stopped at \d of 3 files/);
    const copied = again.getByTestId("move-copied");
    await expect(stopped.or(copied).first()).toBeVisible();
    if (await stopped.isVisible())
      await again.getByRole("button", { name: "Continue" }).click();
    await expect(copied).toContainText("All 3 files");
    // Nothing twice.
    expect(tree(clouds, second)).toEqual(tree(clouds, first));
    await again.close();
  });
}

test("Pause, Continue and Stop work by keyboard, and leave what is copied", async ({
  page,
}) => {
  const clouds = new Clouds("google-drive");
  clouds.connected.add("dropbox");
  await begin(page, clouds);
  let release = () => {};
  clouds.hold = new Promise((resolve) => (release = resolve));
  await page.getByTestId("move-files").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("move-cancel")).toBeFocused();
  // Escape closes it, and the keyboard is back where it was.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("move-dialog")).toHaveCount(0);
  await expect(page.getByTestId("move-files")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("move-start")).toBeEnabled();
  await page.getByTestId("move-start").press("Enter");

  await expect(note(page)).toContainText("Copying to Dropbox");
  await expect(note(page)).toContainText("0 of 3 files");
  await expect(note(page)).toContainText("Keep this page open.");
  const progress = page.getByRole("progressbar", {
    name: "Copying to Dropbox",
  });
  await expect(progress).toHaveAttribute("aria-valuetext", /0 of 3 files/);
  // Its button went with the bar's: the keyboard is in the notes, one Tab from Pause.
  await expect(page.getByTestId("move-notes")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("move-pause")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(note(page)).toContainText(
    "Copying to Dropbox stopped at 0 of 3 files. What is copied stays there.",
  );
  release();
  clouds.hold = null;
  await page.getByTestId("move-continue").press("Enter");
  await expect(page.getByTestId("move-copied")).toBeVisible();
  expect(tree(clouds, "dropbox")).toHaveLength(3);
  await page.getByRole("button", { name: "Keep Google Drive" }).click();
  await expect(page.getByTestId("move-copied")).toHaveCount(0);
  await expect(
    page.getByText("My files stays with Google Drive."),
  ).toBeVisible();
  await expect(bar(page)).toContainText("Google Drive › Practice Lab");
  expect(tree(clouds, "dropbox")).toHaveLength(3);
  expect(clouds.chosen).toBeNull();
});

test("a full Dropbox stops it, Google Drive stays in use, and it goes on once there is room", async ({
  page,
}) => {
  const clouds = new Clouds("google-drive");
  clouds.connected.add("dropbox");
  await begin(page, clouds);
  clouds.fakes.dropbox.capacity = 15;
  await page.getByTestId("move-files").click();
  await page.getByTestId("move-start").click();
  await expect(note(page)).toContainText(
    /Dropbox is full\. [12] of 3 files are there\. The other .+ still in Google Drive\./,
  );
  await expect(bar(page)).toContainText("Google Drive › Practice Lab");
  await add(page, "Four.txt");
  await expect.poll(() => tree(clouds, "google-drive").length).toBe(4);
  clouds.fakes.dropbox.capacity = Infinity;
  await note(page).getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("move-copied")).toContainText("All 4 files");
});

test("a lost answer to Use Google Drive changes nothing twice, and a late file is offered", async ({
  page,
}) => {
  const clouds = new Clouds("dropbox");
  clouds.connected.add("google-drive");
  await begin(page, clouds);
  await page.getByTestId("move-files").click();
  await page.getByTestId("move-start").click();
  clouds.losesAnswer = true;
  await page.getByTestId("move-use").click();
  await expect(bar(page)).toContainText("Google Drive › Practice Lab");
  await expect(page.getByTestId("file-row")).toHaveCount(3);
  await expect(page.getByTestId("move-copied")).toHaveCount(0);

  // A device that hadn't heard of it saved to Dropbox.
  clouds.fakes.dropbox.putThere("/Notes & data/Late.txt", "late");
  await clouds.open(page);
  const late = page.getByTestId("move-late");
  await expect(late).toContainText("1 file came into Dropbox since you moved.");
  await late.getByRole("button", { name: "Copy it to Google Drive" }).click();
  await expect(
    page.getByText("1 file was copied to Google Drive."),
  ).toBeVisible();
  await expect(late).toHaveCount(0);
  expect(tree(clouds, "google-drive")).toContain("Notes & data/Late.txt=late");
});

test("files that can't be copied are named, and Use Dropbox anyway says what becomes of them", async ({
  page,
}) => {
  const clouds = new Clouds("google-drive");
  clouds.connected.add("dropbox");
  await begin(page, clouds);
  // One file can't be read any more.
  await page.route(HOSTS["google-drive"], async (route) => {
    const url = route.request().url();
    if (!url.includes("alt=media")) return route.fallback();
    const answer = await clouds.fakes["google-drive"].fetch(url, {
      headers: await route.request().allHeaders(),
    });
    return (await answer.clone().text()) === "Two.txt"
      ? route.fulfill({
          status: 403,
          headers: { "access-control-allow-origin": "*" },
          json: { error: { errors: [{ reason: "cannotDownloadFile" }] } },
        })
      : route.fallback();
  });
  await page.getByTestId("move-files").click();
  await page.getByTestId("move-start").click();
  const copied = page.getByTestId("move-copied");
  await expect(copied).toContainText(
    "2 of 3 files are in Dropbox. 1 couldn't be copied.",
  );
  await copied.getByText("Show them").click();
  await expect(copied).toContainText("Notes & data › Two.txt");
  await expect(copied).toContainText("It stays in Google Drive.");
  await copied.getByRole("button", { name: "Use Dropbox anyway" }).click();
  await expect(bar(page)).toContainText("Dropbox › Practice Lab");
  // The one that isn't there is no original to remove.
  const originals = page.getByTestId("move-originals");
  await expect(originals).toContainText(
    "The 2 originals are still in Google Drive.",
  );
  await originals.getByRole("button", { name: "Keep them" }).click();
  await expect(originals).toHaveCount(0);
  await expect(page.getByTestId("other-connected")).toBeVisible();
  await clouds.open(page);
  await expect(page.getByTestId("other-connected")).toBeVisible();
  await expect(originals).toHaveCount(0);
  expect(tree(clouds, "google-drive")).toHaveLength(3);
});

test("while it is switched off, nothing of it shows", async ({ page }) => {
  const clouds = new Clouds("google-drive");
  clouds.connected.add("dropbox");
  clouds.canMove = false;
  await begin(page, clouds);
  await expect(page.getByTestId("move-files")).toHaveCount(0);
  await expect(page.getByTestId("move-notes")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    isMobile: true,
  });
  test("the dialog and the notes fit, and say that a computer is easier", async ({
    page,
  }) => {
    const clouds = new Clouds("google-drive");
    clouds.connected.add("dropbox");
    await begin(page, clouds);
    const fits = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
    await page.getByTestId("move-files").click();
    const dialog = page.getByTestId("move-dialog");
    await expect(dialog).toContainText("This is easier on a computer");
    await expect(page.getByTestId("move-start")).toBeInViewport();
    await expect(page.getByTestId("move-start")).toBeEnabled();
    expect(await fits()).toBe(true);
    await page.screenshot({
      path: test.info().outputPath("dialog-phone.png"),
    });
    await page.getByTestId("move-start").click();
    await expect(page.getByTestId("move-copied")).toBeVisible();
    expect(await fits()).toBe(true);
    await page.getByTestId("move-copied").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: test.info().outputPath("copied-phone.png"),
    });
    await page.getByTestId("move-use").click();
    const originals = page.getByTestId("move-originals");
    await expect(originals).toBeVisible();
    expect(await fits()).toBe(true);
    await originals.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: test.info().outputPath("originals-phone.png"),
    });
    await page.getByTestId("remove-originals").click();
    const move = page.getByRole("button", {
      name: "Move to Google Drive's trash",
    });
    await expect(move).toBeInViewport();
    await page.screenshot({ path: test.info().outputPath("remove-phone.png") });
    await move.click();
    await expect(page.getByTestId("move-removed")).toContainText(
      "3 files went to Google Drive's trash.",
    );
    // The button went: the keyboard is in the notes, not lost.
    await expect(page.getByTestId("move-notes")).toBeFocused();
    expect(await fits()).toBe(true);
  });
});
