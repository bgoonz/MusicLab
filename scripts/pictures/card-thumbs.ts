/**
 * Makes the small card pictures the templates list shows: one 640 px WebP in apps/web/public/social/thumbs
 * for each jpg in apps/web/public/social. The jpgs (1200×630) stay as they are for search and link
 * previews. Run it after adding or replacing a picture:
 *   npm run card-thumbs
 *
 * A thumbnail is redrawn only when it is missing or older than its jpg. practice-art.test.ts fails when a
 * jpg has no thumbnail, so a new picture can't ship blank on the templates list.
 */
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const SOCIAL = join(
  import.meta.dirname,
  "../..",
  "apps",
  "web",
  "public",
  "social",
);
const THUMBS = join(SOCIAL, "thumbs");
/** Cards are about 300 px wide; 640 covers them on a 2× screen. */
const WIDTH = 640;
const QUALITY = 0.78;

const thumbName = (jpg: string) => jpg.replace(/\.jpg$/, ".webp");

mkdirSync(THUMBS, { recursive: true });
const age = (file: string) =>
  statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const pending = readdirSync(SOCIAL)
  .filter((file) => file.endsWith(".jpg"))
  .filter(
    (file) => age(join(THUMBS, thumbName(file))) < age(join(SOCIAL, file)),
  );

if (pending.length === 0) {
  console.log("Card pictures are up to date.");
} else {
  const browser = await chromium.launch({ args: ["--mute-audio"] });
  try {
    const page = await browser.newPage();
    for (const file of pending) {
      const source = `data:image/jpeg;base64,${readFileSync(join(SOCIAL, file)).toString("base64")}`;
      const webp = await page.evaluate(
        async ({ source, width, quality }) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = Math.round(
            (image.naturalHeight * width) / image.naturalWidth,
          );
          const context = canvas.getContext("2d")!;
          context.imageSmoothingQuality = "high";
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/webp", quality);
        },
        { source, width: WIDTH, quality: QUALITY },
      );
      if (!webp.startsWith("data:image/webp"))
        throw new Error(`The browser could not write WebP for ${file}`);
      const bytes = Buffer.from(webp.slice(webp.indexOf(",") + 1), "base64");
      writeFileSync(join(THUMBS, thumbName(file)), bytes);
      console.log(
        `${thumbName(file)}  ${(bytes.length / 1024).toFixed(1)} KiB`,
      );
    }
  } finally {
    await browser.close();
  }
}
