import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { flagsFor, type Manifest } from "../../apps/web/src/admin/sound-review/sound-review";

/**
 * Admin → System → Sound review, against the Auth and Firestore emulators and the real
 * firestore.rules: a staff account plays clips, rates them by button and by key, and the ratings are
 * still there after a reload; a visitor gets "Admins only". The browser's sound is muted
 * (playwright.live.config.ts). See docs/features/tools/sound-review.md.
 */
const FIRESTORE = "http://127.0.0.1:8080";
const AUTH = "http://127.0.0.1:9099";
const PROJECT = "demo-practice-lab";
const DOCS = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = `sound-admin-${Date.now().toString(36)}@example.com`;
const OWNER = { Authorization: "Bearer owner" };

const { clips } = JSON.parse(
  readFileSync(
    new URL(
      "../../apps/web/src/admin/sound-review/manifest.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as Manifest;

async function seed() {
  const admins = await fetch(`${DOCS}/admin/config`, {
    method: "PATCH",
    headers: { ...OWNER, "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: {
        adminEmails: { arrayValue: { values: [{ stringValue: ADMIN }] } },
      },
    }),
  });
  expect(admins.ok).toBe(true);
  // isAdmin() needs a verified email, so the account is made before the app signs into it.
  const account = await fetch(
    `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`,
    {
      method: "POST",
      headers: { ...OWNER, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: ADMIN,
        password: "emulator-only",
        emailVerified: true,
      }),
    },
  );
  expect(account.ok).toBe(true);
  await fetch(`${DOCS}/bench/sound-review`, {
    method: "DELETE",
    headers: OWNER,
  });
}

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

const playing = (page: Page) =>
  page
    .getByTestId("sound-player")
    .evaluate(
      (a: HTMLAudioElement) => !a.paused && a.currentTime > 0 && !a.error,
    );

test("staff listen and rate, and the ratings stay", async ({
  page,
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "one engine is enough: no browser-specific code here",
  );
  await seed();
  await page.goto("/");
  await signIn(page, ADMIN);
  await page.goto("/admin/system#sounds");
  const card = page.locator("#sounds");
  await expect(
    card.getByRole("heading", { name: "Sound review" }),
  ).toBeVisible();
  const progress = card.getByTestId("sound-progress");
  await expect(progress).toContainText(`0 of ${clips.length} rated`);
  await expect(
    card.getByTestId(/^sound-(style|instrument|drone|click)-/),
  ).toHaveCount(clips.length);

  // The machine's flags sit beside their clips.
  const flags = flagsFor(clips);
  const flagged = clips.find((c) => flags.get(c.id)!.length)!;
  const flag = flags.get(flagged.id)![0]!;
  const flaggedRow = card.getByTestId(`sound-${flagged.id}`);
  await expect(flaggedRow.getByText(flag.label, { exact: true })).toBeVisible();
  await expect(flaggedRow.getByText(flag.why)).toBeVisible();

  // Play the first, keep it: the next one starts by itself.
  const [first, second, third] = clips as [
    (typeof clips)[number],
    (typeof clips)[number],
    (typeof clips)[number],
  ];
  const now = card.getByTestId("sound-now");
  await card.getByRole("button", { name: "Start listening" }).click();
  await expect(now.getByTestId("sound-now-name")).toHaveText(first.name);
  await expect.poll(() => playing(page)).toBe(true);
  await now.getByRole("button", { name: "Keep", exact: true }).click();
  await expect(now.getByTestId("sound-now-name")).toHaveText(second.name);
  await expect.poll(() => playing(page)).toBe(true);
  await expect(progress).toContainText(`1 of ${clips.length} rated`);

  // By key: Fix waits for a note, and Enter moves on.
  await page.keyboard.press("f");
  const note = now.getByRole("textbox");
  await expect(note).toBeFocused();
  await note.pressSequentially("bass too loud, keys ok");
  await expect(now.getByTestId("sound-now-name")).toHaveText(second.name);
  await note.press("Enter");
  await expect(now.getByTestId("sound-now-name")).toHaveText(third.name);

  // From a row further down, without playing it first.
  const other = clips.at(-1)!;
  const row = card.getByTestId(`sound-${other.id}`);
  await row.getByRole("button", { name: "Cut", exact: true }).click();
  await expect(row.getByRole("textbox")).toBeFocused();
  await row.getByRole("textbox").fill("thin");
  await row.getByRole("textbox").press("Enter");
  await expect(progress).toContainText(`3 of ${clips.length} rated`);

  // Saved on the account, and there again after a reload.
  await expect
    .poll(async () => {
      const response = await fetch(`${DOCS}/bench/sound-review`, {
        headers: OWNER,
      });
      const body = (await response.json()) as {
        fields?: { ratings?: { mapValue: { fields: object } } };
      };
      return Object.keys(body.fields?.ratings?.mapValue.fields ?? {}).length;
    })
    .toBe(3);
  await page.reload();
  const secondRow = card.getByTestId(`sound-${second.id}`);
  await expect(
    secondRow.getByRole("button", { name: "Fix", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(secondRow.getByRole("textbox")).toHaveValue(
    "bass too loud, keys ok",
  );

  // Filters.
  const show = card.getByRole("group", { name: "Show" });
  await show.getByRole("button", { name: "Fix" }).click();
  await expect(secondRow).toBeVisible();
  await expect(card.getByTestId(`sound-${third.id}`)).toHaveCount(0);
  await show.getByRole("button", { name: "Flagged" }).click();
  await expect(card.getByTestId(`sound-${flagged.id}`)).toBeVisible();

  // Anyone else is turned away.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/admin/system");
  await expect(
    visitor.getByRole("heading", { name: "Admins only" }),
  ).toBeVisible();
  await expect(visitor.locator("#sounds")).toHaveCount(0);
});
