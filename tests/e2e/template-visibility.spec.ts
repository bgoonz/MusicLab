import { expect, test } from "@playwright/test";
import {
  ENABLE_TAB_RIFF_TRAINER,
  TAB_RIFF_TRAINER_COMMUNITY_ID,
} from "../../templates/feature-flags";

test("the unfinished riff trainer cannot be discovered or opened with the feature off", async ({
  page,
}) => {
  test.skip(ENABLE_TAB_RIFF_TRAINER, "This test checks the default-off build");

  await page.goto("/templates");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /templates/i,
  );
  await expect(page.getByRole("link", { name: /riff trainer/i })).toHaveCount(
    0,
  );

  for (const [path, heading] of [
    ["/practice/guitar-tab-riff-trainer", "Not found"],
    ["/templates/tab-riff-trainer", "Tool not found"],
    ["/templates/tab-riff-trainer/edit", "Tool not found"],
    [`/community/${TAB_RIFF_TRAINER_COMMUNITY_ID}`, "Not found"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.locator("iframe")).toHaveCount(0);
  }
});
