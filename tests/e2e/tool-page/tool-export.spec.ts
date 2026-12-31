import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parseToolFile } from "../../../packages/protocol/src/index";
import { BASE_CSS } from "../../../packages/sdk/src/ui/styles";
import { standaloneToolDocument } from "../../../apps/web/src/library/export/standalone-document";

const tool = parseToolFile(
  `<script type="application/lab-manifest">{"id":"demo-tool","version":1,"sdkVersion":"0","title":"Demo","description":"A demo.","category":"Metronome"}</script><button id="go">Start</button><script>document.querySelector("#go").textContent = lab.tool.title;</script>`,
);

test("an exported tool shows the site page and runs with the SDK", async ({
  page,
}) => {
  const runtime = readFileSync(
    new URL("../../../apps/web/public/lab-standalone.js", import.meta.url),
    "utf8",
  );
  const pageCss = readFileSync(
    new URL("../../../apps/web/src/global.css", import.meta.url),
    "utf8",
  );
  await page.setContent(
    standaloneToolDocument(tool, runtime, { page: pageCss, sdk: BASE_CSS }),
    { waitUntil: "load" },
  );
  await expect(page.locator("#go")).toHaveText("Demo");
  const look = await page.locator("#go").evaluate((button) => {
    const style = getComputedStyle(button);
    const pageStyle = getComputedStyle(document.documentElement);
    return {
      radius: style.borderRadius,
      background: pageStyle.backgroundColor,
    };
  });
  expect(look.radius).toBe("12px");
  expect(look.background).toBe("rgb(249, 247, 242)");
});

test("an exported tool that writes a page of its own keeps that page's script tags", async ({
  page,
}) => {
  const writes = parseToolFile(
    String.raw`<script type="application/lab-manifest">{"id":"writes-page","version":1,"sdkVersion":"0","title":"Writes","description":"A demo.","category":"Metronome"}</script><p id="out"></p><script>document.querySelector("#out").textContent = "<script>go()<\/script>";</script>`,
  );
  const runtime = readFileSync(
    new URL("../../../apps/web/public/lab-standalone.js", import.meta.url),
    "utf8",
  );
  await page.setContent(
    standaloneToolDocument(writes, runtime, { page: "", sdk: BASE_CSS }),
    { waitUntil: "load" },
  );
  await expect(page.locator("#out")).toHaveText("<script>go()</script>");
});
