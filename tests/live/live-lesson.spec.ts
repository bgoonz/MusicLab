import {
  chromium,
  expect,
  firefox,
  test,
  webkit,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
  type Route,
} from "@playwright/test";
import { CHROMIUM_MUTE, FIREFOX_MUTE, MUTE_SCRIPT } from "../mute";

/**
 * A live lesson between two people, end to end: two browser contexts (two accounts), the Firebase
 * emulators with the real security rules, and each browser's fake camera and microphone (Chromium, Firefox
 * and WebKit, plus mixed pairs). Run with
 * `npm run test:e2e:live` (playwright.live.config.ts).
 */

/** Camera and microphone permission where the browser takes it (Firefox's is a preference instead). */
const mediaPermissions = (browser: Browser) =>
  browser.browserType().name() === "firefox" ? [] : ["camera", "microphone"];

/** The app's address (as in playwright.live.config.ts), for browsers a test launches itself. */
const ORIGIN = `http://localhost:${process.env.E2E_LIVE_PORT ?? 5363}`;

/** Each test's people, closed when it ends: open calls left behind slow the next tests (WebKit most). */
const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(
    contexts.splice(0).map((context) => context.close().catch(() => {})),
  );
});

async function person(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({
    baseURL: ORIGIN,
    permissions: mediaPermissions(browser),
  });
  contexts.push(context);
  // WebKit has no mute switch (tests/mute.ts).
  if (browser.browserType().name() === "webkit")
    await context.addInitScript(MUTE_SCRIPT);
  const page = await context.newPage();
  page.on("pageerror", (error) =>
    console.log(`[${email}] page error: ${error.message}`),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      console.log(`[${email}] console: ${message.text()}`);
  });
  return page;
}

/** Sign in on the live-lesson gate, as the Google button would (the emulators have no Google). */
async function signIn(page: Page, email: string) {
  await expect(page.getByTestId("live-sign-in")).toBeVisible();
  await page.waitForFunction(() => "__testSignIn" in window);
  await page.evaluate(
    (address) =>
      (
        window as unknown as { __testSignIn: (e: string) => Promise<void> }
      ).__testSignIn(address),
    email,
  );
}

async function signedIn(browser: Browser, email: string): Promise<Page> {
  const page = await person(browser, email);
  await page.goto("/live");
  await signIn(page, email);
  await expect(page.getByTestId("live-start")).toBeVisible();
  return page;
}

/** Past the pre-call check: the first time a page opens an open lesson, it checks sound and picture first. */
async function joinCall(page: Page) {
  await expect(page.getByTestId("live-precall")).toBeVisible();
  // Clicked again if the check is still there: the dev server can reload a page on its first visit in a
  // browser (new dependencies), which brings the check back before the join reaches the room.
  await expect(async () => {
    await page.getByTestId("live-join").click({ timeout: 5_000 });
    await expect(page.getByTestId("live-precall")).toHaveCount(0, {
      timeout: 5_000,
    });
  }).toPass({ timeout: 30_000 });
}

/** Start a lesson from /live and join it. */
async function startLesson(page: Page) {
  await page.getByTestId("live-start").click();
  await joinCall(page);
}

/** Whether the remote video is actually playing frames from the other side. */
const remotePlaying = (page: Page) =>
  page
    .getByTestId("remote-video")
    .evaluate(
      (video: HTMLVideoElement) =>
        video.srcObject !== null && video.videoWidth > 0 && !video.paused,
    );

test("the host sends the invite from the lesson page: text, email, WhatsApp, Telegram, or copy, without leaving", async ({
  browser,
}) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `share-${run}@example.com`);
  await teacher.getByTestId("live-title").fill("Scales with Sam");
  await startLesson(teacher);
  const link = await teacher.getByLabel("Lesson link").inputValue();
  const lessonUrl = teacher.url();

  const invite = teacher.getByRole("group", { name: "Send the lesson link" });
  await expect(invite).toHaveCount(0);
  await teacher.getByRole("button", { name: "Share", exact: true }).click();
  await expect(invite).toBeVisible();
  const body = `Join my live lesson "Scales with Sam" on Practice Lab: ${link}`;
  // Text message and email open the device's own app (no new tab); the web ones open a new tab.
  const sms = invite.getByRole("link", { name: "Text message" });
  expect(decodeURIComponent((await sms.getAttribute("href"))!)).toBe(
    `sms:?&body=${body}`,
  );
  await expect(sms).not.toHaveAttribute("target", /.+/);
  const email = invite.getByRole("link", { name: "Email" });
  expect(decodeURIComponent((await email.getAttribute("href"))!)).toBe(
    `mailto:?subject=Scales with Sam&body=${body}`,
  );
  const whatsapp = invite.getByRole("link", { name: "WhatsApp" });
  expect(
    new URL((await whatsapp.getAttribute("href"))!).searchParams.get("text"),
  ).toBe(body);
  await expect(whatsapp).toHaveAttribute("target", "_blank");
  expect(
    new URL(
      (await invite
        .getByRole("link", { name: "Telegram" })
        .getAttribute("href"))!,
    ).searchParams.get("url"),
  ).toBe(link);
  // No social sites for a private invite.
  await expect(invite.getByRole("link", { name: /Share on/ })).toHaveCount(0);

  await teacher
    .context()
    .grantPermissions(["clipboard-read", "clipboard-write"])
    .catch(() => {});
  await invite.getByRole("button", { name: "Copy link" }).click();
  await expect(invite.getByRole("status")).toHaveText(
    /Link copied|Couldn’t copy automatically/,
  );
  // Escape closes the menu and gives focus back to Share; the lesson page never moved.
  await teacher.keyboard.press("Escape");
  await expect(invite).toHaveCount(0);
  await expect(
    teacher.getByRole("button", { name: "Share", exact: true }),
  ).toBeFocused();
  expect(teacher.url()).toBe(lessonUrl);
});

test("two people start, join and connect a live lesson", async ({
  browser,
}) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `teacher-${run}@example.com`);
  const student = await person(browser, `student-${run}@example.com`);

  await teacher.getByTestId("live-title").fill("Barre chords");
  await startLesson(teacher);
  await expect(teacher).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  await expect(teacher.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );
  const link = await teacher.getByLabel("Lesson link").inputValue();
  expect(link).toBe(teacher.url());

  // The student opens the link the teacher sent, signed out, and signs in there.
  await student.goto(new URL(link).pathname);
  await signIn(student, `student-${run}@example.com`);
  await joinCall(student);
  await expect(
    student.getByRole("heading", { name: "Barre chords" }),
  ).toBeVisible();

  for (const page of [teacher, student]) {
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
    await expect
      .poll(() => remotePlaying(page), { timeout: 15_000 })
      .toBe(true);
  }
  await expect(teacher.getByText(`With student-${run}`)).toBeVisible();
  await expect(student.getByText(`With teacher-${run}`)).toBeVisible();

  // The shared metronome's data channel opens and the clocks line up once the call is connected.
  for (const page of [teacher, student]) {
    await expect(
      page.getByText("Each side plays its own click at the same moment"),
    ).toBeVisible();
  }
  await expect(
    teacher.getByRole("button", { name: "Start click for both" }),
  ).toBeEnabled();

  // Reloading one side reconnects without anyone pressing anything.
  await student.reload();
  for (const page of [teacher, student]) {
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
  }

  // The host ends the lesson for both.
  await teacher.getByTestId("live-end").click();
  await expect(teacher.getByText("This lesson has ended.")).toBeVisible();
  await expect(student.getByText("This lesson has ended.")).toBeVisible();
});

/**
 * The host's Firestore connection goes silent, as a phone's can after the page was in the background
 * (sending the link from another app): it stays open but delivers nothing, so without help the host
 * never sees the guest arrive. Requests on the listen channel are held unanswered while the guest joins.
 */
async function silenceHost(host: Page) {
  const held: Route[] = [];
  let silent = true;
  await host.route(/Firestore\/Listen\/channel/, (route) =>
    silent ? held.push(route) : void route.continue(),
  );
  // Drop the open stream, so its replacement is one of the held requests.
  await host.context().setOffline(true);
  await host.waitForTimeout(1500);
  await host.context().setOffline(false);
  await expect.poll(() => held.length).toBeGreaterThan(0);
  return () => {
    silent = false;
  };
}

async function hostWaiting(browser: Browser, run: number) {
  const host = await signedIn(browser, `quiet-host-${run}@example.com`);
  await startLesson(host);
  await expect(host.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );
  return host;
}

async function guestJoins(browser: Browser, host: Page, run: number) {
  const guest = await person(browser, `quiet-guest-${run}@example.com`);
  await guest.goto(new URL(host.url()).pathname);
  await signIn(guest, `quiet-guest-${run}@example.com`);
  await joinCall(guest);
  await expect(guest.getByTestId("live-status")).toContainText("Connecting");
  return guest;
}

test("a host whose connection went silent still sees the guest join", async ({
  browser,
}) => {
  const run = Date.now();
  const host = await hostWaiting(browser, run);
  const speak = await silenceHost(host);
  const guest = await guestJoins(browser, host, run);
  speak();
  // Before the fix the host waited 40 seconds or more; the server check notices within about ten.
  for (const page of [host, guest])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 20_000,
    });
});

test("coming back to the page reconnects straight away", async ({
  browser,
}) => {
  const run = Date.now();
  const host = await hostWaiting(browser, run);
  const setVisibility = (state: "hidden" | "visible") =>
    host.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", {
        value,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await setVisibility("hidden");
  const speak = await silenceHost(host);
  const guest = await guestJoins(browser, host, run);
  speak();
  await host.waitForTimeout(1000);
  await setVisibility("visible");
  // Faster than the periodic server check could manage.
  for (const page of [host, guest])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 5_000,
    });
});

test("the same account on a second device asks before taking over, and can sign out to join as the guest", async ({
  browser,
}) => {
  // How it went wrong live: the phone opening the link was signed in to the host's account, so it quietly
  // became the host and both screens waited for the other person.
  const run = Date.now();
  const email = `solo-${run}@example.com`;
  const first = await signedIn(browser, email);
  await startLesson(first);
  await expect(first).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  await expect(first.getByTestId("live-account")).toHaveText(email);
  const second = await person(browser, email);
  await second.goto(new URL(first.url()).pathname);
  await signIn(second, email);
  await expect(second.getByTestId("live-elsewhere")).toContainText(
    "already opened with your account",
  );
  // Asking takes nothing from the first page.
  await expect(first.getByTestId("live-superseded")).toHaveCount(0);
  await expect(first.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );

  // Signing out there and in with another account joins as the guest, and the call connects.
  // Signing out starts the page again; signing in before that would be lost with the old page.
  const restarted = second.waitForEvent("load");
  await second.getByTestId("live-elsewhere-sign-out").click();
  await restarted;
  await signIn(second, `other-${run}@example.com`);
  await joinCall(second);
  for (const page of [first, second])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
});

test("the same account can move the lesson to another device on purpose", async ({
  browser,
}) => {
  const run = Date.now();
  const email = `mover-${run}@example.com`;
  const first = await signedIn(browser, email);
  await startLesson(first);
  await expect(first).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  const second = await person(browser, email);
  await second.goto(new URL(first.url()).pathname);
  await signIn(second, email);
  await second.getByTestId("live-elsewhere-take-over").click();
  await joinCall(second);
  await expect(second.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );
  await expect(first.getByTestId("live-superseded")).toContainText(
    "sign in with a different Google account",
  );
  // A reload of the page that holds the lesson doesn't ask again.
  await second.reload();
  await expect(second.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );
  await expect(second.getByTestId("live-elsewhere")).toHaveCount(0);
});

/** A phone whose browser can only make a video full screen, as iPhone Safari is. */
async function phone(browser: Browser, email: string): Promise<Page> {
  // Firefox has no phone emulation in Playwright; a narrow window that can't go full screen still checks the fill.
  const mobile = browser.browserType().name() !== "firefox";
  const context = await browser.newContext({
    baseURL: ORIGIN,
    permissions: mediaPermissions(browser),
    viewport: { width: 390, height: 844 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 2,
  });
  contexts.push(context);
  // WebKit has no mute switch (tests/mute.ts).
  if (browser.browserType().name() === "webkit")
    await context.addInitScript(MUTE_SCRIPT);
  await context.addInitScript(() => {
    for (const name of ["fullscreenEnabled", "webkitFullscreenEnabled"])
      Object.defineProperty(Document.prototype, name, {
        get: () => false,
        configurable: true,
      });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) =>
    console.log(`[${email}] page error: ${error.message}`),
  );
  return page;
}

/** Whether an element is wholly on screen. */
async function onScreen(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  // The window's own size: Firefox's full screen resizes it to its screen, whatever the viewport was set to.
  const size = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
  }));
  return Boolean(
    box &&
    box.x >= 0 &&
    box.y >= 0 &&
    box.x + box.width <= size.width + 1 &&
    box.y + box.height <= size.height + 1,
  );
}

test("full screen keeps the call and its controls in reach, on a computer and on a phone", async ({
  browser,
}, testInfo) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `fs-teacher-${run}@example.com`);
  await teacher.setViewportSize({ width: 1280, height: 800 });
  await startLesson(teacher);
  await expect(teacher).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  const student = await phone(browser, `fs-student-${run}@example.com`);
  await student.goto(new URL(teacher.url()).pathname);
  await signIn(student, `fs-student-${run}@example.com`);
  await joinCall(student);
  for (const page of [teacher, student])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });

  // A computer: the browser's own full screen, on the call (video and controls) only.
  const button = teacher.getByTestId("live-full-screen");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await button.click();
  await expect(teacher.getByTestId("live-call")).toHaveAttribute(
    "data-full-screen",
    "native",
  );
  expect(
    await teacher.evaluate(() =>
      document.fullscreenElement?.getAttribute("data-testid"),
    ),
  ).toBe("live-call");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  for (const name of ["Mute", "Camera off", "End lesson", "Exit full screen"]) {
    expect(
      await onScreen(
        teacher,
        teacher.getByRole("button", { name, exact: true }),
      ),
      name,
    ).toBe(true);
  }
  await expect.poll(() => remotePlaying(teacher)).toBe(true);
  await teacher.screenshot({
    path: testInfo.outputPath("full-screen-1280.png"),
  });
  await teacher.getByTestId("live-exit-full-screen").click();
  await expect(teacher.getByTestId("live-call")).toHaveAttribute(
    "data-full-screen",
    "off",
  );
  expect(await teacher.evaluate(() => document.fullscreenElement)).toBeNull();
  await expect(button).toHaveAttribute("aria-pressed", "false");

  // A phone that can't make the page full screen: the call fills the window instead, controls included.
  await student.getByTestId("live-full-screen").click();
  const call = student.getByTestId("live-call");
  await expect(call).toHaveAttribute("data-full-screen", "fill");
  expect(await call.boundingBox()).toEqual({
    x: 0,
    y: 0,
    width: 390,
    height: 844,
  });
  for (const name of ["Mute", "Camera off", "Leave", "Exit full screen"]) {
    expect(
      await onScreen(
        student,
        student.getByRole("button", { name, exact: true }),
      ),
      name,
    ).toBe(true);
  }
  await expect.poll(() => remotePlaying(student)).toBe(true);
  await student.screenshot({
    path: testInfo.outputPath("full-screen-390.png"),
  });
  await student.keyboard.press("Escape");
  await expect(call).toHaveAttribute("data-full-screen", "off");
  await student.getByTestId("live-full-screen").click();
  await student.getByTestId("live-exit-full-screen").click();
  await expect(call).toHaveAttribute("data-full-screen", "off");

  // Ending the lesson from full screen leaves it.
  await teacher.getByTestId("live-full-screen").click();
  await expect(teacher.getByTestId("live-call")).toHaveAttribute(
    "data-full-screen",
    "native",
  );
  await teacher.getByTestId("live-end").click();
  await expect(teacher.getByText("This lesson has ended.")).toBeVisible();
  expect(await teacher.evaluate(() => document.fullscreenElement)).toBeNull();
});

test("a third person can't take a full lesson", async ({ browser }) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `host-${run}@example.com`);
  const student = await signedIn(browser, `guest-${run}@example.com`);
  const other = await signedIn(browser, `other-${run}@example.com`);

  await startLesson(teacher);
  await expect(teacher).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
  const path = new URL(teacher.url()).pathname;
  await student.goto(path);
  await joinCall(student);
  await expect(student.getByTestId("live-status")).toBeVisible();
  await other.goto(path);
  await expect(other.getByRole("alert")).toContainText(
    "already has two people",
  );
});

/** The same fake camera and microphone set-up as playwright.live.config.ts, for a second kind of browser. */
const engines = {
  chromium: () =>
    chromium.launch({
      args: [
        CHROMIUM_MUTE,
        "--autoplay-policy=no-user-gesture-required",
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
      ],
    }),
  firefox: () =>
    firefox.launch({
      firefoxUserPrefs: {
        "media.navigator.streams.fake": true,
        "media.navigator.permission.disabled": true,
        "media.autoplay.default": 0,
        "media.autoplay.blocking_policy": 0,
        ...FIREFOX_MUTE,
      },
    }),
  webkit: () => webkit.launch(),
};

for (const [hostEngine, guestEngine] of [
  ["chromium", "webkit"],
  ["webkit", "firefox"],
  ["firefox", "chromium"],
] as const) {
  test(`a lesson connects between ${hostEngine} (host) and ${guestEngine} (guest)`, async ({
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium",
      "Mixed pairs launch their own browsers; once is enough.",
    );
    const run = Date.now();
    const [hostBrowser, guestBrowser] = await Promise.all([
      engines[hostEngine](),
      engines[guestEngine](),
    ]);
    try {
      const host = await signedIn(
        hostBrowser,
        `${hostEngine}-host-${run}@example.com`,
      );
      await startLesson(host);
      await expect(host).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
      const guest = await person(
        guestBrowser,
        `${guestEngine}-guest-${run}@example.com`,
      );
      await guest.goto(host.url());
      await signIn(guest, `${guestEngine}-guest-${run}@example.com`);
      await joinCall(guest);
      for (const page of [host, guest]) {
        await expect(page.getByTestId("live-status")).toContainText(
          "Connected",
          { timeout: 30_000 },
        );
        await expect
          .poll(() => remotePlaying(page), { timeout: 15_000 })
          .toBe(true);
      }
      // Sound both ways too: the other person's audio arrives with music-mode bitrate.
      for (const page of [host, guest])
        await expect(page.getByTestId("live-status")).toContainText(
          /audio \d+ kbps/,
          { timeout: 15_000 },
        );
    } finally {
      await Promise.all([hostBrowser.close(), guestBrowser.close()]);
    }
  });
}

/** Keep each page's peer connections reachable from the test (window.__peers). */
async function trackPeers(page: Page) {
  await page.addInitScript(() => {
    const Native = window.RTCPeerConnection;
    const peers: RTCPeerConnection[] = [];
    (window as unknown as { __peers: RTCPeerConnection[] }).__peers = peers;
    window.RTCPeerConnection = class extends Native {
      constructor(config?: RTCConfiguration) {
        super(config);
        peers.push(this);
      }
    } as typeof RTCPeerConnection;
  });
}

async function connectedPair(browser: Browser, name: string) {
  const run = Date.now();
  const teacher = await signedIn(browser, `${name}-teacher-${run}@example.com`);
  const student = await person(browser, `${name}-student-${run}@example.com`);
  await trackPeers(teacher);
  await trackPeers(student);
  await teacher.reload();
  await startLesson(teacher);
  await expect(teacher.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );
  await student.goto(new URL(teacher.url()).pathname);
  await signIn(student, `${name}-student-${run}@example.com`);
  await joinCall(student);
  for (const page of [teacher, student])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
  return { teacher, student, run };
}

test("when the other person leaves, the call waits for them instead of reporting a network fault", async ({
  browser,
}) => {
  const { teacher, student, run } = await connectedPair(browser, "leave");
  await student.getByTestId("live-end").click();
  await expect(student.getByText("You left the lesson.")).toBeVisible();
  // Said straight away (not after the 30-second network timeout), and no relay is offered.
  await expect(teacher.getByTestId("live-status")).toContainText(
    `leave-student-${run}`,
    { timeout: 5_000 },
  );
  await expect(teacher.getByTestId("live-status")).toContainText("left");
  await expect(teacher.getByTestId("relay-offer")).toHaveCount(0);
  // Rejoining brings the call back.
  await student.getByRole("button", { name: "Rejoin" }).click();
  for (const page of [teacher, student])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
});

/** What this side sends now: whether its microphone and its camera are on, on the wire. */
const sending = (page: Page) =>
  page.evaluate(() => {
    const peer = (
      window as unknown as { __peers: RTCPeerConnection[] }
    ).__peers.at(-1);
    const on = (kind: string) =>
      peer?.getSenders().find((sender) => sender.track?.kind === kind)?.track
        ?.enabled;
    return { microphone: on("audio"), camera: on("video") };
  });

test("a reload keeps the microphone and the camera off, for both people", async ({
  browser,
}) => {
  const { teacher, student } = await connectedPair(browser, "stay-off");
  await student.getByTestId("live-mute").click();
  await student.getByRole("button", { name: "Camera off" }).click();
  await teacher.getByRole("button", { name: "Camera off" }).click();
  for (const page of [student, teacher]) {
    await page.reload();
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
  }
  await expect(student.getByTestId("live-mute")).toHaveText("Unmute");
  await expect(
    student.getByRole("button", { name: "Camera on" }),
  ).toBeVisible();
  await expect
    .poll(() => sending(student))
    .toEqual({ microphone: false, camera: false });
  // Only what was off: the teacher's microphone is still on.
  await expect(teacher.getByTestId("live-mute")).toHaveText("Mute");
  await expect
    .poll(() => sending(teacher))
    .toEqual({ microphone: true, camera: false });
  // Turned on again, a reload keeps that too.
  await student.getByTestId("live-mute").click();
  await student.getByRole("button", { name: "Camera on" }).click();
  await student.reload();
  await expect(student.getByTestId("live-status")).toContainText("Connected", {
    timeout: 30_000,
  });
  await expect
    .poll(() => sending(student))
    .toEqual({ microphone: true, camera: true });
});

test("after Leave, opening the lesson again asks for the sound check and Join", async ({
  browser,
}) => {
  const { teacher, student } = await connectedPair(browser, "leave-open");
  const lesson = new URL(teacher.url()).pathname;
  await student.getByTestId("live-end").click();
  await expect(student.getByText("You left the lesson.")).toBeVisible();
  await student.reload();
  await expect(student.getByTestId("live-precall")).toBeVisible();
  await expect(teacher.getByTestId("live-status")).not.toContainText(
    "Connected",
  );
  // From the list, in the same tab, as well.
  await student.goto("/live");
  await student.locator(`a[href="${lesson}"]`).first().click();
  await expect(student.getByTestId("live-precall")).toBeVisible();
  await joinCall(student);
  for (const page of [teacher, student])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
});

/** No camera until `__plugCamera()`: asking for one fails, as on a computer without one. */
async function withoutCamera(page: Page) {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    const open = media.getUserMedia.bind(media);
    let camera = false;
    (window as unknown as { __plugCamera: () => void }).__plugCamera = () => {
      camera = true;
    };
    media.getUserMedia = (want) =>
      want?.video && !camera
        ? Promise.reject(new DOMException("No camera", "NotFoundError"))
        : open(want);
  });
}

const plugCamera = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __plugCamera: () => void }).__plugCamera(),
  );

/** The kinds of track in what this page plays of the other person. */
const remoteKinds = (page: Page) =>
  page
    .getByTestId("remote-video")
    .evaluate((video: HTMLVideoElement) =>
      ((video.srcObject as MediaStream | null)?.getTracks() ?? [])
        .map((track) => track.kind)
        .sort(),
    );

for (const missing of ["host", "guest"] as const) {
  test(`a ${missing} without a camera sees the other person, and can add a camera during the call`, async ({
    browser,
  }) => {
    const run = Date.now();
    const host = await signedIn(browser, `nocam-host-${run}@example.com`);
    const guest = await person(browser, `nocam-guest-${run}@example.com`);
    const [without, other] = missing === "host" ? [host, guest] : [guest, host];
    await withoutCamera(without);
    await trackPeers(without);
    await host.reload();
    await startLesson(host);
    await expect(host).toHaveURL(/\/live\/[A-Za-z0-9]{20}$/);
    await guest.goto(new URL(host.url()).pathname);
    await signIn(guest, `nocam-guest-${run}@example.com`);
    await joinCall(guest);
    for (const page of [host, guest])
      await expect(page.getByTestId("live-status")).toContainText("Connected", {
        timeout: 30_000,
      });
    await expect
      .poll(() => remotePlaying(without), { timeout: 15_000 })
      .toBe(true);
    await expect(other.getByTestId("live-no-picture")).toContainText(
      "has no camera on",
    );
    expect(await remoteKinds(other)).toEqual(["audio"]);

    // A camera is plugged in: its picture joins the sound, on the same connection.
    await plugCamera(without);
    await without.getByRole("button", { name: "Camera on" }).click();
    await expect
      .poll(() => remotePlaying(other), { timeout: 15_000 })
      .toBe(true);
    await expect(other.getByTestId("live-no-picture")).toHaveCount(0);
    expect(await remoteKinds(other)).toEqual(["audio", "video"]);
    expect(await remotePlaying(without)).toBe(true);
    expect(
      await without.evaluate(
        () =>
          (window as unknown as { __peers: RTCPeerConnection[] }).__peers
            .length,
      ),
    ).toBe(1);
  });
}

test("a dropped connection is repaired in place with an ICE restart", async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "One engine is enough for the signalling path.",
  );
  const { teacher, student } = await connectedPair(browser, "restart");
  const ufrag = () =>
    teacher.evaluate(
      () =>
        /a=ice-ufrag:(\S+)/.exec(
          (window as unknown as { __peers: RTCPeerConnection[] }).__peers.at(
            -1,
          )!.localDescription!.sdp,
        )?.[1],
    );
  const before = await ufrag();
  // Make the host's connection report "failed", as it would after the network dropped for a while.
  await teacher.evaluate(() => {
    const peer = (
      window as unknown as { __peers: RTCPeerConnection[] }
    ).__peers.at(-1)!;
    Object.defineProperty(peer, "connectionState", {
      get: () => "failed",
      configurable: true,
    });
    peer.onconnectionstatechange?.(new Event("connectionstatechange"));
  });
  await expect(teacher.getByTestId("live-status")).toContainText(
    "Reconnecting",
  );
  // The host sends a fresh offer with new ICE credentials, and the guest answers it on the same connection.
  await expect.poll(ufrag, { timeout: 15_000 }).not.toBe(before);
  await expect
    .poll(
      () =>
        teacher.evaluate(
          () =>
            (window as unknown as { __peers: RTCPeerConnection[] }).__peers.at(
              -1,
            )!.signalingState,
        ),
      { timeout: 15_000 },
    )
    .toBe("stable");
  expect(
    await student.evaluate(
      () =>
        (window as unknown as { __peers: RTCPeerConnection[] }).__peers.length,
    ),
  ).toBe(1);
  await teacher.evaluate(() => {
    const peer = (
      window as unknown as { __peers: RTCPeerConnection[] }
    ).__peers.at(-1)!;
    delete (peer as unknown as Record<string, unknown>).connectionState;
    peer.onconnectionstatechange?.(new Event("connectionstatechange"));
  });
  await expect(teacher.getByTestId("live-status")).toContainText("Connected");
  await expect
    .poll(() => remotePlaying(student), { timeout: 15_000 })
    .toBe(true);
});

test("devices, the mute key and the shared click's tempo change", async ({
  browser,
  browserName,
}) => {
  const { teacher, student } = await connectedPair(browser, "controls");
  // M mutes and unmutes (not while typing in a field).
  await teacher.keyboard.press("m");
  await expect(teacher.getByTestId("live-mute")).toHaveText("Unmute");
  await teacher.keyboard.press("m");
  await expect(teacher.getByTestId("live-mute")).toHaveText("Mute");
  // The microphone can be chosen (an audio interface is often not the default).
  await teacher.getByTestId("live-settings").locator("summary").click();
  if (browserName === "chromium") {
    const mic = teacher.getByLabel("Microphone");
    await expect(mic).toBeVisible();
    const option = await mic.locator("option").nth(1).getAttribute("value");
    if (option) {
      await mic.selectOption(option);
      await expect(teacher.getByTestId("live-status")).toContainText(
        "Connected",
      );
    }
  }
  // The click starts for both, shows its beat, and follows a tempo change without stopping.
  await expect(
    student.getByText("Each side plays its own click at the same moment"),
  ).toBeVisible();
  await teacher.getByRole("button", { name: "Start click for both" }).click();
  for (const page of [teacher, student])
    await expect(
      page.getByRole("button", { name: "Stop click" }),
    ).toBeVisible();
  await teacher.getByLabel("Metronome tempo in BPM").fill("120");
  await expect(
    student.getByRole("button", { name: "Stop click" }),
  ).toBeVisible();
  await teacher.getByRole("button", { name: "Stop click" }).click();
  await expect(
    student.getByRole("button", { name: "Start click for both" }),
  ).toBeVisible();
});

/** How many pieces of a recording this browser has kept so far (services/lessons/recordings.ts). */
const savedPieces = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open("practice-lab-recordings");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const db = opening.result;
          const count = db.transaction("chunks").objectStore("chunks").count();
          count.onerror = () => reject(count.error);
          count.onsuccess = () => {
            db.close();
            resolve(count.result);
          };
        };
      }),
  );

/** Plays a video file in the page: its picture's size, how far it got, and how long and loud its sound is. */
async function playVideo(page: Page, path: string) {
  await page.evaluate(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.id = "test-video";
    document.body.append(input);
  });
  await page.locator("#test-video").setInputFiles(path);
  return page.evaluate(async () => {
    const input = document.querySelector<HTMLInputElement>("#test-video")!;
    const file = input.files![0]!;
    input.remove();
    const video = document.createElement("video");
    video.muted = true;
    video.src = URL.createObjectURL(file);
    await video.play();
    const until = performance.now() + 15_000;
    while (video.currentTime < 2 && performance.now() < until)
      await new Promise((resolve) => setTimeout(resolve, 100));
    const played = video.currentTime;
    const { videoWidth: width, videoHeight: height } = video;
    video.pause();
    URL.revokeObjectURL(video.src);
    const sound = await new OfflineAudioContext(1, 1, 48_000).decodeAudioData(
      await file.arrayBuffer(),
    );
    let peak = 0;
    for (const sample of sound.getChannelData(0))
      peak = Math.max(peak, Math.abs(sample));
    return { width, height, played, seconds: sound.duration, peak };
  });
}

test("recording in the browser saves pieces as it goes, with the click, and downloads one video", async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "MediaRecorder formats differ; Chromium covers the shared audio and frame clock.",
  );
  const { teacher } = await connectedPair(browser, "record");
  await teacher.getByRole("button", { name: "Start click for both" }).click();
  // One press starts it.
  await teacher.getByTestId("record-browser").click();
  await expect(teacher.getByTestId("recording-status")).toBeVisible();
  // A piece is saved every 4 seconds while recording, not all at the end.
  for (const pieces of [1, 2, 3])
    await expect
      .poll(() => savedPieces(teacher), { timeout: 8_000, intervals: [250] })
      .toBeGreaterThanOrEqual(pieces);
  await expect(teacher.getByTestId("recording-status")).not.toContainText(
    " 0 MB",
  );
  const download = teacher.waitForEvent("download");
  await teacher.getByRole("button", { name: "Stop recording" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.webm$/);
  // The pieces make one video that plays, as long as what was recorded, with sound in it.
  const video = await playVideo(teacher, (await file.path())!);
  expect(video).toMatchObject({ width: 1280, height: 720 });
  expect(video.played).toBeGreaterThanOrEqual(2);
  expect(video.seconds).toBeGreaterThan(10);
  expect(video.peak).toBeGreaterThan(0.01);
  // The metronome keeps going on the shared audio context after the recording lets go of it.
  await expect(
    teacher.getByRole("button", { name: "Stop click" }),
  ).toBeVisible();
});

test("the pre-call check shows your level and devices, and nobody is called until you join", async ({
  browser,
  browserName,
}) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `check-teacher-${run}@example.com`);
  await startLesson(teacher);
  const student = await person(browser, `check-student-${run}@example.com`);
  await student.goto(new URL(teacher.url()).pathname);
  await signIn(student, `check-student-${run}@example.com`);
  const check = student.getByTestId("live-precall");
  await expect(check).toContainText(`check-teacher-${run} has already joined.`);
  await expect(
    check.getByRole("checkbox", { name: /Music mode/ }),
  ).toBeChecked();
  if (browserName === "chromium")
    await expect(check.getByLabel("Microphone")).toBeVisible();
  // The preview is live: the student's own camera plays.
  await expect
    .poll(() =>
      check
        .locator("video")
        .evaluate((v: HTMLVideoElement) => v.videoWidth > 0),
    )
    .toBe(true);
  // Still checking: the teacher isn't offered a call yet.
  await teacher.waitForTimeout(1500);
  await expect(teacher.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );
  await joinCall(student);
  for (const page of [teacher, student])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
  // A reload goes straight back into the call.
  await student.reload();
  await expect(student.getByTestId("live-precall")).toHaveCount(0);
  for (const page of [teacher, student])
    await expect(page.getByTestId("live-status")).toContainText("Connected", {
      timeout: 30_000,
    });
});

test("talking while muted says you're muted, and unmuting from the hint works", async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "The steady test tone is fed through Chromium's getUserMedia.",
  );
  const run = Date.now();
  const teacher = await signedIn(browser, `mute-teacher-${run}@example.com`);
  // A steady tone instead of the fake microphone's short beeps, so the microphone is plainly "in use".
  await teacher.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints);
      if (!constraints?.audio) return stream;
      const context = new AudioContext();
      const osc = context.createOscillator();
      const gain = context.createGain();
      gain.gain.value = 0.5;
      const out = context.createMediaStreamDestination();
      osc.connect(gain).connect(out);
      osc.start();
      for (const track of stream.getAudioTracks()) {
        stream.removeTrack(track);
        track.stop();
      }
      stream.addTrack(out.stream.getAudioTracks()[0]!);
      return stream;
    };
  });
  await teacher.reload();
  await startLesson(teacher);
  await expect(teacher.getByTestId("live-status")).toContainText(
    "Waiting for the other person",
  );
  await expect(teacher.getByTestId("live-muted-hint")).toHaveCount(0);
  await teacher.keyboard.press("m");
  await expect(teacher.getByTestId("live-muted-hint")).toBeVisible({
    timeout: 5_000,
  });
  await teacher
    .getByTestId("live-muted-hint")
    .getByRole("button", { name: /Unmute/ })
    .click();
  await expect(teacher.getByTestId("live-mute")).toHaveText("Mute");
  await expect(teacher.getByTestId("live-muted-hint")).toHaveCount(0);
});

test("smoother sound holds the other person's audio and video back a little", async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName === "webkit",
    "Safari has no jitterBufferTarget, so the setting isn't shown there.",
  );
  const { teacher } = await connectedPair(browser, "smooth");
  await teacher.getByTestId("live-settings").locator("summary").click();
  const box = teacher.getByTestId("live-smooth");
  await expect(box).not.toBeChecked();
  const targets = () =>
    teacher.evaluate(() =>
      (window as unknown as { __peers: RTCPeerConnection[] }).__peers
        .at(-1)!
        .getReceivers()
        .map(
          (r) =>
            (r as RTCRtpReceiver & { jitterBufferTarget: number | null })
              .jitterBufferTarget,
        ),
    );
  await box.check();
  await expect.poll(targets).toEqual([200, 200]);
  // Kept for the next lesson on this device.
  await teacher.reload();
  await expect(teacher.getByTestId("live-status")).toContainText("Connected", {
    timeout: 30_000,
  });
  await teacher.getByTestId("live-settings").locator("summary").click();
  await expect(teacher.getByTestId("live-smooth")).toBeChecked();
  await expect.poll(targets, { timeout: 15_000 }).toEqual([200, 200]);
  await teacher.getByTestId("live-smooth").uncheck();
  await expect.poll(targets).not.toEqual([200, 200]);
});

test("the call follows you around the site in a window you can move, and comes back to its page", async ({
  browser,
}) => {
  const { teacher, student, run } = await connectedPair(browser, "float");
  const peers = () =>
    teacher.evaluate(() =>
      (window as unknown as { __peers: RTCPeerConnection[] }).__peers.map(
        (p) => p.connectionState,
      ),
    );
  const lessonUrl = teacher.url();

  // Going to another page in the app keeps the call: the same connection, now in a small window.
  await teacher
    .getByRole("link", { name: "Community", exact: true })
    .first()
    .click();
  await expect(teacher).toHaveURL(/\/community$/);
  const float = teacher.getByTestId("live-float");
  await expect(float).toBeVisible();
  await expect(teacher.getByTestId("live-float-status")).toContainText(
    "Connected",
  );
  expect(await peers()).toEqual(["connected"]);
  await expect
    .poll(() => remotePlaying(teacher), { timeout: 15_000 })
    .toBe(true);
  await expect(student.getByTestId("live-status")).toContainText("Connected");

  // Mute from the window; the M key belongs to the page you're on, not the call.
  await teacher.getByTestId("live-float-mute").click();
  await expect(teacher.getByTestId("live-float-mute")).toHaveText("Unmute");
  await teacher.keyboard.press("m");
  await expect(teacher.getByTestId("live-float-mute")).toHaveText("Unmute");

  // Dragged by its bar, it moves, stays on screen and is remembered on the next page.
  const bar = teacher.getByTestId("live-float-bar");
  const before = (await float.boundingBox())!;
  const grab = (await bar.boundingBox())!;
  await teacher.mouse.move(grab.x + 40, grab.y + grab.height / 2);
  await teacher.mouse.down();
  await teacher.mouse.move(grab.x - 300, grab.y - 200, { steps: 8 });
  await teacher.mouse.up();
  const moved = (await float.boundingBox())!;
  expect(moved.x).toBeLessThan(before.x);
  expect(moved.y).toBeLessThan(before.y);
  await teacher.getByRole("link", { name: "Settings" }).first().click();
  await expect(teacher).toHaveURL(/\/settings$/);
  const there = (await float.boundingBox())!;
  expect(Math.round(there.x)).toBe(Math.round(moved.x));
  expect(Math.round(there.y)).toBe(Math.round(moved.y));
  // The arrow keys move it too, and it never goes off the screen.
  await bar.focus();
  for (let i = 0; i < 12; i++) await teacher.keyboard.press("Shift+ArrowUp");
  for (let i = 0; i < 12; i++) await teacher.keyboard.press("Shift+ArrowLeft");
  const corner = (await float.boundingBox())!;
  expect(corner.x).toBeGreaterThanOrEqual(0);
  expect(corner.y).toBeGreaterThanOrEqual(0);
  expect(corner.x).toBeLessThan(moved.x);

  // Folded down to its bar, the sound keeps playing.
  await teacher.getByTestId("live-float-fold").click();
  await expect(teacher.getByTestId("remote-video")).toBeHidden();
  expect(
    await teacher
      .getByTestId("remote-video")
      .evaluate((v: HTMLVideoElement) => !v.paused),
  ).toBe(true);
  await teacher.getByTestId("live-float-fold").click();

  // Back to the lesson: the page again, the same call, still muted, and no window.
  await teacher.getByTestId("live-float-back").click();
  await expect(teacher).toHaveURL(lessonUrl);
  await expect(teacher.getByTestId("live-float")).toHaveCount(0);
  await expect(teacher.getByTestId("live-status")).toContainText("Connected");
  await expect(teacher.getByTestId("live-mute")).toHaveText("Unmute");
  expect(await peers()).toEqual(["connected"]);
  await expect
    .poll(() => remotePlaying(teacher), { timeout: 15_000 })
    .toBe(true);

  // The guest browses away and leaves from the window; the host hears they left, and the window says so.
  await student
    .getByRole("link", { name: "Community", exact: true })
    .first()
    .click();
  await expect(student.getByTestId("live-float")).toBeVisible();
  await student.getByTestId("live-float-end").click();
  await expect(student.getByTestId("live-float-ended")).toContainText(
    "You left the lesson.",
  );
  await expect(teacher.getByTestId("live-status")).toContainText(
    `float-student-${run}`,
    { timeout: 5_000 },
  );
  await student.getByTestId("live-float-close").click();
  await expect(student.getByTestId("live-float")).toHaveCount(0);
});

test("leaving the page before joining doesn't keep a window or the camera", async ({
  browser,
}) => {
  const run = Date.now();
  const teacher = await signedIn(browser, `precall-away-${run}@example.com`);
  await teacher.getByTestId("live-start").click();
  await expect(teacher.getByTestId("live-precall")).toBeVisible();
  await teacher
    .getByRole("link", { name: "Community", exact: true })
    .first()
    .click();
  await expect(teacher).toHaveURL(/\/community$/);
  await expect(teacher.getByTestId("live-float")).toHaveCount(0);
});
