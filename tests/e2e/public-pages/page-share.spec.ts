import { expect, test } from "@playwright/test";

test("Share appears on About and stays hidden in Settings", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const share = page.getByRole("button", { name: "Share", exact: true });
  await page.goto("/about");
  await expect(share).toBeInViewport();
  await page.goto("/settings");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
  await expect(share).toHaveCount(0);
});

test("Share offers social links and copy on mobile without native sharing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          sessionStorage.setItem("copied-link", text);
        },
      },
    });
  });
  await page.goto("/about?source=test#intro");
  const share = page.getByRole("button", { name: "Share", exact: true });
  const panel = page.getByRole("group", { name: "Share this page" });
  await expect(panel).toHaveCount(0);
  await share.click();
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(share).toHaveAttribute("aria-expanded", "true");
  const canonical = (await page
    .locator('link[rel="canonical"]')
    .getAttribute("href"))!;
  expect(new URL(canonical).pathname).toBe("/about");
  expect(new URL(canonical).search + new URL(canonical).hash).toBe("");

  for (const [name, host, param] of [
    ["X", "x.com", "url"],
    ["Facebook", "www.facebook.com", "u"],
    ["Reddit", "www.reddit.com", "url"],
    ["LinkedIn", "www.linkedin.com", "url"],
  ] as const) {
    const link = panel.getByRole("link", { name: `Share on ${name}` });
    const destination = new URL((await link.getAttribute("href"))!);
    expect(destination.hostname).toBe(host);
    expect(destination.searchParams.get(param)).toBe(canonical);
    await expect(link).toHaveAttribute("target", "_blank");
  }
  const bluesky = panel.getByRole("link", { name: "Share on Bluesky" });
  expect(
    new URL((await bluesky.getAttribute("href"))!).searchParams.get("text"),
  ).toContain(canonical);

  await panel.getByRole("button", { name: "Copy link" }).click();
  await expect(panel.getByRole("status")).toHaveText("Link copied");
  expect(await page.evaluate(() => sessionStorage.getItem("copied-link"))).toBe(
    canonical,
  );
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(share).toBeFocused();
});
