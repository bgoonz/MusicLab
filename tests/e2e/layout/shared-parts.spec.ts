import { expect, test, type Frame, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../helpers";

// The shared tool parts (intuitive-app plan U3, stage A), each proved on one fixture tool: the mode switch,
// the Settings section, the progress row, the Start button with words, lab.answer, Enter for Next and
// Escape for Stop. Templates move onto them in stage B.

const FIXTURE = toolFile(
  "shared-parts",
  `
<lab-mode-switch label="Hear" modes="Intervals, chords:Chords"></lab-mode-switch>
<lab-progress-row stats="score streak best time">
  <p id="history">Last week: 40 answers</p>
</lab-progress-row>
<div class="lab-choices" id="answers"><button>C</button><button>G</button></div>
<p class="lab-feedback" id="feedback"></p>
<div class="lab-row lab-center">
  <lab-play-button kind="start" id="start" escape-stops></lab-play-button>
  <button class="lab-next" id="next" hidden>Next</button>
</div>
<lab-play-button id="old"></lab-play-button>
<lab-settings-section>
  <label>Direction <select id="direction"><option>Up</option><option>Down</option></select></label>
</lab-settings-section>
<script>
  window.events = [];
  const row = document.querySelector("lab-progress-row");
  document.querySelector("lab-mode-switch").addEventListener("change", (e) => events.push("mode " + e.detail.mode));
  document.getElementById("start").addEventListener("toggle", (e) => events.push("start " + e.detail.playing));
  document.getElementById("next").addEventListener("click", () => events.push("next"));
  for (const b of document.querySelectorAll("#answers button"))
    b.addEventListener("click", () => {
      const ok = b.textContent === "C";
      row.answer(ok);
      lab.answer.show(document.getElementById("feedback"), ok, "C");
      document.getElementById("next").hidden = false;
    });
</script>`,
);

async function open(page: Page) {
  await runTool(page, FIXTURE);
  const frame = toolFrame(page);
  await expect(frame.locator("lab-mode-switch button")).toHaveCount(2);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  return { frame, sandbox };
}
const events = (sandbox: Frame) =>
  sandbox.evaluate("events.splice(0)") as Promise<string[]>;

test("the shared parts: mode switch, Settings, progress, Start with words, answers, Enter and Escape", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page);

  // Mode switch: a segmented group, the first mode chosen, a change only for another mode.
  const group = frame.getByRole("group", { name: "Hear" });
  await expect(group).toHaveClass(/lab-segmented/);
  await expect(group.getByRole("button", { name: "Intervals" })).toHaveAttribute("aria-pressed", "true");
  await group.getByRole("button", { name: "Intervals" }).click();
  await group.getByRole("button", { name: "Chords" }).click();
  await expect(group.getByRole("button", { name: "Chords" })).toHaveAttribute("aria-pressed", "true");
  await expect(group.getByRole("button", { name: "Intervals" })).toHaveAttribute("aria-pressed", "false");
  expect(await sandbox.evaluate('document.querySelector("lab-mode-switch").value')).toBe("chords");
  expect(await events(sandbox)).toEqual(["mode chords"]);

  // Settings: one closed card named Settings, the phone panel's details#advanced, its controls in a grid.
  const settings = frame.locator("details#advanced");
  await expect(settings).toHaveCount(1);
  await expect(settings.locator("summary")).toHaveText("Settings");
  await expect(settings).not.toHaveAttribute("open", "");
  await expect(settings.locator(".lab-settings select#direction")).toBeAttached();
  await expect(frame.locator("#direction")).toBeHidden();
  await settings.locator("summary").click();
  await expect(frame.locator("#direction")).toBeVisible();

  // Progress row: Score, Streak, Best and the tool's own stat; the rest folded under "Your progress".
  const stats = frame.locator("lab-progress-row .lab-stats > div");
  await expect(stats.locator(".lab-label")).toHaveText(["Score", "Streak", "Best", "time"]);
  await expect(stats.locator("strong")).toHaveText(["0 / 0", "0", "0", "–"]);
  const yours = frame.locator("details.lab-your-progress");
  await expect(yours.locator("summary")).toHaveText("Your progress");
  await expect(frame.locator("#history")).toBeHidden();

  // Start with words: "Start" beside the icon, Stop in the same place and size.
  const start = frame.locator("#start button");
  await expect(start).toHaveText("Start");
  await expect(start).toHaveAttribute("aria-label", "Start");
  await expect(start).toHaveClass(/lab-play-words/);
  await expect(frame.locator("#old button")).toHaveText(""); // without kind, the icon button as before
  const before = await start.boundingBox();
  await start.click();
  await expect(start).toHaveText("Stop");
  const after = await start.boundingBox();
  expect(Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(4);
  expect(Math.abs(after!.width - before!.width)).toBeLessThanOrEqual(4);
  expect(await events(sandbox)).toEqual(["start true"]);

  // Answers: the words, the row counting, Next waiting, and Enter pressing Next straight after the click.
  await frame.locator("#answers button", { hasText: "G" }).click();
  await expect(frame.locator("#feedback")).toHaveText("Not quite. It's C.");
  await expect(frame.locator("#feedback")).toHaveClass(/lab-bad/);
  await frame.locator("#answers button", { hasText: "C" }).click();
  await expect(frame.locator("#feedback")).toHaveText("Correct");
  await expect(stats.locator("strong")).toHaveText(["1 / 2", "1", "1", "–"]);
  await page.keyboard.press("Enter");
  expect(await events(sandbox)).toEqual(["next"]);

  // Escape stops a running button marked escape-stops; Space starts it again.
  await page.keyboard.press("Escape");
  await expect(start).toHaveText("Start");
  await frame.locator("#feedback").click();
  await page.keyboard.press(" ");
  await expect(start).toHaveText("Stop");
  expect(await events(sandbox)).toEqual(["start false", "start true"]);

  // The "?" list names Enter and Escape.
  await page.keyboard.press("?");
  const list = frame.locator("dialog.lab-keys-dialog");
  await expect(list).toContainText("Next");
  await expect(list).toContainText("Esc");
});
