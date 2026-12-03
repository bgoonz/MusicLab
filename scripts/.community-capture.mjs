// Temporary: seed a few published tools and ratings, then screenshot the Community pages.
import { chromium } from "@playwright/test";
const [base, out, tag] = process.argv.slice(2);
const tools = [
  ["swing-feel-abc123", "Swing Feel Trainer", "Set the swing from straight eighths to a hard shuffle and play along. A clap after each phrase tells you whether you were rushing or dragging.", "Rhythm", "drums and percussion", "intermediate", "Theo"],
  ["interval-ladder-abc123", "Interval Ladder", "Hear two notes and name the interval. Starts with seconds and thirds, then adds wider ones as you get them right.", "Ear training", "", "beginner", "Maya"],
  ["bass-clef-cards-abc123", "Bass Clef Flashcards", "One note at a time on the bass staff, against the clock. Misses come back more often until you know them.", "Sight-reading", "bass", "beginner", "Inès"],
  ["polyrhythm-grid-abc123", "Polyrhythm Grid With Independent Hands And A Very Long Name To Test Wrapping", "Tap 3 against 2 or 4 against 3 with each hand on its own key. The grid lights up where your taps land.", "Rhythm", "", "advanced", "Sam"],
];
const browser = await chromium.launch();
const sizes = process.argv[5] ? process.argv[5].split(",").map((w) => [Number(w), 900, `-${w}`]) : [[1440, 900, ""], [390, 844, "-mobile"]];
const check = () => {
  const vw = document.documentElement.clientWidth; const out = [];
  if (document.documentElement.scrollWidth > vw + 1) out.push(`PAGE sideways ${document.documentElement.scrollWidth - vw}px`);
  for (const el of document.querySelectorAll(".app-main *")) {
    const cs = getComputedStyle(el); if (cs.display === "none" || el.closest("svg") || el.tagName === "OPTION" || el.closest(".sr-only")) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const label = `${el.tagName.toLowerCase()}.${[...el.classList].join(".").slice(0, 40)} "${(el.innerText || "").trim().slice(0, 40)}"`;
    if (r.right > vw + 1) out.push(`off right ${Math.round(r.right - vw)}px ${label}`);
    if (cs.overflowX === "visible" && el.scrollWidth > el.clientWidth + 2 && el.clientWidth && !["INPUT", "TEXTAREA", "SELECT", "IFRAME"].includes(el.tagName)) out.push(`spills ${el.scrollWidth - el.clientWidth}px ${label}`);
  }
  return [...new Set(out)];
};
for (const [w, h, suffix] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => localStorage.setItem("practice-lab:community", "device"));
  const p = await ctx.newPage();
  const person = async () => { await p.evaluate(() => localStorage.setItem("practice-lab:guest-id", `guest-${crypto.randomUUID()}`)); await p.reload(); };
  await p.goto(base + "/");
  for (const [id, title, description, category, instrument, level, name] of tools) {
    await person();
    const manifest = { id, version: 1, sdkVersion: "0", title, description, category };
    // Import a tool file (no sandbox needed), then publish it from its page.
    await p.goto(base + "/");
    await p.getByTestId("import-file").setInputFiles({ name: `${id}.html`, mimeType: "text/html", buffer: Buffer.from(`<script type="application/lab-manifest">${JSON.stringify(manifest)}</script>\n<p>${title}</p>`) });
    await p.waitForURL(/\/t\//);
    await p.getByTestId("publish").click();
    await p.getByTestId("publish-name").fill(name);
    if (instrument) await p.getByTestId("publish-instrument").selectOption(instrument);
    if (level) await p.getByTestId("publish-level").selectOption(level);
    await p.getByTestId("confirm-publish").click();
    await p.getByTestId("view-published").waitFor();
  }
  // Two other people rate the first two.
  for (const [score, text] of [[9, "The rushing/dragging clap is so useful. I set it to 3:2 for ballads."], [8, "Helped me stop flattening my eighths at fast tempos."]]) {
    await person();
    for (const title of ["Swing Feel Trainer", "Interval Ladder"]) {
      await p.goto(base + "/community");
      await p.getByTestId("community-card").filter({ hasText: title }).getByRole("link").first().click();
      await p.getByRole("radio", { name: `${score} out of 10` }).click();
      await p.getByTestId("review-text").fill(text);
      await p.getByTestId("save-review").click();
      await p.waitForTimeout(300);
    }
  }
  await p.goto(base + "/community");
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/${tag}-community${suffix}.png`, fullPage: true });
  console.log(w, "community", JSON.stringify(await p.evaluate(check)));
  await p.getByTestId("community-card").filter({ hasText: "Swing Feel Trainer" }).getByRole("link").first().click();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${tag}-community-tool${suffix}.png`, fullPage: true });
  console.log(w, "tool", JSON.stringify(await p.evaluate(check)));
  await ctx.close();
}
await browser.close();
console.log("done", tag);
