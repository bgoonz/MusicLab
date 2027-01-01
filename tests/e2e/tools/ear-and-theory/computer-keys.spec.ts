import { expect, test, type Frame, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

// <lab-keyboard> plays from the computer keyboard (packages/sdk/src/ui/keys/computer-keys.ts).

/** Opens a template in the workshop; returns its frame locator and the sandbox frame (for its globals). */
async function open(page: Page, id: string, title: string) {
  await page.goto(`/templates/${id}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await page.waitForTimeout(800);
  return { frame: toolFrame(page), sandbox };
}

/** Record every note and note-off from the tool's keyboards, and count held notes started. */
async function listen(sandbox: Frame) {
  await sandbox.evaluate(() => {
    const w = window as unknown as {
      played: [string, number, string][];
      holds: number;
      lab: { sound: { hold: (...args: unknown[]) => unknown } };
    };
    w.played = [];
    w.holds = 0;
    for (const keyboard of document.querySelectorAll("lab-keyboard")) {
      keyboard.addEventListener("note", (event) => {
        const { midi, source } = (event as CustomEvent).detail;
        w.played.push(["on", midi, source]);
      });
      keyboard.addEventListener("note-off", (event) => {
        const { midi, source } = (event as CustomEvent).detail;
        w.played.push(["off", midi, source]);
      });
    }
    const hold = w.lab.sound.hold.bind(w.lab.sound);
    w.lab.sound.hold = (...args: unknown[]) => {
      w.holds += 1;
      return hold(...args);
    };
  });
}
const played = (sandbox: Frame) =>
  sandbox.evaluate("played.splice(0)") as Promise<[string, number, string][]>;

test("the computer keys play a keyboard: notes, a chord, held keys, octaves, letters", async ({
  page,
}) => {
  const { frame, sandbox } = await open(
    page,
    "practice-randomizer",
    "Random Chord Progression and Rhythm",
  );
  const keys = frame.locator("#keys");
  await listen(sandbox);
  // Focus is in the tool (on a key, without playing it).
  await keys.locator('.lab-key[data-midi="48"]').focus();

  // One key: sounds while held, lit while held, off when let go.
  await page.keyboard.down("a");
  await expect(keys.locator('.lab-key[data-midi="60"]')).toHaveClass(/pressed/);
  await page.keyboard.down("a"); // auto-repeat: no second note
  await page.keyboard.down("a");
  await page.keyboard.up("a");
  await expect(keys.locator('.lab-key[data-midi="60"]')).not.toHaveClass(
    /pressed/,
  );
  expect(await played(sandbox)).toEqual([
    ["on", 60, "keys"],
    ["off", 60, "keys"],
  ]);
  expect(await sandbox.evaluate("holds")).toBe(1);

  // A chord: C E G held together, the black keys on the row above.
  for (const key of ["a", "d", "g", "w"]) await page.keyboard.down(key);
  expect(
    await sandbox.evaluate('document.querySelector("#keys").held'),
  ).toEqual([60, 61, 64, 67]);
  await expect(keys.locator(".lab-key.pressed")).toHaveCount(4);
  for (const key of ["a", "d", "g", "w"]) await page.keyboard.up(key);
  await expect(keys.locator(".lab-key.pressed")).toHaveCount(0);
  const chord = await played(sandbox);
  expect(
    chord.filter(([type]) => type === "on").map(([, midi]) => midi),
  ).toEqual([60, 64, 67, 61]);
  expect(chord.filter(([type]) => type === "off")).toHaveLength(4);

  // X and Z move the octave; the line under the keys says where the keys are.
  const line = keys.locator(".lab-keys-typing");
  await expect(line).toBeVisible();
  await expect(line).toContainText("C4–F5");
  await page.keyboard.press("x");
  await expect(line).toContainText("C5–C6");
  await page.keyboard.press("a");
  await page.keyboard.press("z");
  await page.keyboard.press("z");
  await page.keyboard.press("z"); // C2: only K and up land on C3–C6
  await page.keyboard.press("a"); // below the keyboard: nothing
  await page.keyboard.press("k");
  expect(
    (await played(sandbox))
      .filter(([type]) => type === "on")
      .map(([, midi]) => midi),
  ).toEqual([72, 48]);

  // The letters: on the keys the computer keys reach, and Hide letters turns them off.
  await expect(
    keys.locator('.lab-key[data-midi="48"] .lab-key-letter'),
  ).toHaveText("K");
  await expect(keys.locator('.lab-key[data-midi="48"]')).toHaveAttribute(
    "aria-keyshortcuts",
    "K",
  );
  await line.getByRole("button", { name: "Hide letters" }).press("Enter");
  await expect(keys.locator(".lab-key-letter")).toHaveCount(0);
  await line.getByRole("button", { name: "Show letters" }).press("Enter");
  await expect(keys.locator(".lab-key-letter").first()).toBeVisible();

  // The tool's own letter (R rolls) still works and plays nothing; Space is never a piano key.
  const before = await sandbox.evaluate(
    "document.querySelector('#chords').textContent",
  );
  await keys.locator('.lab-key[data-midi="48"]').focus();
  await page.keyboard.press("r");
  expect(await played(sandbox)).toEqual([]);
  await expect
    .poll(() =>
      sandbox.evaluate("document.querySelector('#chords').textContent"),
    )
    .not.toBe(before);

  // Pressed on the app's page around the tool (nothing there focused): still plays, down and up.
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
  await page.keyboard.down("x"); // back up toward middle C
  await page.keyboard.up("x");
  const base = (await sandbox.evaluate(
    'document.querySelector("#keys").computerBase',
  )) as number;
  await page.keyboard.down("s");
  await expect(keys.locator(`.lab-key[data-midi="${base + 2}"]`)).toHaveClass(
    /pressed/,
  );
  await page.keyboard.up("s");
  await expect(
    keys.locator(`.lab-key[data-midi="${base + 2}"]`),
  ).not.toHaveClass(/pressed/);
  expect(await played(sandbox)).toEqual([
    ["on", base + 2, "keys"],
    ["off", base + 2, "keys"],
  ]);

  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
});

test("typing in a text field doesn't play the keyboard", async ({ page }) => {
  const { frame, sandbox } = await open(
    page,
    "theory-calculator",
    "Theory Calculator",
  );
  await expect(frame.locator("lab-keyboard")).toBeVisible();
  await listen(sandbox);
  const typed = frame.locator(".typed input");
  await typed.fill("");
  await typed.pressSequentially("a d f");
  await expect(typed).toHaveValue("a d f");
  expect(await played(sandbox)).toEqual([]);
  await expect(frame.locator("lab-keyboard .lab-key.pressed")).toHaveCount(0);
});

test("keyboard shapes: a chord held on the computer keys is checked", async ({
  page,
}) => {
  const { frame, sandbox } = await open(
    page,
    "keyboard-shapes",
    "Keyboard Shapes",
  );
  await frame.locator('[data-direction="build"]').press("Enter");
  const feedback = frame.locator("#feedback");
  // The chord is the test's own: a random one can be wider than the computer keys (about 1 in 16).
  const ask = (rootPc: number) =>
    sandbox.evaluate(`(() => {
      for (let i = 0; i < 5000; i++) {
        next();
        if (current.rootPc === ${rootPc} && current.item.id === "M") return;
      }
      throw new Error("never asked");
    })()`);
  const play = async (...codes: string[]) => {
    await frame.locator("lab-keyboard .lab-key").first().focus();
    for (const code of codes) await page.keyboard.down(code);
    for (const code of codes) await page.keyboard.up(code);
  };

  await ask(0);
  await expect(feedback).toHaveText("Press the keys, then Check.");
  await play("KeyA", "KeyD", "KeyG"); // C E G
  await expect(feedback).toHaveText(/^Correct: /);
  // An inversion of a chord the keys can hold from its root is still not it.
  await ask(0);
  await play("KeyD", "KeyG", "KeyK"); // E G C
  await expect(feedback).toContainText("the lowest note should be the root");

  // B major's F♯ is past the last computer key, so there any inversion counts, and the tool says so.
  await ask(11);
  await expect(feedback).toContainText("any inversion counts here");
  await play("KeyE", "KeyT", "KeyJ"); // D♯ F♯ B
  await expect(feedback).toHaveText(/^Correct: /);
});
