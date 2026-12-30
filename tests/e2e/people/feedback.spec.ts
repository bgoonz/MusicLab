import { expect, test, type Locator, type Page } from "@playwright/test";
import { APP_ORIGIN, SANDBOX_ORIGIN } from "../origins";

const NOT_SET_UP =
  "This app has no feedback form or Worker address: run with E2E_FREE_API=https://free.test.";
/** Set empty (the release suite's way), the app has neither: skip at once. */
const skipWithoutForm = () =>
  test.skip(process.env.E2E_FREE_API === "", NOT_SET_UP);
/** Set to a stand-in, the form has to be there; not set, the test skips where this computer's app has none. */
async function formHas(part: Locator) {
  if (process.env.E2E_FREE_API) await expect(part).toBeVisible();
  else test.skip(!(await part.isVisible().catch(() => false)), NOT_SET_UP);
}

// Nothing here leaves this computer: what a test doesn't answer itself is refused, and anything sent that way
// (a message, a picture, an issue) fails the test. A test's own page.route comes first.
let unanswered: string[] = [];
test.beforeEach(async ({ page }) => {
  unanswered = [];
  await page.route(
    ({ origin, pathname }) =>
      origin === APP_ORIGIN
        ? pathname.startsWith("/api/")
        : origin.startsWith("http") && origin !== SANDBOX_ORIGIN,
    (route) => {
      const request = route.request();
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method()))
        unanswered.push(`${request.method()} ${request.url()}`);
      return route.fulfill({ status: 503, json: {} });
    },
  );
});
test.afterEach(() => expect(unanswered).toEqual([]));

test("feedback can be sent again and again, and each message is also filed as an issue", async ({
  page,
}) => {
  skipWithoutForm();
  const emailed: unknown[] = [];
  const filed: unknown[] = [];
  await page.route("https://formspree.io/**", async (route) => {
    emailed.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true } });
  });
  await page.route("**/feedback", async (route) => {
    if (
      route.request().method() !== "POST" ||
      !route.request().url().startsWith("http") ||
      route.request().url().startsWith(APP_ORIGIN)
    )
      return route.fallback();
    filed.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true, issue: 1 } });
  });
  await page.goto("/feedback");
  // The page loads after the app does.
  await expect(
    page.getByRole("heading", { name: "Send feedback" }),
  ).toBeVisible();
  const message = page.getByTestId("feedback-message");
  await formHas(message);

  await message.fill("First idea");
  await page.getByLabel(/Your email/).fill("me@example.com");
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  await expect(message).toHaveValue("");

  await message.fill("Second idea");
  await expect(page.getByTestId("feedback-sent")).toHaveCount(0);
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  expect(emailed).toMatchObject([
    { message: "First idea", email: "me@example.com" },
    { message: "Second idea", email: "me@example.com" },
  ]);
  // The issue copy never carries the email.
  for (const body of filed)
    expect(JSON.stringify(body)).not.toContain("me@example.com");
  await expect(page.getByTestId("feedback-issue")).toBeVisible();
});

test("a GitHub issue is filed even when the email service refuses", async ({
  page,
}) => {
  skipWithoutForm();
  await page.route("https://formspree.io/**", (route) =>
    route.fulfill({
      status: 422,
      json: { errors: [{ message: "over quota" }] },
    }),
  );
  await page.route("**/feedback", async (route) => {
    if (
      route.request().method() !== "POST" ||
      route.request().url().startsWith(APP_ORIGIN)
    )
      return route.fallback();
    await route.fulfill({ json: { ok: true, issue: 42 } });
  });
  await page.goto("/feedback");
  // The page loads after the app does.
  await expect(
    page.getByRole("heading", { name: "Send feedback" }),
  ).toBeVisible();
  const message = page.getByTestId("feedback-message");
  await formHas(message);

  await message.fill("Please track this");
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-issue")).toContainText(
    "GitHub issue #42",
  );
  await expect(page.getByTestId("feedback-issue")).toContainText("over quota");
  await expect(page.getByTestId("feedback-sent")).toHaveCount(0);
});

/** A real PNG, `size` px square, made in the page. */
const png = (page: Page, size: number) =>
  page.evaluate((s) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = s;
    canvas.getContext("2d")!.fillRect(0, 0, s / 2, s);
    return canvas.toDataURL("image/png").split(",")[1]!;
  }, size);

/** Opens the form with the Worker's answers faked (one status for each send of pictures); what each side was sent. */
async function openWithPictures(page: Page, statuses: number[]) {
  skipWithoutForm();
  const emailed: unknown[] = [];
  const filed: unknown[] = [];
  const pictured: { message: string; pictures: string[] }[] = [];
  await page.route("**/feedback/pictures", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON() as (typeof pictured)[number];
    pictured.push(body);
    const status = statuses[pictured.length - 1]!;
    await route.fulfill({
      status,
      json: status === 200 ? { ok: true, pictures: body.pictures.length } : {},
    });
  });
  await page.route("https://formspree.io/**", async (route) => {
    emailed.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true } });
  });
  await page.route("**/feedback", async (route) => {
    if (
      route.request().method() !== "POST" ||
      route.request().url().startsWith(APP_ORIGIN)
    )
      return route.fallback();
    filed.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true, issue: 7 } });
  });
  await page.goto("/feedback");
  await expect(
    page.getByRole("heading", { name: "Send feedback" }),
  ).toBeVisible();
  await formHas(page.getByTestId("add-picture"));
  return { emailed, filed, pictured };
}

test("pictures can be chosen, pasted, dropped and removed, and go only to the Worker", async ({
  page,
}) => {
  const { emailed, filed, pictured } = await openWithPictures(page, [200]);
  const shot = await png(page, 1600);
  const send = page.getByTestId("feedback-send");
  const before = await send.boundingBox();
  await expect(page.getByText("Pictures are never posted.")).toBeVisible();

  const file = {
    name: "shot.png",
    mimeType: "image/png",
    buffer: Buffer.from(shot, "base64"),
  };
  await page.getByTestId("picture-file").setInputFiles([file, file]);
  const pictures = page.getByTestId("feedback-pictures").getByRole("img");
  await expect(pictures).toHaveCount(2);
  await page.getByRole("button", { name: "Remove picture 2" }).click();
  await expect(pictures).toHaveCount(1);

  for (const [selector, type, key] of [
    ["[data-testid=feedback-message]", "paste", "clipboardData"],
    ["[data-testid=feedback-pictures]", "drop", "dataTransfer"],
  ] as const)
    await page.locator(selector).evaluate(
      (element, [data, name, field]) => {
        const transfer = new DataTransfer();
        const bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
        transfer.items.add(new File([bytes], "s.png", { type: "image/png" }));
        const event = new Event(name, { bubbles: true, cancelable: true });
        Object.defineProperty(event, field, { value: transfer });
        element.dispatchEvent(event);
      },
      [shot, type, key] as const,
    );
  await expect(pictures).toHaveCount(3);
  await expect(page.getByTestId("add-picture")).toBeDisabled();
  // The strip was already as tall as its pictures: nothing below it moved.
  expect((await send.boundingBox())!.y).toBeCloseTo(before!.y, 0);

  await page.getByTestId("feedback-message").fill("See the pictures");
  await send.click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  await expect(pictures).toHaveCount(0);
  await expect(page.getByTestId("feedback-pictures-error")).toHaveCount(0);
  expect(filed).toEqual([
    { message: "See the pictures", page: "", pictures: 3 },
  ]);
  expect(pictured).toHaveLength(1);
  expect(pictured[0]!.message).toBe("See the pictures");
  expect(pictured[0]!.pictures).toHaveLength(3);
  for (const picture of pictured[0]!.pictures)
    expect(picture).toMatch(/^data:image\/jpeg;base64,/);
  expect(JSON.stringify(emailed)).not.toContain("base64");
});

test("when the pictures can't be sent, the message still goes, and trying again sends only the pictures", async ({
  page,
}) => {
  const { emailed, filed, pictured } = await openWithPictures(
    page,
    [503, 503, 200],
  );
  const input = page.getByTestId("picture-file");
  await input.setInputFiles({
    name: "IMG_1.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("not a picture this browser can read"),
  });
  await expect(page.getByTestId("feedback-pictures")).toContainText(
    "Couldn't read that picture",
  );
  await input.setInputFiles({
    name: "shot.png",
    mimeType: "image/png",
    buffer: Buffer.from(await png(page, 40), "base64"),
  });
  const pictures = page.getByTestId("feedback-pictures").getByRole("img");
  await expect(pictures).toHaveCount(1);
  const message = page.getByTestId("feedback-message");
  await message.fill("See the picture");
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  await expect(page.getByTestId("feedback-pictures-error")).toBeVisible();
  await expect(pictures).toHaveCount(1);
  await expect(message).toHaveValue("");
  const again = page.getByTestId("feedback-pictures-again");
  await again.click();
  await expect.poll(() => pictured.length).toBe(2);
  await expect(again).toBeEnabled();
  await expect(pictures).toHaveCount(1);
  await again.click();
  await expect(page.getByTestId("feedback-pictures-sent")).toBeVisible();
  await expect(page.getByTestId("feedback-pictures-error")).toHaveCount(0);
  await expect(pictures).toHaveCount(0);
  expect(pictured.map((sent) => sent.message)).toEqual(
    Array(3).fill("See the picture"),
  );
  expect(filed).toHaveLength(1);
  expect(emailed).toHaveLength(1);
});

test("removing the pictures that didn't go forgets their message", async ({
  page,
}) => {
  const { pictured } = await openWithPictures(page, [503, 200]);
  const shot = {
    name: "shot.png",
    mimeType: "image/png",
    buffer: Buffer.from(await png(page, 40), "base64"),
  };
  const input = page.getByTestId("picture-file");
  const pictures = page.getByTestId("feedback-pictures").getByRole("img");
  const failed = page.getByTestId("feedback-pictures-error");
  const message = page.getByTestId("feedback-message");
  await input.setInputFiles([shot, shot]);
  await expect(pictures).toHaveCount(2);
  await message.fill("The old message");
  await page.getByTestId("feedback-send").click();
  await expect(failed).toBeVisible();
  // One is still left to try again; then none.
  await page.getByRole("button", { name: "Remove picture 2" }).click();
  await expect(pictures).toHaveCount(1);
  await expect(failed).toBeVisible();
  await page.getByRole("button", { name: "Remove picture 1" }).click();
  await expect(pictures).toHaveCount(0);

  await input.setInputFiles(shot);
  await expect(pictures).toHaveCount(1);
  await expect(failed).toHaveCount(0);
  await message.fill("The new message");
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  await expect(pictures).toHaveCount(0);
  expect(pictured.map((sent) => sent.message)).toEqual([
    "The old message",
    "The new message",
  ]);
});

test("the message can be spoken, then corrected before sending", async ({
  page,
}) => {
  skipWithoutForm();
  await page.addInitScript(() => {
    class FakeRecognition {
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        (window as unknown as { __mic: FakeRecognition }).__mic = this;
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    }
    const w = window as unknown as Record<string, unknown>;
    w.SpeechRecognition = w.webkitSpeechRecognition = FakeRecognition;
  });
  await page.goto("/feedback");
  await expect(
    page.getByRole("heading", { name: "Send feedback" }),
  ).toBeVisible();
  const mic = page.getByRole("button", { name: "Speak your message" });
  await formHas(mic);
  const message = page.getByTestId("feedback-message");
  await message.fill("Hello");
  await mic.click();
  await page.evaluate(() =>
    (
      window as unknown as { __mic: { onresult: (event: unknown) => void } }
    ).__mic.onresult({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: "the tuner is great" } }],
    }),
  );
  await expect(message).toHaveValue("Hello the tuner is great");
  await message.fill("Hello, the tuner is great!");
  await expect(mic).toHaveAttribute("aria-pressed", "false");
});

test("the promotion's feedback form asks a signed-out visitor to sign in first", async ({
  page,
}) => {
  skipWithoutForm();
  await page.goto("/feedback?reward");
  await expect(
    page.getByRole("heading", { name: "Share your feedback" }),
  ).toBeVisible();
  const signIn = page.getByTestId("reward-sign-in");
  await formHas(signIn);
  await expect(page.getByText("500 free credits")).toBeVisible();
  await expect(page.getByTestId("reward-message")).toHaveCount(0);
  // The plain feedback form is unchanged.
  await page.goto("/feedback");
  await expect(
    page.getByRole("heading", { name: "Send feedback" }),
  ).toBeVisible();
});

test("signed-out visitors never see the promotion banner, even when it's live", async ({
  page,
}) => {
  // The promotion is for signed-in people on their second sign-in or later (PromotionBanner.tsx).
  await page.route(/firestore\.googleapis\.com/, (route) => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem(
      "practice-lab:banner:promotion",
      JSON.stringify({
        text: "Feedback wanted.",
        linkText: "Give feedback",
        active: true,
        updatedAt: 7,
      }),
    );
  });
  for (const path of ["/", "/templates", "/community"]) {
    await page.goto(path);
    await page.waitForTimeout(1000);
    await expect(page.getByTestId("promotion")).toHaveCount(0);
  }
});

test("an announcement can carry a button to the feedback form", async ({
  page,
}) => {
  await page.route(/firestore\.googleapis\.com/, (route) => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem(
      "practice-lab:banner:announcement",
      JSON.stringify({
        text: "Help test the site.",
        tone: "info",
        until: null,
        updatedAt: 9,
        linkText: "Give feedback",
        link: "/feedback?reward",
      }),
    );
  });
  await page.goto("/templates");
  await page.getByTestId("announcement-link").click();
  await expect(page).toHaveURL(/\/feedback\?reward$/);
  await expect(
    page.getByRole("heading", { name: "Share your feedback" }),
  ).toBeVisible();
  // On the page it opens, the banner stays but the button doesn't repeat it.
  await expect(page.getByTestId("announcement")).toBeVisible();
  await expect(page.getByTestId("announcement-link")).toHaveCount(0);
});
