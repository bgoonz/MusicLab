import { readFileSync } from "node:fs";
import { parseToolFile } from "@practice-lab/protocol";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { runTool, toolFile } from "./helpers";

test("Your tools downloads every tool as one zip, including tools hidden by search", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("bulk-one-aaa111", "<p>One</p>", { title: "Bulk One" }),
  );
  await runTool(
    page,
    toolFile("bulk-two-bbb222", "<p>Two</p>", { title: "Bulk Two" }),
  );
  await page.goto("/tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your tools",
  );
  await page.getByTestId("tools-search").fill("Bulk One");
  await expect(page.getByTestId("tool-card")).toHaveCount(1);

  const pending = page.waitForEvent("download");
  await page.getByTestId("export-all-tools").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("practice-lab-tools.zip");

  const files = unzipSync(new Uint8Array(readFileSync(await download.path())));
  const names = Object.keys(files).sort();
  expect(names).toEqual(["Bulk One.html", "Bulk Two.html"]);
  expect(
    parseToolFile(new TextDecoder().decode(files["Bulk One.html"]!)).manifest
      .title,
  ).toBe("Bulk One");
  expect(
    parseToolFile(new TextDecoder().decode(files["Bulk Two.html"]!)).manifest
      .title,
  ).toBe("Bulk Two");
});

test("Your tools hides Export all when the library is empty", async ({
  page,
}) => {
  await page.goto("/tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your tools",
  );
  await expect(
    page.getByText("Tools you build, customize or import"),
  ).toBeVisible();
  await expect(page.getByTestId("export-all-tools")).toHaveCount(0);
});
