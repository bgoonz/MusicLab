import { expect, test, type Locator, type Page } from "@playwright/test";

// The planner is mocked at /api/plan (the server path), like the other AI features. No model is called.

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
};
const addDays = (key: string, days: number) => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y!, m! - 1, d! + days);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
};

async function withStarterRoutine(page: Page) {
  await page.goto("/calendar");
  await page.getByTestId("new-routine").waitFor();
  await page.getByTestId("starter-routine").click();
  // The player opens once the routine is saved; leaving sooner can lose the save.
  await expect(page).toHaveURL(/\/routines\/[^/]+\/play$/);
  await page.goto("/calendar");
}

test("a drill's minutes can be typed past the maximum, then clamp", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await expect(page).toHaveURL(/\/routines\/([^/]+)\/play$/);
  const id = new URL(page.url()).pathname.split("/")[2];
  await page.goto(`/routines/${id}`);
  const minutes = page
    .getByRole("spinbutton", { name: /^Minutes for / })
    .first();
  await expect(minutes).toBeVisible();
  await minutes.focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("200");
  await expect(minutes).toHaveValue("200");
  await minutes.blur();
  await expect(minutes).toHaveValue("120");
});

test("the Today page now lives in the calendar", async ({ page }) => {
  await page.goto("/today");
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(
    page.getByRole("heading", { name: "Calendar", level: 1 }),
  ).toBeVisible();
  // A first visit leads with one big button, not three zero tiles.
  await expect(
    page.getByTestId("today-start").getByTestId("starter-routine"),
  ).toBeVisible();
  await expect(page.getByTestId("streak")).toHaveCount(0);
});

test("on a first visit, a routine can be planned by tapping it and then a day", async ({
  page,
}) => {
  await withStarterRoutine(page);
  const day = today();
  const plan = page.getByTestId("plan-week");
  await plan
    .getByTestId("plan-routine")
    .filter({ hasText: "10-minute warm-up" })
    .click();
  await plan.getByTestId(`plan-day-${day}`).click();
  await expect(plan).toContainText("10-minute warm-up planned for today.");
  await expect(page.getByTestId(`day-${day}`)).toContainText(
    "10-minute warm-up",
  );
  await page.reload();
  await expect(page.getByTestId(`day-${day}`)).toContainText(
    "10-minute warm-up",
  );
});

test("routines can be planned on days, moved, removed, and days marked as rest", async ({
  page,
}) => {
  await withStarterRoutine(page);
  const day = today();
  await page.getByTestId(`add-${day}`).click();
  await page
    .getByRole("menuitem", { name: "10-minute warm-up · 10 min" })
    .click();
  const card = page.getByTestId(`day-${day}`);
  await expect(card).toContainText("10-minute warm-up");
  await expect(card.getByRole("link", { name: "Start" })).toBeVisible();

  // It's saved.
  await page.reload();
  await expect(page.getByTestId(`day-${day}`)).toContainText(
    "10-minute warm-up",
  );

  // Move it to a later day of this week (Sunday, unless today is Sunday: past days can't be planned).
  const target = page
    .getByTestId("week")
    .locator('section[data-testid^="day-"]')
    .filter({ hasNot: page.getByText("Today") })
    .last();
  const targetLabel = (await target.getAttribute("aria-label"))!.split(",")[0]!;
  await card
    .getByRole("button", { name: "More for 10-minute warm-up" })
    .click();
  const menu = card.getByRole("menu");
  await expect(menu).toBeVisible();
  // The list drops over the days below. A point in the menu must hit the menu, not the next row.
  await expect
    .poll(async () =>
      menu.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const x = Math.min(
          Math.max(box.left + box.width / 2, 0),
          window.innerWidth - 1,
        );
        const y = Math.min(
          Math.max(box.top + Math.min(box.height * 0.75, box.height - 4), 0),
          window.innerHeight - 1,
        );
        return el.contains(document.elementFromPoint(x, y));
      }),
    )
    .toBe(true);
  if (new Date().getDay() !== 0) {
    await card.getByRole("menuitem", { name: targetLabel }).click();
    await expect(
      page.getByTestId(`day-${day}`).getByTestId("slot"),
    ).toHaveCount(0);
    await expect(target.getByTestId("slot")).toContainText("10-minute warm-up");
    await target
      .getByRole("button", { name: "More for 10-minute warm-up" })
      .click();
    await target.getByRole("menuitem", { name: "Remove" }).click();
    await expect(target.getByTestId("slot")).toHaveCount(0);
  } else {
    // On a Sunday every other day of the week is past, so there's nowhere to move it: remove it instead.
    await expect(card.getByRole("menuitem", { name: targetLabel })).toHaveCount(
      0,
    );
    await card.getByRole("menuitem", { name: "Remove" }).click();
    await expect(card.getByTestId("slot")).toHaveCount(0);
  }

  await page
    .getByTestId(`day-${day}`)
    .getByRole("button", { name: /^Options for/ })
    .click();
  await page.getByRole("menuitem", { name: "Mark as rest day" }).click();
  await expect(page.getByTestId(`day-${day}`)).toContainText("Rest day");
  // A rest day can't take routines, and can be undone.
  await expect(page.getByTestId(`add-${day}`)).toHaveCount(0);
  await page
    .getByTestId(`day-${day}`)
    .getByRole("button", { name: /^Options for/ })
    .click();
  await page.getByRole("menuitem", { name: "Not a rest day" }).click();
  await expect(page.getByTestId(`add-${day}`)).toBeVisible();

  // A note shows only once there is one.
  await expect(
    page.getByTestId(`day-${day}`).getByTestId("day-note"),
  ).toHaveCount(0);
  await page
    .getByTestId(`day-${day}`)
    .getByRole("button", { name: /^Options for/ })
    .click();
  await page.getByRole("menuitem", { name: "Add a note" }).click();
  await page
    .getByTestId(`day-${day}`)
    .getByTestId("day-note")
    .fill("Slow practice");
  await page.getByRole("heading", { name: "Calendar", level: 1 }).click(); // leaving the box saves the note
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");
  await page.reload();
  await expect(
    page.getByTestId(`day-${day}`).getByTestId("day-note"),
  ).toHaveValue("Slow practice");

  // The month view shows the month.
  await page.getByTestId("month-view").click();
  await expect(page.getByTestId("month")).toBeVisible();
});

test("the planner proposes changes that apply only when accepted", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  const requests: Record<string, unknown>[] = [];
  const tomorrow = addDays(today(), 1);
  await page.route("**/api/plan", async (route) => {
    const body = route.request().postDataJSON() as {
      messages: { text: string }[];
      context: string;
    };
    requests.push(body);
    const context = JSON.parse(body.context) as { routines: { id: string }[] };
    const plan = {
      reply:
        "Here's a light plan: your warm-up tomorrow, plus a short interval drill.",
      actions: [
        {
          type: "schedule",
          date: tomorrow,
          routineId: context.routines[0]!.id,
        },
        {
          type: "create_routine",
          title: "Fifths and fourths",
          drills: [
            {
              template: "interval-ear",
              minutes: 5,
              goal: "Name each one first time",
              settings: { focus: "perfect" },
            },
          ],
          dates: [tomorrow],
        },
        { type: "rest", date: addDays(today(), 2), rest: true },
      ],
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({ type: "plan", plan })}\n`,
    });
  });

  await withStarterRoutine(page);
  await page.getByRole("button", { name: "Plan my week" }).click();
  await expect(page.getByTestId("planner")).toContainText(
    "Here's a light plan",
  );
  expect(requests[0]).toMatchObject({
    model: "anthropic/claude-haiku-5.5",
    effort: "low",
  });
  expect(String(requests[0]!.context)).toContain("10-minute warm-up");

  const proposals = page.getByTestId("proposal");
  await expect(proposals).toHaveCount(3);
  await expect(proposals.nth(1)).toContainText(
    'New routine "Fifths and fourths"',
  );
  // Nothing changed yet.
  await expect(page.getByTestId("routines")).not.toContainText(
    "Fifths and fourths",
  );

  await proposals.nth(2).getByRole("button", { name: "Skip" }).click();
  await expect(proposals.nth(2)).toContainText("Skipped");
  await page.getByTestId("accept-all").click();
  await expect(proposals.nth(0)).toContainText("Done");
  await expect(proposals.nth(1)).toContainText("Done");

  // Tomorrow may be next week; open it if so.
  if (!(await page.getByTestId(`day-${tomorrow}`).count()))
    await page.getByRole("button", { name: "Next week", exact: true }).click();
  const day = page.getByTestId(`day-${tomorrow}`);
  await expect(day).toContainText("10-minute warm-up");
  await expect(day).toContainText("Fifths and fourths");
  await expect(page.getByTestId("routines")).toContainText(
    "Fifths and fourths",
  );

  // The conversation is kept.
  await page.goto("/calendar");
  await expect(page.getByTestId("planner")).toContainText("Plan my week");
});

/** Drags with real mouse moves (Playwright's dragTo sometimes doesn't start an HTML drag). */
async function drag(page: Page, from: Locator, to: Locator) {
  // The month grid scrolls sideways when the planner sits beside it, so bring the target's column into view.
  await to.evaluate((e) =>
    e.scrollIntoView({ block: "nearest", inline: "nearest" }),
  );
  // The week is a list of days, so bring both ends of the drag into the window together.
  const [top, bottom] = await Promise.all(
    [from, to].map((l) =>
      l.evaluate((e) => e.getBoundingClientRect().top + scrollY),
    ),
  ).then(([f, t]) => [Math.min(f!, t!), Math.max(f!, t!)]);
  await page.evaluate(
    ([t, b]) => scrollTo(0, (t! + b!) / 2 - innerHeight / 2),
    [top, bottom],
  );
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  const x = b.x + b.width / 2;
  // Aim inside the part of the target that's on screen: on a Sunday the tray and Sunday's card are more
  // than a window apart, and a point below the window drops nowhere.
  const bottomEdge = Math.min(b.y + b.height, page.viewportSize()!.height) - 1;
  const y = Math.min(b.y + Math.min(b.height / 2, 60), (b.y + bottomEdge) / 2);
  await page.mouse.move(x, y, { steps: 8 });
  // Hover over the target for a moment, as a hand does, so it gets a dragover before the drop.
  await page.mouse.move(x + 4, y + 2, { steps: 2 });
  await page.mouse.up();
}

/** The last day of this week (Sunday): always today or later, and the day nearest the routines below the week. */
const endOfWeek = () => addDays(today(), (7 - new Date().getDay()) % 7);

test("routines dragged from the tray onto a day are planned and saved", async ({
  page,
}) => {
  await withStarterRoutine(page);
  const day = today();
  const card = page.getByTestId(`day-${day}`);
  const chip = page
    .getByTestId("tray-routine")
    .filter({ hasText: "10-minute warm-up" });
  await drag(page, chip, card);
  await expect(card.getByTestId("slot")).toContainText("10-minute warm-up");
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");

  // Two more quick drops, the last onto a routine already there: all three saved.
  await drag(page, chip, card);
  await drag(page, chip, card.getByTestId("slot").first());
  await expect(card.getByTestId("slot")).toHaveCount(3);
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");

  await page.reload();
  await expect(page.getByTestId(`day-${day}`).getByTestId("slot")).toHaveCount(
    3,
  );

  // A past day doesn't take drops.
  const yesterday = page.getByTestId(`day-${addDays(day, -1)}`);
  if (await yesterday.count()) {
    await drag(page, chip, yesterday);
    await expect(yesterday.getByTestId("slot")).toHaveCount(0);
    await expect(page.getByTestId("calendar-save")).toContainText(
      "Past days can't be planned",
    );
  }
});

test("a routine card under the week can be dragged onto a day too", async ({
  page,
}) => {
  await withStarterRoutine(page);
  const day = page.getByTestId(`day-${endOfWeek()}`);
  const card = page
    .getByTestId("routine-card")
    .filter({ hasText: "10-minute warm-up" });
  // The planner sits beside the week, starting above its days; the routines sit right under the week.
  const [cardBox, plannerBox, dayBox] = [
    await card.boundingBox(),
    await page.getByTestId("planner").boundingBox(),
    await day.boundingBox(),
  ];
  expect(plannerBox!.y).toBeLessThan(dayBox!.y);
  expect(dayBox!.y).toBeLessThan(cardBox!.y);
  await drag(page, card, day);
  await expect(day.getByTestId("slot")).toContainText("10-minute warm-up");
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");
});

test("a past week says it can't be planned, and a refused drop says why where you can see it", async ({
  page,
}) => {
  await withStarterRoutine(page);
  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(page.getByTestId("past-week")).toContainText(
    "These days are in the past",
  );
  const lastWeek = page.getByTestId(`day-${addDays(endOfWeek(), -7)}`);
  await drag(page, page.getByTestId("routine-card").first(), lastWeek);
  await expect(lastWeek.getByTestId("slot")).toHaveCount(0);
  await expect(page.getByTestId("calendar-toast")).toContainText(
    "Past days can't be planned",
  );
  await expect(page.getByTestId("calendar-toast")).toBeInViewport();
  // A drag that only passes over past days raises it too, so it mustn't catch the drop that follows.
  await expect(page.getByTestId("calendar-toast")).toHaveCSS(
    "pointer-events",
    "none",
  );
  await page.getByRole("button", { name: "Go to this week" }).click();
  await expect(page.getByTestId(`day-${today()}`)).toBeVisible();
  await expect(page.getByTestId("past-week")).toHaveCount(0);
});

test("narrow screens can read the week as an agenda, with a Today button", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("agenda-view").click();
  await expect(page.getByTestId("agenda")).toBeVisible();
  await page.getByTestId("agenda-today").click();
  await expect(
    page.getByTestId("agenda").locator(".tag", { hasText: "Today" }),
  ).toBeVisible();
});

test("routines can be dragged onto the month view too, including days in other weeks", async ({
  page,
}) => {
  await withStarterRoutine(page);
  await page.getByTestId("month-view").click();
  await expect(page.getByTestId("month")).toBeVisible();
  // A day in a later week of this month if there is one, else today.
  const later = addDays(today(), 7);
  const sameMonth = later.slice(0, 7) === today().slice(0, 7);
  const target = sameMonth ? later : today();
  const chip = page
    .getByTestId("routine-tray")
    .getByTestId("tray-routine")
    .filter({ hasText: "10-minute warm-up" });
  const cell = page.getByTestId(`month-day-${target}`);
  await drag(page, chip, cell);
  await expect(page.getByTestId("month-save")).toHaveText("Saved");
  await expect(cell).toContainText("10-minute warm-up");
  await page.reload();
  await page.getByTestId("month-view").click();
  await expect(page.getByTestId(`month-day-${target}`)).toContainText(
    "10-minute warm-up",
  );

  // The routine cards under the calendar can be dropped on the month as well (a tall window keeps
  // both on screen; people dragging in a browser get scrolling as they drag).
  await page.setViewportSize({ width: 1280, height: 1800 });
  const card = page
    .getByTestId("routine-card")
    .filter({ hasText: "10-minute warm-up" });
  await drag(page, card, page.getByTestId(`month-day-${today()}`));
  await expect(page.getByTestId(`month-day-${today()}`)).toContainText(
    "10-minute warm-up",
  );

  // A past day doesn't take drops.
  const yesterday = addDays(today(), -1);
  if (yesterday.slice(0, 7) === today().slice(0, 7)) {
    await drag(page, chip, page.getByTestId(`month-day-${yesterday}`));
    await expect(page.getByTestId(`month-day-${yesterday}`)).not.toContainText(
      "10-minute warm-up",
    );
  }
});

test("Add to my calendar downloads the planned days as practice-lab.ics", async ({
  page,
}) => {
  await withStarterRoutine(page);
  const day = today();
  const nextMonday = addDays(day, 7 - ((new Date().getDay() + 6) % 7));

  // With nothing planned, it says so instead of downloading an empty file.
  await page.getByTestId("add-to-calendar").click();
  await page.getByTestId("ics-download").click();
  await expect(page.getByTestId("ics-message")).toContainText(
    "Nothing is planned",
  );
  await page
    .getByTestId("ics-dialog")
    .getByRole("button", { name: "Cancel" })
    .click();
  await expect(page.getByTestId("ics-dialog")).toHaveCount(0);

  // Today: the warm-up with a note. Next Monday: the warm-up as well.
  await page.getByTestId(`add-${day}`).click();
  await page
    .getByRole("menuitem", { name: "10-minute warm-up · 10 min" })
    .click();
  await page
    .getByTestId(`day-${day}`)
    .getByRole("button", { name: /^Options for/ })
    .click();
  await page.getByRole("menuitem", { name: "Add a note" }).click();
  await page
    .getByTestId(`day-${day}`)
    .getByTestId("day-note")
    .fill("Slow, then fast");
  await page.getByRole("heading", { name: "Calendar", level: 1 }).click();
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");
  await page.getByRole("button", { name: "Next week", exact: true }).click();
  await page.getByTestId(`add-${nextMonday}`).click();
  await page
    .getByRole("menuitem", { name: "10-minute warm-up · 10 min" })
    .click();
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");
  await page.getByRole("button", { name: "This week" }).click();

  await page.getByTestId("add-to-calendar").click();
  const dialog = page.getByTestId("ics-dialog");
  await expect(dialog.getByTestId("ics-time")).toHaveValue("09:00");
  await dialog.getByTestId("ics-time").fill("07:30");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByTestId("ics-download").click(),
  ]);
  expect(download.suggestedFilename()).toBe("practice-lab.ics");
  await expect(dialog).toHaveCount(0);

  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  const unfolded = text.replace(/\r\n /g, "");
  const compact = (key: string) => key.replace(/-/g, "");
  expect(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
  expect(unfolded.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(unfolded).toMatch(
    new RegExp(
      `UID:practice-lab-${day}@practicelabmusic\\.com\\r\\nDTSTAMP:\\d{8}T\\d{6}Z\\r\\nDTSTART:${compact(day)}T073000\\r\\nDURATION:PT10M\\r\\nSUMMARY:10-minute warm-up\\r\\nDESCRIPTION:Slow\\\\, then fast\\r\\nEND:VEVENT`,
    ),
  );
  expect(unfolded).toContain(
    `DTSTART:${compact(nextMonday)}T073000\r\nDURATION:PT10M\r\nSUMMARY:10-minute warm-up\r\nEND:VEVENT`,
  );
  expect(text.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
});

test("the month view fits all seven days beside the planner on a desktop screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/calendar");
  await page.getByTestId("month-view").click();
  const grid = page.getByTestId("month");
  await expect(grid).toBeVisible();
  // The planner sits beside the month at this width.
  const [gridBox, plannerBox] = await Promise.all([
    grid.boundingBox(),
    page.getByTestId("planner").boundingBox(),
  ]);
  expect(plannerBox!.x).toBeGreaterThan(gridBox!.x);
  // Nothing to scroll sideways: Sunday's column is in view.
  const overflow = await grid.evaluate(
    (e) => e.parentElement!.scrollWidth - e.parentElement!.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

/** Makes the browser's own storage refuse to read or write the calendar, as a full or broken disk does. */
async function breakCalendar(page: Page, method: "get" | "put") {
  await page.evaluate((name) => {
    const proto = IDBObjectStore.prototype;
    const real = proto[name] as (...args: unknown[]) => IDBRequest;
    (proto as unknown as Record<string, unknown>)[name] = function (
      this: IDBObjectStore,
      ...args: unknown[]
    ) {
      if (this.name === "calendar")
        throw new DOMException("The disk is full.", "QuotaExceededError");
      return real.apply(this, args);
    };
  }, method);
}

test("a plan that couldn't be saved says so, and the message stays", async ({
  page,
}) => {
  await withStarterRoutine(page);
  const day = today();
  await page.getByTestId(`add-${day}`).waitFor();
  await breakCalendar(page, "put");
  await page.getByTestId(`add-${day}`).click();
  await page
    .getByRole("menuitem", { name: "10-minute warm-up · 10 min" })
    .click();
  const error = page.getByTestId("calendar-error");
  await expect(error).toContainText("Couldn't save");
  // The week is read again, which used to wipe the message at once.
  await expect(page.getByTestId(`day-${day}`).getByTestId("slot")).toHaveCount(
    0,
  );
  await expect(error).toContainText("Couldn't save");
});

test("another week never shows this week's plan under its dates", async ({
  page,
}) => {
  await withStarterRoutine(page);
  const day = today();
  await page.getByTestId(`add-${day}`).click();
  await page
    .getByRole("menuitem", { name: "10-minute warm-up · 10 min" })
    .click();
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");
  // The next week can't be read, so what is on screen is all the page knows about it.
  await breakCalendar(page, "get");
  await page.getByRole("button", { name: "Next week", exact: true }).click();
  await expect(page.getByTestId(`day-${addDays(day, 7)}`)).toBeVisible();
  await expect(page.getByTestId("calendar-error")).toBeVisible();
  await expect(page.getByTestId("week").getByTestId("slot")).toHaveCount(0);
});

test("Edit note puts the keyboard in a day's note", async ({ page }) => {
  await page.goto("/calendar");
  const card = page.getByTestId(`day-${today()}`);
  const options = card.getByRole("button", { name: /^Options for/ });
  await options.click();
  await page.getByRole("menuitem", { name: "Add a note" }).click();
  await expect(card.getByTestId("day-note")).toBeFocused();
  await card.getByTestId("day-note").fill("Slow practice");
  await page.getByRole("heading", { name: "Calendar", level: 1 }).click();
  await expect(page.getByTestId("calendar-save")).toHaveText("Saved");
  await options.click();
  await page.getByRole("menuitem", { name: "Edit note" }).click();
  await expect(card.getByTestId("day-note")).toBeFocused();
});

for (const [name, size] of [
  ["phone", { width: 390, height: 800 }],
  ["computer", { width: 1280, height: 800 }],
] as const)
  test(`a routine can be added to the week's last day by pressing, on a ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await withStarterRoutine(page);
    // A phone opens on the agenda.
    await page.getByRole("button", { name: "Week", exact: true }).click();
    const add = page.getByRole("button", { name: /^Add a routine on / }).last();
    await add.click();
    const item = page.getByRole("menuitem").first();
    await expect(item).toBeVisible();
    // Where it is drawn it can be pressed: Playwright's own click would scroll a clipped box first.
    await expect
      .poll(() =>
        item.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const there = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          );
          return element.contains(there);
        }),
      )
      .toBe(true);
    await item.click();
    await expect(page.getByRole("menuitem")).toHaveCount(0);
  });
