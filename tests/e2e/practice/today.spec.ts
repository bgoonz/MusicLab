import {
  expect,
  test,
  type FrameLocator,
  type Locator,
  type Page,
} from "@playwright/test";
import { practiceOverASecond, toolFrame, openFromSidebar } from "../helpers";

// Buttons inside the tool are pressed by keyboard: the tool frame can still be moving (the drill bar
// above it settling, the tool sizing itself) when a mouse click lands, and then the click misses.

async function pressStart(frame: FrameLocator, timeout?: number) {
  await frame
    .getByRole("button", { name: "Start" })
    .press("Enter", { timeout });
}

/** Answer with the first answer button on show, once answers are open. */
async function answerFirst(frame: FrameLocator) {
  const first = frame.locator("#choices button:not([hidden])").first();
  await expect(first).toBeEnabled();
  await first.press("Enter");
}

test("a routine opens each drill with its settings, collects results and ends with a saved recap", async ({
  page,
}) => {
  await page.goto("/");
  await openFromSidebar(page, "Calendar");
  await page.getByTestId("starter-routine").click();

  // Drill 1: the interval trainer, opened with the routine's settings.
  await expect(page.getByTestId("drill-title")).toHaveText("Ear Trainer");
  const frame = toolFrame(page);
  await expect(frame.locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  await expect(page.getByTestId("drill-timer")).toHaveText(/^[12]:\d\d$/);

  // Answer one question so the tool reports a result.
  await pressStart(frame);
  await answerFirst(frame);
  await expect(frame.locator("#score")).toHaveText(/^[01] \/ 1$/);
  await practiceOverASecond(page);

  // Drill 2 and 3, then the recap.
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Rhythm Reading");
  await expect(frame.locator("#level")).toHaveValue("1", { timeout: 15_000 });
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Chord Play-Along");
  await expect(frame.locator("#progression")).toHaveValue("C G Am F", {
    timeout: 15_000,
  });
  await page.getByTestId("next-drill").click();

  const recap = page.getByTestId("recap");
  await expect(recap).toContainText(/of 1 interval, best streak/);
  await page.getByTestId("pick-up-note").fill("Try descending next time");
  await page.getByTestId("save-session").click();

  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.getByTestId("pick-up")).toContainText(
    "Try descending next time",
  );
  await expect(page.getByTestId("pick-up")).toContainText("10-minute warm-up");
  await expect(page.getByTestId("routines")).toContainText("Practiced");
});

test("what one mode of a tool scored stays in the recap when another mode is opened", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  const frame = toolFrame(page);
  await expect(frame.locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  await pressStart(frame);
  await answerFirst(frame);
  await expect(frame.locator("#score")).toHaveText(/^[01] \/ 1$/);
  await frame
    .getByRole("button", { name: "Chords", exact: true })
    .press("Enter");
  await pressStart(frame);
  await answerFirst(frame);
  await expect(frame.locator("#score")).toHaveText(/^[01] \/ 1$/);
  await practiceOverASecond(page);
  for (const next of ["Rhythm Reading", "Chord Play-Along"]) {
    await page.getByTestId("next-drill").click();
    await expect(page.getByTestId("drill-title")).toHaveText(next);
  }
  await page.getByTestId("next-drill").click();
  const recap = page.getByTestId("recap");
  await expect(recap).toContainText(/of 1 interval/);
  await expect(recap).toContainText(/of 1 chord/);
});

test("routine settings reach the tool, and edits are saved", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("new-routine").click();
  await expect(page.getByTestId("create-routine")).toBeDisabled();
  await page.getByTestId("new-routine-name").fill("Fifths only");
  await page.getByTestId("create-routine").click();
  await expect(page.getByTestId("routine-title")).toHaveValue("Fifths only");
  // Add steps: one list where several tools can be ticked at once (U4).
  await page.getByTestId("add-steps").click();
  await page
    .getByTestId("step-picker")
    .getByRole("checkbox", { name: "Ear Trainer", exact: true })
    .check();
  await page.getByTestId("step-picker-add").click();
  await page.getByLabel("Open with these settings").check();
  await page.locator('select[id$="-focus"]').selectOption("perfect");
  await page.getByLabel("Direction").selectOption("down");
  await page.getByLabel("Minutes for Ear Trainer").fill("3");
  await expect(page.getByTestId("save-state")).toHaveText("Saved");

  await page.reload();
  await expect(page.getByTestId("routine-title")).toHaveValue("Fifths only");
  await expect(page.locator('select[id$="-focus"]')).toHaveValue("perfect");

  await page.getByTestId("play-routine").click();
  const frame = toolFrame(page);
  await expect(frame.locator("#focus")).toHaveValue("perfect", {
    timeout: 15_000,
  });
  await expect(frame.locator("#direction")).toHaveValue("down");
  // Only the fourth, fifth and octave are offered.
  await expect(frame.locator("#choices button:not([hidden])")).toHaveCount(3);
  await expect(page.getByTestId("drill-timer")).toHaveText(/^[23]:\d\d$/);
});

test("a lesson's practice plan becomes a routine", async ({ page }) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "high",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/lesson", (route) =>
    route.fulfill({
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({
        type: "lesson",
        digest: {
          title: "Ear lesson",
          summary: "",
          topics: [],
          notes: "## Fifths",
          plan: [
            {
              title: "Fifths by ear",
              details: "Ten a day.",
              minutes: 4,
              toolIdea: "",
              template: "interval-ear",
            },
            {
              title: "Listen to Coltrane",
              details: "",
              minutes: null,
              toolIdea: "",
              template: null,
            },
          ],
        },
      })}\n`,
    }),
  );
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-transcript").fill("fifths by ear");
  await page.getByTestId("lesson-cleanup").click();
  await page.getByTestId("make-routine").click();

  await expect(page.getByTestId("routine-title")).toHaveValue(
    "Practice: Ear lesson",
  );
  await expect(page.getByTestId("drills")).toContainText("Ear Trainer");
  await expect(page.getByLabel("Minutes for Fifths by ear")).toHaveValue("4");
  await expect(page.getByTestId("drills").getByTestId("drill")).toHaveCount(1);
});

test("what a drill missed comes back the next time the routine runs", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  const frame = toolFrame(page);
  await pressStart(frame, 15_000);

  // Answer until one is wrong (the right answer is 1 in 12 each time).
  for (let i = 0; i < 12; i++) {
    await answerFirst(frame);
    if (
      (await frame.locator("#feedback").textContent())?.startsWith("Not quite")
    )
      break;
    await frame.getByRole("button", { name: "Next" }).press("Enter");
  }
  const missed = (await frame.locator("#feedback").textContent())!.match(
    /Not quite\. It's an? (.+?)\./,
  )![1]!;
  await practiceOverASecond(page);
  await page.getByText("End the session now").click();
  await expect(page.getByTestId("recap")).toContainText(`${missed} ascending`);
  await page.getByTestId("save-session").click();

  // Next run: the player says what it brings back, and the tool receives it.
  await page.getByRole("link", { name: "Start", exact: true }).first().click();
  await expect(page.getByTestId("review-note")).toContainText(
    `${missed} ascending`,
  );
  await expect(frame.locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  expect(
    await sandbox.evaluate(
      () => (window as unknown as { lab: { review: string[] } }).lab.review,
    ),
  ).toEqual([`${missed} ascending`]);
  // With its review box: a miss starts in box 1, due straight away.
  expect(
    await sandbox.evaluate(
      () =>
        (window as unknown as { lab: { review: { items: unknown[] } } }).lab
          .review.items,
    ),
  ).toEqual([
    expect.objectContaining({ item: `${missed} ascending`, box: 1, misses: 1 }),
  ]);

  // Practice it this time (a drill left within a second counts as skipped).
  await pressStart(frame);
  await answerFirst(frame);
  await practiceOverASecond(page);
  await page.getByTestId("next-drill").click();
  await page.getByTestId("next-drill").click();
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("reviewed")).toContainText(
    `Brought back: ${missed} ascending`,
  );
});

test("a brought-back interval outside the chosen set isn't asked, so it can't give the answer away (bug hunt R)", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  const frame = toolFrame(page);
  await pressStart(frame, 15_000);
  for (let i = 0; i < 12; i++) {
    await answerFirst(frame);
    if (
      (await frame.locator("#feedback").textContent())?.startsWith("Not quite")
    )
      break;
    await frame.getByRole("button", { name: "Next" }).press("Enter");
  }
  const missed = (await frame.locator("#feedback").textContent())!.match(
    /Not quite\. It's an? (.+?)\./,
  )![1]!;
  await practiceOverASecond(page);
  await page.getByText("End the session now").click();
  await page.getByTestId("save-session").click();
  await page.getByRole("link", { name: "Start", exact: true }).first().click();
  await expect(page.getByTestId("review-note")).toContainText(missed);

  // Choose a set that leaves the missed interval out: it must not come up, nor its button show.
  const small = /^(minor|major) (2nd|3rd)$/i.test(missed);
  await frame.locator("#focus").selectOption(small ? "large" : "small");
  await pressStart(frame, 15_000);
  for (let i = 0; i < 16; i++) {
    await expect(frame.locator("#choices button:not([hidden])")).toHaveCount(4);
    await answerFirst(frame);
    await frame.getByRole("button", { name: "Next" }).press("Enter");
  }
});

test("a drill's timer waits for the tool to play, and holds while the tool is stopped", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  const frame = toolFrame(page);
  const timer = page.getByTestId("drill-timer");
  const status = page.getByTestId("drill-timer-status");

  // Drill 1 (2 minutes): nothing counts until the ear trainer plays its first interval.
  await expect(frame.locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  await expect(status).toHaveText(/^Ready/);
  await page.waitForTimeout(1_500);
  await expect(timer).toHaveText("2:00");
  await pressStart(frame);
  await expect(status).toHaveText("");
  await practiceOverASecond(page);

  // Drill 2: a tool can also be timed without playing, with Start drill.
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Rhythm Reading");
  await expect(status).toHaveText(/^Ready/);
  await expect(timer).toHaveText("3:00");
  await page.getByTestId("start-drill").click();
  await expect(status).toHaveText("");
  await practiceOverASecond(page);

  // Drill 3: the play-along's clock starts the timer; stopping it holds the timer until it plays again.
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Chord Play-Along");
  await expect(frame.locator("#progression")).toHaveValue("C G Am F", {
    timeout: 15_000,
  });
  await expect(status).toHaveText(/^Ready/);
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(status).toHaveText("");
  await practiceOverASecond(page);
  await play.press("Enter");
  await expect(status).toHaveText("Paused while the tool is stopped");
  const held = await timer.textContent();
  await page.waitForTimeout(1_500);
  await expect(timer).toHaveText(held!);
  // Resume carries on without the tool.
  await page.getByTestId("pause-drill").click();
  await expect(status).toHaveText("");
  await practiceOverASecond(page);
});

test("a drill kept going only by its tool's sounds holds 30 seconds after the last one (C-5)", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  const frame = toolFrame(page);
  const timer = page.getByTestId("drill-timer");
  const status = page.getByTestId("drill-timer-status");
  await expect(frame.locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  // The ear trainer only plays sounds: no clock, microphone or player keeps the drill going.
  await pressStart(frame);
  await expect(status).toHaveText("");
  await page.clock.fastForward(45_000);
  await expect(status).toHaveText("Paused until the tool plays again");
  // About thirty seconds counted of the two minutes, not forty-five.
  const held = await timer.textContent();
  expect(held).toMatch(/^1:(2[6-9]|3\d)$/);
  await page.clock.fastForward(60_000);
  await expect(timer).toHaveText(held!);
  // The next interval counts again.
  await frame.getByRole("button", { name: "Replay" }).press("Enter");
  await expect(status).toHaveText("");
});

test("skipping the last drill after practicing it names it in the pick-up note", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  const frame = toolFrame(page);
  await expect(frame.locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  await page.getByTestId("next-drill").click();
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Chord Play-Along");
  await expect(frame.locator("#progression")).toHaveValue("C G Am F", {
    timeout: 15_000,
  });
  await frame.getByRole("button", { name: "Play", exact: true }).press("Enter");
  await practiceOverASecond(page);
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("recap")).toBeVisible();
  await expect(page.getByTestId("pick-up-note")).toHaveValue(
    /Skipped: .*Chord Play-Along/,
  );
});

test("saving a session still finishes when the routine was deleted while it played", async ({
  page,
  context,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await expect(toolFrame(page).locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });

  // Delete every routine from another tab.
  const other = await context.newPage();
  await other.goto("/settings");
  await other.getByTestId("delete-routines").click();
  await other.getByTestId("confirm-ok").click();
  await expect(other.getByTestId("settings-status")).toBeVisible();
  await other.close();

  await page.getByText("End the session now").click();
  await page.getByTestId("save-session").click();
  await expect(page).toHaveURL(/\/calendar$/);
});

/** Presses made from the home page, counted as the test makes them (U4, docs/plans/intuitive-app.md). */
function counter() {
  let presses = 0;
  return {
    press: async (target: Locator, how: "click" | "check" = "click") => {
      presses += 1;
      await (how === "check" ? target.check() : target.click());
    },
    get count() {
      return presses;
    },
  };
}

/**
 * Your tools, where Continue and the routines are (home is the builder and Start practicing, 19 December).
 * A link at the top of the Library, not in the sidebar (Bryan, 20 December).
 */
const toYourTools = (page: Page) =>
  page.getByRole("main").getByRole("link", { name: "Your tools" });

// The plan's target: a three-tool routine in seven presses or fewer (U4).
test("a three-tool routine from home takes seven presses, Start included", async ({
  page,
}) => {
  await page.goto("/");
  const presses = counter();
  await presses.press(toYourTools(page));
  await presses.press(page.getByTestId("home-new-routine"));
  const picker = page.getByTestId("step-picker");
  for (const name of ["Standard Metronome", "Tuner and Drone", "Looper Pedal"])
    await presses.press(
      picker.getByRole("checkbox", { name, exact: true }),
      "check",
    );
  // The Undo message's own status lines are in an open dialog too, empty (app/interaction/dialogs/cover.ts).
  await expect(picker.getByRole("status").filter({ hasText: /./ })).toHaveText(
    "3 tools ticked",
  );
  await presses.press(page.getByTestId("step-picker-add"));

  await expect(page).toHaveURL(/\/routines\/routine-[\w-]+$/);
  await expect(page.getByTestId("drill")).toHaveCount(3);
  await expect(page.getByTestId("drill").first()).toContainText(
    "Standard Metronome",
  );
  await expect(page.getByTestId("drill").last()).toContainText("Looper Pedal");
  await presses.press(page.getByTestId("play-routine"));
  await expect(page).toHaveURL(/\/play$/);
  await expect(page.getByTestId("drill-timer")).toBeVisible();
  expect(presses.count).toBe(7);

  // Back on Your tools, the routine is listed with its Start.
  await page.goto("/tools");
  const routines = page.getByTestId("home-routine-list");
  await expect(routines).toContainText(
    "Standard Metronome + Tuner and Drone + Looper Pedal",
  );
  await expect(routines).toContainText("15 min · 3 steps");
  await expect(routines.getByRole("link", { name: /^Start / })).toBeVisible();
});

test("the routine page adds several steps at once, in the order ticked", async ({
  page,
}) => {
  await page.goto("/tools");
  await page.getByTestId("home-new-routine").click();
  const picker = page.getByTestId("step-picker");
  await picker
    .getByRole("checkbox", { name: "Standard Metronome", exact: true })
    .check();
  await page.getByTestId("step-picker-add").click();
  await expect(page.getByTestId("drill")).toHaveCount(1);

  await page.getByTestId("add-steps").click();
  await picker.getByRole("searchbox").fill("ear");
  await picker
    .getByRole("checkbox", { name: "Ear Trainer", exact: true })
    .check();
  await picker.getByRole("searchbox").fill("");
  await picker
    .getByRole("checkbox", { name: "Chord Play-Along", exact: true })
    .check();
  await page.getByTestId("step-picker-add").click();
  await expect(picker).toHaveCount(0);
  await expect(page.getByTestId("drill")).toHaveCount(3);
  await expect(page.getByTestId("drill").nth(1)).toContainText("Ear Trainer");
  await expect(page.getByTestId("drill").nth(2)).toContainText(
    "Chord Play-Along",
  );
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
});

test("the tool stays where it is while the drill's timer starts, stops and runs out (bug hunt, round 13)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  const status = page.getByTestId("drill-timer-status");
  await expect(toolFrame(page).locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  const top = () =>
    page
      .getByTestId("tool-frame")
      .evaluate((frame) => frame.getBoundingClientRect().top + scrollY);
  await expect(status).toHaveText(/^Ready/);
  const before = await top();
  await page.clock.install();
  await page.getByTestId("start-drill").click();
  await expect(status).toHaveText("");
  expect(await top()).toBe(before);
  await page.clock.runFor(125_000);
  await expect(status).toHaveText(/^Time's up/);
  expect(await top()).toBe(before);
  await page.getByTestId("pause-drill").click();
  await expect(status).toHaveText("Paused");
  expect(await top()).toBe(before);

  // And back to a drill after moving on: its time goes on from where it was.
  const spent = await page.getByTestId("drill-timer").textContent();
  await expect(page.getByTestId("previous-drill")).toHaveCount(0);
  await page.getByTestId("next-drill").click();
  await page.getByTestId("previous-drill").click();
  await expect(page.getByTestId("drill-timer")).toHaveText(spent!);
  await expect(status).toHaveText(/^Ready/);
});
