import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * A live lesson between two people, end to end: two browser contexts (two accounts), the Firebase
 * emulators with the real security rules, and Chromium's fake camera and microphone. Run with
 * `npm run test:e2e:live` (playwright.live.config.ts).
 */

async function person(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({ permissions: ["camera", "microphone"] });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log(`[${email}] page error: ${error.message}`));
  return page;
}

/** Sign in on the live-lesson gate, as the Google button would (the emulators have no Google). */
async function signIn(page: Page, email: string) {
  await expect(page.getByTestId("live-sign-in")).toBeVisible();
  await page.waitForFunction(() => "__testSignIn" in window);
  await page.evaluate((address) => (window as unknown as { __testSignIn: (e: string) => Promise<void> }).__testSignIn(address), email);
}

async function signedIn(browser: Browser, email: string): Promise<Page> {
  const page = await person(browser, email);
  await page.goto("/live");
  await signIn(page, email);
  await expect(page.getByTestId("live-start")).toBeVisible();
  return page;
}

/** Whether the remote video is actually playing frames from the other side. */
const remotePlaying = (page: Page) =>
  page.getByTestId("remote-video").evaluate((video: HTMLVideoElement) => video.srcObject !== null && video.videoWidth > 0 && !video.paused);

test("two people start, join and connect a live lesson", async ({ browser }) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `teacher-${run}@example.com`);
  const student = await person(browser, `student-${run}@example.com`);

  await teacher.getByTestId("live-title").fill("Barre chords");
  await teacher.getByTestId("live-start").click();
  await expect(teacher).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  await expect(teacher.getByTestId("live-status")).toContainText("Waiting for the other person");
  const link = await teacher.getByLabel("Lesson link").inputValue();
  expect(link).toBe(teacher.url());

  // The student opens the link the teacher sent, signed out, and signs in there.
  await student.goto(new URL(link).pathname);
  await signIn(student, `student-${run}@example.com`);
  await expect(student.getByRole("heading", { name: "Barre chords" })).toBeVisible();

  for (const page of [teacher, student]) {
    await expect(page.getByTestId("live-status")).toContainText("Connected", { timeout: 30_000 });
    await expect.poll(() => remotePlaying(page), { timeout: 15_000 }).toBe(true);
  }
  await expect(teacher.getByText(`With student-${run}`)).toBeVisible();
  await expect(student.getByText(`With teacher-${run}`)).toBeVisible();

  // The shared metronome's data channel opens and the clocks line up once the call is connected.
  for (const page of [teacher, student]) {
    await expect(page.getByText("Each side plays its own click at the same moment")).toBeVisible();
  }
  await expect(teacher.getByRole("button", { name: "Start click for both" })).toBeEnabled();

  // Reloading one side reconnects without anyone pressing anything.
  await student.reload();
  for (const page of [teacher, student]) {
    await expect(page.getByTestId("live-status")).toContainText("Connected", { timeout: 30_000 });
  }

  // The host ends the lesson for both.
  await teacher.getByTestId("live-end").click();
  await expect(teacher.getByText("This lesson has ended.")).toBeVisible();
  await expect(student.getByText("This lesson has ended.")).toBeVisible();
});

test("the same account in a second browser takes over and says how to join as the other person", async ({ browser }) => {
  const run = Date.now();
  const email = `solo-${run}@example.com`;
  const first = await signedIn(browser, email);
  await first.getByTestId("live-start").click();
  await expect(first).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  const second = await person(browser, email);
  await second.goto(new URL(first.url()).pathname);
  await signIn(second, email);
  await expect(first.getByTestId("live-superseded")).toContainText("sign in with a different Google account");
  await expect(second.getByTestId("live-superseded")).toHaveCount(0);
});

test("a third person can't take a full lesson", async ({ browser }) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `host-${run}@example.com`);
  const student = await signedIn(browser, `guest-${run}@example.com`);
  const other = await signedIn(browser, `other-${run}@example.com`);

  await teacher.getByTestId("live-start").click();
  await expect(teacher).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  const path = new URL(teacher.url()).pathname;
  await student.goto(path);
  await expect(student.getByTestId("live-status")).toBeVisible();
  await other.goto(path);
  await expect(other.getByRole("alert")).toContainText("already has two people");
});
