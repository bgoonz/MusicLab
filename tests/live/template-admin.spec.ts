import { expect, test, type Page } from "@playwright/test";

/**
 * Admins hide, delete and restore built-in templates on the live site (templates/catalog-status.ts),
 * against the Auth and Firestore emulators and the real firestore.rules: a signed-out visitor stops
 * seeing them, a hidden one's page still opens from a link, a deleted one's page sends people to
 * /templates, and the admin list brings both back. See docs/code-architecture/07-data-model.md.
 */
const FIRESTORE = "http://127.0.0.1:8080";
const AUTH = "http://127.0.0.1:9099";
const PROJECT = "demo-practice-lab";
const DOCS = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = `templates-admin-${Date.now().toString(36)}@example.com`;
const LOOPER = "/practice/online-looper-pedal";
const STAFF_PAPER = "/practice/printable-staff-paper";

/** Writes past the rules (the emulator's owner token), as Bryan's console would. */
async function seed() {
  const admins = await fetch(`${DOCS}/admin/config`, {
    method: "PATCH",
    headers: {
      Authorization: "Bearer owner",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: {
        adminEmails: { arrayValue: { values: [{ stringValue: ADMIN }] } },
      },
    }),
  });
  expect(admins.ok).toBe(true);
  // isAdmin() needs a verified email; the app's test sign-in creates unverified accounts, so make
  // this one verified first (the emulator's admin API) and let the sign-in use it.
  const account = await fetch(
    `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`,
    {
      method: "POST",
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: ADMIN,
        password: "emulator-only",
        emailVerified: true,
      }),
    },
  );
  expect(account.ok).toBe(true);
  // Start with every template listed.
  await fetch(`${DOCS}/templateCatalog/status`, {
    method: "DELETE",
    headers: { Authorization: "Bearer owner" },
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

const card = (page: Page, path: string) =>
  page.getByTestId("all-templates").locator(`a[href="${path}"]`);

test("an admin hides, deletes and restores templates; a signed-out visitor follows along", async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "one engine is enough: no browser-specific code here",
  );
  await seed();
  const admin = await (await browser.newContext()).newPage();
  const visitor = await (await browser.newContext()).newPage();

  await admin.goto("/");
  await signIn(admin, ADMIN);
  await admin.goto("/templates");
  const looperControls = admin.getByTestId("template-admin-looper");
  await expect(looperControls).toBeVisible();

  // Hide: the admin still sees it, marked; the visitor doesn't, but its page opens from a link.
  await visitor.clock.install();
  await visitor.goto("/templates");
  await expect(card(visitor, LOOPER)).toHaveCount(1);
  await looperControls.getByRole("button", { name: "Hide" }).click();
  await expect(looperControls.getByTestId("template-hidden-badge")).toHaveText(
    "Hidden",
  );
  await expect(card(admin, LOOPER)).toHaveCount(1);
  // An open page of a visitor isn't told at once: it reads again every five minutes (services/firestore/public-docs.ts).
  await visitor.clock.fastForward("05:00");
  await expect(card(visitor, LOOPER)).toHaveCount(0);
  await visitor.getByTestId("template-search").fill("looper");
  await expect(visitor.getByText(/No templates match/)).toBeVisible();
  await visitor.goto(LOOPER);
  await expect(visitor.getByTestId("practice-title")).toHaveText(
    "Looper Pedal",
  );
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );

  // Delete from the template's own page: it sends everyone, the admin too, to Templates.
  await admin.goto(STAFF_PAPER);
  const staffControls = admin.getByTestId("template-admin-staff-paper");
  await staffControls.getByRole("button", { name: "Delete" }).click();
  await admin.getByRole("button", { name: "Delete template" }).click();
  await expect(admin).toHaveURL(/\/templates$/);
  await expect(card(admin, STAFF_PAPER)).toHaveCount(0);
  await visitor.goto(STAFF_PAPER);
  await expect(visitor).toHaveURL(/\/templates$/);
  await expect(card(visitor, STAFF_PAPER)).toHaveCount(0);
  await visitor.goto("/templates/staff-paper");
  await expect(visitor).toHaveURL(/\/templates$/);

  // The admin list shows both and restores them.
  await admin.goto("/admin/messages");
  const list = admin.getByTestId("templates-admin-list");
  await expect(list.getByTestId("templates-admin-staff-paper")).toContainText(
    "Deleted",
  );
  await expect(list.getByTestId("templates-admin-looper")).toContainText(
    "Hidden",
  );
  await list
    .getByTestId("templates-admin-staff-paper")
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(list.getByTestId("templates-admin-staff-paper")).toHaveCount(0);
  await list
    .getByTestId("templates-admin-looper")
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(admin.getByTestId("templates-admin-empty")).toBeVisible();

  // Each change is in the audit log.
  await admin.goto("/admin/system");
  const log = admin.getByTestId("admin-log");
  await expect(log).toContainText("Hid a template");
  await expect(log).toContainText("Deleted a template");
  await expect(log).toContainText("Restored a template");

  // Back for the visitor.
  await visitor.goto("/templates");
  await expect(card(visitor, LOOPER)).toHaveCount(1);
  await expect(card(visitor, STAFF_PAPER)).toHaveCount(1);
  await visitor.goto(STAFF_PAPER);
  await expect(visitor.getByTestId("practice-title")).toHaveText(
    "Print Blank Staff Paper",
  );
});
