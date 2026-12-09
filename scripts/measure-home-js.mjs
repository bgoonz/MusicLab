// Measure a synthetic Firebase-configured Vite production build without contacting any service.
import { readFile, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { chromium } from "@playwright/test";

const dist = resolve("apps/web/dist");
const origin = "https://test.invalid";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const scripts = new Set();
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = resolve(
      dist,
      "." +
        (url.pathname === "/"
          ? "/index.html"
          : decodeURIComponent(url.pathname)),
    );
    if (
      !file.startsWith(dist + sep) ||
      !(await stat(file).catch(() => null))?.isFile()
    )
      return route.abort();
    if (file.endsWith(".js")) scripts.add(file);
    await route.fulfill({ path: file });
  });
  await page.goto(origin + "/?utm_source=test");
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.waitForTimeout(8000); // Includes the three-second idle callback timeout.
  let bytes = 0;
  for (const file of scripts) {
    const size = brotliCompressSync(await readFile(file)).length;
    console.log(size, file.slice(dist.length));
    bytes += size;
  }
  console.log(bytes, "Brotli bytes,", (bytes / 1024).toFixed(1), "KiB");
} finally {
  await browser.close();
}
