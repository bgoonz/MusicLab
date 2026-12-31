import { expect, test } from "@playwright/test";
import { runTool, toolFile } from "../helpers";

test("Your tools counts and searches tools, and offers a way in when nothing matches", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("count-one-aaa111", "<p>One</p>", { title: "Count One" }),
  );
  await runTool(
    page,
    toolFile("count-two-bbb222", "<p>Two</p>", { title: "Count Two" }),
  );
  await page.goto("/tools");
  await expect(page.getByTestId("tools-count")).toHaveText("2 tools");
  await page.getByTestId("tools-search").fill("One");
  await expect(page.getByTestId("tools-count")).toHaveText("1 of 2");
  await page.getByTestId("tools-search").fill("nothing like this");
  await expect(page.getByText("No matches", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear the search" }).click();
  await expect(page.getByTestId("tool-card")).toHaveCount(2);
});

test("on a phone, a card's open menu takes taps over the card below it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await runTool(
    page,
    toolFile("stack-one-aaa111", "<p>One</p>", { title: "Stack One" }),
  );
  await runTool(
    page,
    toolFile("stack-two-bbb222", "<p>Two</p>", { title: "Stack Two" }),
  );
  await page.goto("/tools");
  const first = page.getByTestId("tool-card").first();
  await first.getByTestId("card-menu").click();
  const del = first.getByTestId("card-delete");
  await expect(del).toBeVisible();
  // The menu reaches over the next card, whose whole-card link must not sit on top of it.
  const box = (await del.boundingBox())!;
  const hit = await page.evaluate(
    ({ x, y }) =>
      document
        .elementFromPoint(x, y)
        ?.closest("[data-testid]")
        ?.getAttribute("data-testid"),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(hit).toBe("card-delete");
  await del.click();
  await expect(page).toHaveURL(/\/tools$/);
});
