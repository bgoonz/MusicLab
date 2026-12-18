import { expect, test, type Locator, type CDPSession } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

test("template buttons follow the visible catalog, wrap and stay on the same kind of page", async ({
  page,
}) => {
  await page.goto("/templates");
  const cards = page
    .getByTestId("all-templates")
    .locator('a[href^="/practice/"]');
  await expect(cards.first()).toBeVisible();
  const paths = await cards.evaluateAll((links) =>
    links.map((link) => link.getAttribute("href")!),
  );
  await cards.first().click();
  const previous = page.getByTestId("previous-tool");
  const next = page.getByTestId("next-tool");
  await expect(previous).toHaveAttribute("href", paths.at(-1)!);
  await expect(next).toHaveAttribute("href", paths[1]!);
  await next.click();
  await expect(page).toHaveURL(paths[1]!);
  await previous.click();
  await expect(page).toHaveURL(paths[0]!);
  await page.goto("/templates/standard-metronome");
  await expect(next).toHaveAttribute("href", /^\/templates\//);
  await next.click();
  await expect(previous).toHaveAttribute(
    "href",
    "/templates/standard-metronome",
  );
});

test("saved tools and Community tools stay in their own lists", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  const published: string[] = [];
  for (const id of ["nav-first", "nav-second"]) {
    await runTool(
      page,
      toolFile(id, "<p>Practice</p>", { description: "Navigation check" }),
    );
    await page.goto("/t/" + id);
    await page.getByTestId("tool-menu").click();
    await page.getByTestId("menu-publish").click();
    await page.getByTestId("publish-name").fill("Sam");
    await page.getByTestId("confirm-publish").click();
    published.push(
      (await page.getByTestId("view-published").getAttribute("href"))!,
    );
  }
  await page.getByTestId("next-tool").click();
  await expect(page).toHaveURL("/t/nav-first");
  await page.goto(published[0]!);
  await page.getByTestId("previous-tool").click();
  await expect(page).toHaveURL(published[1]!);
  await expect(page.getByTestId("community-title")).toHaveText("nav-second");
});

// Trusted touches reach the cross-origin frame through Chromium's normal input routing.
async function swipe(
  session: CDPSession,
  target: Locator,
  dx: number,
  dy = 0,
  hold = 0,
) {
  // Give Chromium time to route the next gesture back into the cross-origin frame after a fling.
  await new Promise((resolve) => setTimeout(resolve, 650));
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const x = dx < 0 ? 300 : 90;
  const y = Math.round(box.y + box.height / 2);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  if (hold) await new Promise((resolve) => setTimeout(resolve, hold));
  for (let n = 1; n <= 4; n++)
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + (dx * n) / 4, y: y + (dy * n) / 4 }],
    });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

test.describe("phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("only a firm horizontal swipe changes tools, in the frame and on the page", async ({
    page,
  }) => {
    for (const id of ["nav-a", "nav-b", "nav-c"])
      await runTool(
        page,
        toolFile(
          id,
          '<div id="space" style="height:140px">Swipe here</div><input type="range" style="width:100%">',
        ),
      );
    await page.goto("/t/nav-b");
    const space = toolFrame(page).locator("#space");
    await expect(space).toBeVisible();
    await expect(page.getByTestId("next-tool")).toHaveAttribute(
      "href",
      "/t/nav-a",
    );
    await expect(page.getByTestId("previous-tool")).toHaveAttribute(
      "href",
      "/t/nav-c",
    );
    const session = await page.context().newCDPSession(page);
    await expect(page.getByTestId("next-tool")).toBeVisible();

    await swipe(session, space, -55);
    await swipe(session, space, -195, 0, 510);
    await swipe(session, toolFrame(page).locator("input"), -195);
    await expect(toolFrame(page).locator("input")).not.toHaveValue("50");
    await swipe(session, space, -120, -110);
    await expect(page).toHaveURL("/t/nav-b");
    await swipe(session, space, -200);
    await expect(page).toHaveURL("/t/nav-a");
    await expect(page.getByTestId("tool-title")).toHaveText("nav-a");
    await swipe(
      session,
      page.getByTestId("tool-about-section").locator("h2").first(),
      200,
    );
    await expect(page).toHaveURL("/t/nav-b");
    await session.detach();
    await expect(page.getByTestId("tool-title")).toHaveText("nav-b");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});
